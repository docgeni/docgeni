import { DocgeniContext } from '../docgeni.interface';
import { DocItem } from '../interfaces';
import { assertExpectedFiles, createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH, FixtureResult, loadFixture } from '../testing';
import { toolkit } from '@docgeni/toolkit';
import * as systemPath from 'path';
import SitemapPlugin from './sitemap';

const DEFAULT_SITE_PATH = `${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`;

function createDocItem(path: string, channelPath?: string): DocItem {
    return {
        id: path,
        title: path,
        path,
        channelPath,
    };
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

            expect(urls).toEqual(['https://test.org/', 'https://test.org/guides/intro']);
            expect(urls.some((url) => url.includes('guides/guides'))).toBe(false);
        });

        it('should include root url for an empty path', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('')],
            });

            expect(urls).toEqual(['https://test.org/']);
        });

        it('should generate urls for each configured locale without duplicate default prefix', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'zh-cn': [createDocItem('guides/start')],
                'en-us': [createDocItem('guides/getting-started')],
            });

            expect(urls).toEqual([
                'https://test.org/zh-cn/',
                'https://test.org/zh-cn/guides/start',
                'https://test.org/',
                'https://test.org/guides/getting-started',
            ]);
            expect(urls).not.toContain('https://test.org/guides/start');
            expect(urls).not.toContain('https://test.org/en-us/guides/getting-started');
        });

        it('should include localized root url for non-default locale', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'zh-cn': [createDocItem('')],
                'en-us': [createDocItem('')],
            });

            expect(urls).toEqual(['https://test.org/zh-cn/', 'https://test.org/']);
        });

        it('should dedupe urls', () => {
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('same-page'), createDocItem('same-page')],
            });

            expect(urls).toEqual(['https://test.org/', 'https://test.org/same-page']);
        });

        it('should normalize host without trailing slash', () => {
            context.config.sitemap = { host: 'https://example.com' };
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('page-a')],
            });

            expect(urls).toEqual(['https://example.com/', 'https://example.com/page-a']);
        });

        it('should include baseHref and encode path segments', () => {
            context.config.sitemap = { host: 'https://example.com/' };
            context.config.baseHref = '/docs/';
            const urls = sitemapPlugin.generateUrls(context, {
                'en-us': [createDocItem('guides/hello world')],
                'zh-cn': [createDocItem('')],
            });

            expect(urls).toEqual([
                'https://example.com/docs/zh-cn/',
                'https://example.com/docs/',
                'https://example.com/docs/guides/hello%20world',
            ]);
        });
    });

    it('should create sitemap.xml success', async () => {
        await context.hooks.navsEmitSucceed.call(undefined, {
            'en-us': [createDocItem('front-matter', 'configuration')],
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
