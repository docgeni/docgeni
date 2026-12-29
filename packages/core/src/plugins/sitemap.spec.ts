import { DocgeniContext } from '../docgeni.interface';
import { ComponentDocItem, DocItem } from '../interfaces';
import { assertExpectedFiles, createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH, FixtureResult, loadFixture } from '../testing';
import { toolkit } from '@docgeni/toolkit';
import * as systemPath from 'path';
import SitemapPlugin, { SitemapUrl } from './sitemap';

const DEFAULT_SITE_PATH = `${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`;
const LAST_UPDATED_TIME = 1700000000000;
const LAST_UPDATED_ISO = '2023-11-14T22:13:20.000Z';

function createDocItem(path: string, channelPath?: string): DocItem {
    return {
        id: path,
        title: path,
        path,
        channelPath,
    };
}

function createComponentDocItem(path: string, options: Partial<ComponentDocItem> = {}): ComponentDocItem {
    return {
        ...createDocItem(path),
        importSpecifier: `alib/${path}`,
        ...options,
    };
}

function getLocs(urls: SitemapUrl[]): string[] {
    return urls.map((url) => url.loc);
}

describe('#sitemap-plugin', () => {
    let context: DocgeniContext;
    let fixture: FixtureResult;
    let sitemapPlugin: SitemapPlugin;

    beforeAll(async () => {
        toolkit.initialize({
            baseDir: systemPath.resolve(__dirname, '../'),
        });
        fixture = await loadFixture('default-site');
    });

    beforeEach(() => {
        context = createTestDocgeniContext({
            initialFiles: {},
        });
        sitemapPlugin = new SitemapPlugin();
        sitemapPlugin.apply(context);
    });

    describe('#generateUrls', () => {
        it('should use doc path only and ignore channelPath', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('guides/intro', 'guides')],
            });

            expect(getLocs(urls)).toEqual(['https://test.org/', 'https://test.org/guides/intro']);
            expect(urls.some((url) => url.loc.includes('guides/guides'))).toBe(false);
        });

        it('should include root url for an empty path', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('')],
            });

            expect(getLocs(urls)).toEqual(['https://test.org/']);
        });

        it('should generate urls for each configured locale without duplicate default prefix', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'zh-cn': [createDocItem('guides/start')],
                'en-us': [createDocItem('guides/getting-started')],
            });

            expect(getLocs(urls)).toEqual([
                'https://test.org/zh-cn/',
                'https://test.org/zh-cn/guides/start',
                'https://test.org/',
                'https://test.org/guides/getting-started',
            ]);
            expect(getLocs(urls)).not.toContain('https://test.org/guides/start');
            expect(getLocs(urls)).not.toContain('https://test.org/en-us/guides/getting-started');
        });

        it('should include localized root url for non-default locale', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'zh-cn': [createDocItem('')],
                'en-us': [createDocItem('')],
            });

            expect(getLocs(urls)).toEqual(['https://test.org/zh-cn/', 'https://test.org/']);
        });

        it('should dedupe urls', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('same-page'), createDocItem('same-page')],
            });

            expect(getLocs(urls)).toEqual(['https://test.org/', 'https://test.org/same-page']);
        });

        it('should normalize host without trailing slash', () => {
            context.config.sitemap = { host: 'https://example.com' };
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('page-a')],
            });

            expect(getLocs(urls)).toEqual(['https://example.com/', 'https://example.com/page-a']);
        });

        it('should include baseHref and encode path segments', () => {
            context.config.sitemap = { host: 'https://example.com/' };
            context.config.baseHref = '/docs/';
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('guides/hello world')],
                'zh-cn': [createDocItem('')],
            });

            expect(getLocs(urls)).toEqual([
                'https://example.com/docs/zh-cn/',
                'https://example.com/docs/',
                'https://example.com/docs/guides/hello%20world',
            ]);
        });

        it('should add lastmod from lastUpdatedTime', () => {
            const docItem = createDocItem('guides/intro');
            docItem.lastUpdatedTime = LAST_UPDATED_TIME;
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [docItem],
            });

            expect(urls).toEqual([
                { loc: 'https://test.org/', lastmod: LAST_UPDATED_ISO },
                { loc: 'https://test.org/guides/intro', lastmod: LAST_UPDATED_ISO },
            ]);
        });

        it('should omit lastmod when lastUpdatedTime is missing or invalid', () => {
            const itemWithoutTime = createDocItem('guides/intro');
            const itemWithInvalidTime = createDocItem('guides/advanced');
            itemWithInvalidTime.lastUpdatedTime = Number.NaN;
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [itemWithoutTime, itemWithInvalidTime],
            });

            expect(urls).toEqual([
                { loc: 'https://test.org/' },
                { loc: 'https://test.org/guides/intro' },
                { loc: 'https://test.org/guides/advanced' },
            ]);
        });

        it('should keep the newest lastmod when a url is collected more than once', () => {
            const olderItem = createDocItem('guides/intro');
            olderItem.lastUpdatedTime = LAST_UPDATED_TIME;
            const newerItem = createDocItem('guides/intro');
            newerItem.lastUpdatedTime = LAST_UPDATED_TIME + 1000;
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [olderItem, newerItem],
            });

            expect(urls[1]).toEqual({ loc: 'https://test.org/guides/intro', lastmod: '2023-11-14T22:13:21.000Z' });
        });

        it('should include component overview, examples and api sub pages', () => {
            const component = createComponentDocItem('components/button', {
                overview: true,
                examples: ['basic', 'disabled'],
                api: true,
                lastUpdatedTime: LAST_UPDATED_TIME,
            });
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [component],
            });

            expect(getLocs(urls)).toEqual([
                'https://test.org/',
                'https://test.org/components/button',
                'https://test.org/components/button/overview',
                'https://test.org/components/button/examples',
                'https://test.org/components/button/api',
            ]);
            expect(urls.slice(1).every((url) => url.lastmod === LAST_UPDATED_ISO)).toBe(true);
        });

        it('should only include component sub pages that exist', () => {
            const overviewOnly = createComponentDocItem('components/button', { overview: true });
            const apiOnly = createComponentDocItem('components/card', { api: true });
            const examplesOnly = createComponentDocItem('components/list', { examples: ['basic'] });
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [overviewOnly, apiOnly, examplesOnly],
            });

            expect(getLocs(urls)).toEqual([
                'https://test.org/',
                'https://test.org/components/button',
                'https://test.org/components/button/overview',
                'https://test.org/components/card',
                'https://test.org/components/card/api',
                'https://test.org/components/list',
                'https://test.org/components/list/examples',
            ]);
        });

        it('should localize component sub pages for non-default locale', () => {
            const component = createComponentDocItem('components/button', { overview: true, examples: ['basic'] });
            const urls = sitemapPlugin.generateUrls(context, {
                'zh-cn': [component],
            });

            expect(getLocs(urls)).toEqual([
                'https://test.org/zh-cn/',
                'https://test.org/zh-cn/components/button',
                'https://test.org/zh-cn/components/button/overview',
                'https://test.org/zh-cn/components/button/examples',
            ]);
        });
    });

    it('should create sitemap.xml success', async () => {
        const docItem = createDocItem('front-matter', 'configuration');
        docItem.lastUpdatedTime = LAST_UPDATED_TIME;
        await context.hooks.navsEmitSucceed.call(undefined, {
            'en-us': [docItem],
        });
        await assertExpectedFiles(
            context.host,
            {
                [`${DEFAULT_SITE_PATH}/src/sitemap.xml`]: fixture.src['sitemap.xml'],
            },
            true,
        );
    });

    it('should not register hook when sitemap host is not configured', () => {
        const contextWithoutSitemap = createTestDocgeniContext({
            initialFiles: {},
        });
        contextWithoutSitemap.config.sitemap = undefined;

        const plugin = new SitemapPlugin();
        plugin.apply(contextWithoutSitemap);

        expect(contextWithoutSitemap.hooks.navsEmitSucceed.taps.length).toBe(0);
    });
});
