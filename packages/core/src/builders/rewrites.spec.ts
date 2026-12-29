import { fs as docgeniFs, toolkit } from '@docgeni/toolkit';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Subject } from 'rxjs';
import { Docgeni } from '../docgeni';
import { ValidationError } from '../errors';
import { DocgeniConfig } from '../interfaces';
import SitemapPlugin from '../plugins/sitemap';
import { resolveRewrites } from './rewrites';

describe('#rewrites', () => {
    let cwd: string;

    const write = (file: string, content: string) => {
        const absPath = path.join(cwd, 'docs', file);
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, content);
    };

    const create = (rewrites: Record<string, string>, config: Partial<DocgeniConfig> = {}, watch = false) =>
        new Docgeni({
            cwd,
            watch,
            config: {
                defaultLocale: 'zh-cn',
                locales: [
                    { key: 'zh-cn', name: 'ZH' },
                    { key: 'en-us', name: 'EN' },
                ],
                rewrites,
                skipSite: true,
                ...config,
            } as DocgeniConfig,
        });

    const readOutput = (file: string) => fs.readFileSync(path.join(cwd, '.docgeni/site/src/assets/content', file), 'utf8');
    const readNavs = (locale = 'zh-cn') => JSON.parse(readOutput(`navigations-${locale}.json`));
    const docPaths = (locale = 'zh-cn') => readNavs(locale).docs.map((doc: { path: string }) => doc.path);

    beforeEach(() => {
        cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-rewrites-')));
    });

    afterEach(() => {
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    describe('resolveRewrites', () => {
        const resolve = (rewrites: unknown) =>
            resolveRewrites({
                rewrites: rewrites as Record<string, string>,
                defaultLocale: 'zh-cn',
                locales: [
                    { key: 'zh-cn', name: 'ZH' },
                    { key: 'en-us', name: 'EN' },
                ],
            });

        it('should normalize targets', () => {
            const result = resolve({
                'a.md': 'start/new',
                'b.md': 'start/other.md',
                'c.md': 'start/dir/index.md',
                './d.md': '/slashed/',
                'e.md': 'index.md',
                'en-us/a.md': 'start/new',
            });
            expect(Object.fromEntries(result)).toEqual({
                'a.md': 'start/new',
                'b.md': 'start/other',
                'c.md': 'start/dir',
                'd.md': 'slashed',
                'e.md': '',
                'en-us/a.md': 'start/new',
            });
        });

        it('should reject invalid keys, targets and duplicates', () => {
            const invalid: unknown[] = [
                [],
                { 'guide/a': 'x' },
                { '/guide/a.md': 'x' },
                { '../a.md': 'x' },
                { 'guide\\a.md': 'x' },
                { 'a.md': '' },
                { 'a.md': 1 },
                { 'a.md': '../x' },
                { 'a.md': 'x?y=1' },
                { 'a.md': 'https://example.com' },
                { 'a.md': '404' },
                { 'a.md': 'en-us/x' },
                { 'en-us/a.md': 'en-us/x' },
            ];
            for (const rewrites of invalid) {
                expect(() => resolve(rewrites))
                    .withContext(JSON.stringify(rewrites))
                    .toThrowMatching((error) => error instanceof ValidationError);
            }
            expect(() => resolve({ 'a.md': 'x', 'b.md': 'x/index.md' })).toThrowError(ValidationError, /both target the route "x"/);
        });
    });

    it('should use rewritten routes for navigation, links, search and sitemap', async () => {
        write('guide/old.md', '---\ntitle: Old\npath: front-matter\n---\n# Old');
        write('guide/page.md', '[relative](./old.md) [absolute](/start/new) [nested](./nested/index.md)');
        write('guide/nested/index.md', '# Nested');
        write('guide/nested/child.md', '# Child');
        write('en-us/guide/old.md', '# English');
        write('en-us/guide/page.md', '[relative](./old.md)');
        write('about.md', '# About');

        const docgeni = create(
            {
                'guide/old.md': 'start/new',
                'guide/nested/index.md': 'group/index.md',
                'about.md': 'company/about.md',
                'en-us/guide/old.md': 'start/new.md',
            },
            { sitemap: { host: 'https://example.com' } },
        );
        await docgeni.run();

        expect(docPaths().sort()).toEqual(['company/about', 'group', 'guide/nested/child', 'guide/page', 'start/new']);
        expect(docPaths('en-us')).toContain('start/new');

        const navs = readNavs();
        const old = navs.docs.find((doc) => doc.path === 'start/new');
        expect(old.channelPath).toBe('guide');
        expect(old.originPath).toBe('docs/guide/old.md');
        const guide = navs.navs.find((nav) => nav.path === 'guide');
        expect(guide.items.map((item) => item.path)).toContain('group');

        const page = readOutput('docs/guide/page.html');
        expect(page.match(/href="\/start\/new"/g).length).toBe(2);
        expect(page).toContain('href="/group"');
        expect(readOutput('docs/en-us/guide/page.html')).toContain('href="/en-us/start/new"');

        const search = JSON.parse(readOutput('search-index-zh-cn.json'));
        const searchPaths = search.entries.map((entry) => entry.path);
        expect(searchPaths).toContain('start/new');
        expect(searchPaths).not.toContain('guide/front-matter');

        const urls = new SitemapPlugin()
            .generateUrls(docgeni, { 'zh-cn': navs.docs, 'en-us': readNavs('en-us').docs })
            .map((url) => url.loc);
        expect(urls).toContain('https://example.com/start/new');
        expect(urls).toContain('https://example.com/en-us/start/new');
        expect(urls).not.toContain('https://example.com/guide/old');
    });

    it('should treat the original route as a dead link', async () => {
        write('guide/old.md', '# Old');
        write('guide/page.md', '[old](/guide/old)');
        const docgeni = create({ 'guide/old.md': 'new' });
        spyOn(docgeni.logger, 'error');
        const exit = spyOn(process, 'exit').and.stub();
        await docgeni.run();
        expect(exit).toHaveBeenCalledWith(1);
        expect(docgeni.logger.error).toHaveBeenCalledWith(jasmine.stringMatching(/route "guide\/old" not found/));
    });

    it('should move a channel entry and keep its children attached', async () => {
        write('guide/index.md', '# Guide');
        write('guide/page.md', '# Page');
        await create({ 'guide/index.md': 'docs-home' }).run();
        const { navs, docs } = readNavs();
        expect(navs[0].path).toBe('docs-home');
        expect(docs.map((doc) => [doc.path, doc.channelPath])).toEqual([
            ['docs-home', 'docs-home'],
            ['guide/page', 'docs-home'],
        ]);
    });

    it('should reject missing sources and conflicting routes', async () => {
        write('guide/a.md', '# A');
        write('guide/b.md', '# B');
        write('other/c.md', '# C');
        const exit = spyOn(process, 'exit').and.stub();

        const cases: [Record<string, string>, RegExp][] = [
            [{ '../invalid.md': 'x' }, /is invalid/],
            [{ 'guide/a.md': 'x', 'guide/b.md': 'x' }, /both target the route/],
            [{ 'missing.md': 'x' }, /does not match any Markdown file/],
            [{ 'guide/a.md': 'guide/b' }, /conflicts with an existing route/],
            [{ 'guide/a.md': 'other' }, /conflicts with the navigation group/],
        ];
        const error = spyOn(toolkit.print, 'error');
        for (const [rewrites, message] of cases) {
            error.calls.reset();
            exit.calls.reset();
            await create(rewrites).run();
            expect(exit).toHaveBeenCalledWith(1);
            expect(error).toHaveBeenCalledWith(jasmine.stringMatching(message));
        }
    });

    it('should keep rewrites during watch mode incremental compilation', async () => {
        write('guide/old.md', '# Old');
        const docgeni = create({ 'guide/old.md': 'start/new' }, {}, true);
        spyOn(docgeni.docsBuilder, 'watch');
        await docgeni.run();
        expect(docPaths()).toEqual(['start/new']);

        write('guide/old.md', '# Updated');
        await docgeni.compile({ docs: docgeni.docsBuilder.getDocs(), changes: [] });
        expect(docPaths()).toEqual(['start/new']);
        expect(readOutput('docs/guide/old.html')).toContain('Updated');
    });

    it('should report a deleted rewrite source during watch mode and recover when it returns', async () => {
        write('guide/old.md', '# Old');
        write('guide/page.md', '# Page');
        const docgeni = create({ 'guide/old.md': 'start/new' }, {}, true);
        const events = new Subject<docgeniFs.HostWatchEvent[]>();
        spyOn(docgeni.host, 'watchAggregated').and.returnValue(events);
        await docgeni.run();

        const absPath = toolkit.path.normalize(path.join(cwd, 'docs/guide/old.md'));
        const compile = spyOn(docgeni, 'compile').and.callThrough();
        const change = async (type: docgeniFs.HostWatchEventType) => {
            events.next([{ type, path: absPath, time: new Date() }]);
            await compile.calls.mostRecent().returnValue;
        };
        const error = spyOn(docgeni.logger, 'error');

        fs.rmSync(path.join(cwd, 'docs/guide/old.md'));
        await expectAsync(change(docgeniFs.HostWatchEventType.Deleted)).toBeResolved();
        expect(error).toHaveBeenCalledWith(
            jasmine.objectContaining({ name: 'ValidationError', message: jasmine.stringMatching(/guide\/old\.md.*does not match/) }),
        );

        error.calls.reset();
        write('guide/old.md', '# Back');
        await change(docgeniFs.HostWatchEventType.Created);
        expect(error).not.toHaveBeenCalled();
        expect(docPaths()).toContain('start/new');
        expect(readOutput('docs/guide/old.html')).toContain('Back');
    });
});
