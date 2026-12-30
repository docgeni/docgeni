import fs from 'fs';
import os from 'os';
import path from 'path';
import { clearGithubContributorLoginCache, parseGithubRepo, resolveGithubContributorLogins } from './github-contributor-login';

describe('#github contributor login', () => {
    beforeEach(() => {
        clearGithubContributorLoginCache();
    });

    it('should parse GitHub repository owner and name', () => {
        expect(parseGithubRepo('https://github.com/docgeni/docgeni.git')).toEqual({ owner: 'docgeni', repo: 'docgeni' });
        expect(parseGithubRepo('git@github.com:docgeni/docgeni.git')).toEqual({ owner: 'docgeni', repo: 'docgeni' });
        expect(parseGithubRepo('https://gitlab.com/group/project')).toBeUndefined();
    });

    it('should fill login from the GitHub commit author when the git name differs', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.callFake(async (url: string) => {
            if (url.includes('/repos/docgeni/docgeni/commits')) {
                return { ok: true, json: async () => [] };
            }
            expect(url).toContain('author-email%3A321512939%40qq.com');
            return {
                ok: true,
                json: async () => ({
                    items: [{ author: { login: 'minlovehua' } }],
                }),
            };
        });
        const contributors = [{ name: 'wumeimin0107', email: '321512939@qq.com' }];

        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, {
            enabled: true,
            fetchImpl: fetchImpl as unknown as typeof fetch,
        });

        expect(contributors).toEqual([{ name: 'wumeimin0107', email: '321512939@qq.com', login: 'minlovehua' }]);
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('should resolve logins in batch from repository commits', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.resolveTo({
            ok: true,
            json: async () => [
                { commit: { author: { email: 'Alice@example.com' } }, author: { login: 'alice-gh' } },
                { commit: { author: { email: 'bob@example.com' } }, author: { login: 'bob-gh' } },
            ],
        });
        const contributors = [
            { name: 'Alice', email: 'alice@example.com' },
            { name: 'Bob', email: 'bob@example.com' },
        ];

        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, {
            enabled: true,
            fetchImpl: fetchImpl as unknown as typeof fetch,
        });

        expect(contributors).toEqual([
            { name: 'Alice', email: 'alice@example.com', login: 'alice-gh' },
            { name: 'Bob', email: 'bob@example.com', login: 'bob-gh' },
        ]);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('should share an in-flight lookup between concurrent calls', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.callFake(async () => {
            await new Promise((resolve) => setTimeout(resolve, 10));
            return { ok: true, json: async () => [{ commit: { author: { email: 'alice@example.com' } }, author: { login: 'alice-gh' } }] };
        });
        const options = { enabled: true, fetchImpl: fetchImpl as unknown as typeof fetch };
        const first = [{ name: 'Alice', email: 'alice@example.com' }];
        const second = [{ name: 'Alice', email: 'alice@example.com' }];

        await Promise.all([
            resolveGithubContributorLogins('https://github.com/docgeni/docgeni', first, options),
            resolveGithubContributorLogins('https://github.com/docgeni/docgeni', second, options),
        ]);

        expect(second).toEqual([{ name: 'Alice', email: 'alice@example.com', login: 'alice-gh' }]);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('should stop requesting after GitHub returns an error', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.resolveTo({ ok: false, status: 403, json: async () => ({}) });
        const contributors = [
            { name: 'Alice', email: 'alice@example.com' },
            { name: 'Bob', email: 'bob@example.com' },
        ];
        const options = { enabled: true, fetchImpl: fetchImpl as unknown as typeof fetch };

        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, options);
        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, options);

        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('should abort requests when the time budget runs out', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.callFake(
            (_url: string, init: RequestInit) =>
                new Promise((_resolve, reject) => {
                    init.signal.addEventListener('abort', () => reject(new Error('aborted')));
                }),
        );
        const contributors = [{ name: 'Alice', email: 'alice@example.com' }];

        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, {
            enabled: true,
            fetchImpl: fetchImpl as unknown as typeof fetch,
            budget: 20,
        });

        expect(contributors).toEqual([{ name: 'Alice', email: 'alice@example.com' }]);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('should persist logins and reuse them offline', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-login-'));
        const cacheFile = path.join(dir, 'cache', 'github-logins.json');
        try {
            const fetchImpl = jasmine.createSpy('fetch').and.callFake(async (url: string) => ({
                ok: true,
                json: async () =>
                    url.includes('/repos/')
                        ? [{ commit: { author: { email: 'alice@example.com' } }, author: { login: 'alice-gh' } }]
                        : { items: [] },
            }));
            const options = { enabled: true, fetchImpl: fetchImpl as unknown as typeof fetch, cacheFile };
            await resolveGithubContributorLogins(
                'https://github.com/docgeni/docgeni',
                [
                    { name: 'Alice', email: 'alice@example.com' },
                    { name: 'Bob', email: 'bob@example.com' },
                ],
                options,
            );
            expect(fs.existsSync(cacheFile)).toBeTrue();

            clearGithubContributorLoginCache();
            fetchImpl.calls.reset();
            const contributors = [
                { name: 'Alice', email: 'alice@example.com' },
                { name: 'Bob', email: 'bob@example.com' },
            ];
            await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, options);
            await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', [{ name: 'Carol', email: 'carol@example.com' }], {
                ...options,
                offline: true,
            });

            expect(contributors).toEqual([
                { name: 'Alice', email: 'alice@example.com', login: 'alice-gh' },
                { name: 'Bob', email: 'bob@example.com' },
            ]);
            expect(fetchImpl).not.toHaveBeenCalled();
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('should keep the contributor unchanged when GitHub lookup fails', async () => {
        const fetchImpl = jasmine.createSpy('fetch').and.resolveTo({
            ok: false,
            json: async () => ({}),
        });
        const contributors = [{ name: 'wumeimin0107', email: '321512939@qq.com' }];

        await resolveGithubContributorLogins('https://github.com/docgeni/docgeni', contributors, {
            enabled: true,
            fetchImpl: fetchImpl as unknown as typeof fetch,
        });

        expect(contributors).toEqual([{ name: 'wumeimin0107', email: '321512939@qq.com' }]);
    });
});
