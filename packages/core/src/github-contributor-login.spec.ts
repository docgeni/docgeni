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
        expect(fetchImpl).toHaveBeenCalledTimes(1);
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
