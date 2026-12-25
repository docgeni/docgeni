import { toolkit } from '@docgeni/toolkit';
import * as systemPath from 'path';
import * as cosmiconfigModule from 'cosmiconfig';
import { DocgeniContext } from '../docgeni.interface';
import { createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH, FixtureResult, loadFixture } from '../testing';
import { NavsBuilder } from './navs/navs-builder';
import { decodeHtmlEntities, htmlToPlainText, SEARCH_INDEX_VERSION } from './search-index-builder';
import { SearchIndex } from '../interfaces';

describe('#search-index-builder', () => {
    describe('plain text helpers', () => {
        it('should convert html to plain text and decode entities', () => {
            expect(htmlToPlainText('<h2>标题 &amp; 说明</h2><p>Hello&nbsp;<code>world</code></p>')).toEqual('标题 & 说明 Hello world');
            expect(
                htmlToPlainText([
                    { text: '返回', kind: 'text' },
                    { text: '描述', kind: 'text' },
                ]),
            ).toEqual('返回描述');
            expect(decodeHtmlEntities('&#x4E2D;&#25991;&copy;')).toEqual('中文&copy;');
            expect(htmlToPlainText(undefined)).toEqual('');
        });

        it('should keep out-of-range numeric entities unchanged', () => {
            expect(decodeHtmlEntities('&#x110000;&#1114112;&#xFFFFFFFF;&#999999999999999999999;')).toEqual(
                '&#x110000;&#1114112;&#xFFFFFFFF;&#999999999999999999999;',
            );
            expect(decodeHtmlEntities('&#x10FFFF;')).toEqual(String.fromCodePoint(0x10ffff));
            expect(htmlToPlainText('<p>越界实体 &#x110000; 保留原文</p>')).toEqual('越界实体 &#x110000; 保留原文');
        });
    });

    describe('search index generation', () => {
        const libDirPath = `${DEFAULT_TEST_ROOT_PATH}/alib`;
        const docsDir = `${DEFAULT_TEST_ROOT_PATH}/docs`;
        let context: DocgeniContext;
        let fixture: FixtureResult;
        let docFiles: string[];

        beforeAll(async () => {
            toolkit.initialize({
                baseDir: systemPath.resolve(__dirname, '../'),
            });
            fixture = await loadFixture('library-component-button');
        });

        beforeEach(() => {
            const library = {
                name: 'alib',
                rootDir: libDirPath,
                apiMode: 'manual' as const,
                categories: [
                    {
                        id: 'general',
                        title: '通用',
                        locales: { 'en-us': { title: 'General' } },
                    },
                ],
            };
            docFiles = [
                `${docsDir}/zh-cn/index.md`,
                `${docsDir}/zh-cn/guides/index.md`,
                `${docsDir}/zh-cn/guides/search.md`,
                `${docsDir}/en-us/index.md`,
                `${docsDir}/en-us/guides/index.md`,
                `${docsDir}/en-us/guides/search.md`,
            ];
            context = createTestDocgeniContext({
                initialFiles: {
                    [`${docsDir}/zh-cn/index.md`]: '---\ntitle: 首页\n---\n\n## 欢迎\n\n首页正文',
                    [`${docsDir}/zh-cn/guides/index.md`]: '---\ntitle: 指南\n---',
                    [`${docsDir}/zh-cn/guides/search.md`]:
                        '---\ntitle: 搜索指南\n---\n\n## 安装\n\n本地全文索引覆盖指南正文，支持中文检索。',
                    [`${docsDir}/en-us/index.md`]: '---\ntitle: Home\n---\n\n## Welcome\n\nHome body',
                    [`${docsDir}/en-us/guides/index.md`]: '---\ntitle: Guides\n---',
                    [`${docsDir}/en-us/guides/search.md`]:
                        '---\ntitle: Search Guide\n---\n\n## Installation\n\nLocal full-text index covers guide body content.',
                    [`${libDirPath}/button/doc/zh-cn.md`]: fixture.src['doc/zh-cn.md'],
                    [`${libDirPath}/button/doc/en-us.md`]: fixture.src['doc/en-us.md'],
                    [`${libDirPath}/button/api/zh-cn.js`]: fixture.src['api/zh-cn.js'],
                    [`${libDirPath}/button/api/en-us.js`]: fixture.src['api/en-us.js'],
                    [`${libDirPath}/button/examples/module.ts`]: fixture.src['examples/module.ts'],
                    [`${libDirPath}/button/examples/basic/basic.component.ts`]: fixture.src['examples/basic/basic.component.ts'],
                    [`${libDirPath}/button/examples/basic/basic.component.html`]: fixture.src['examples/basic/basic.component.html'],
                    [`${libDirPath}/button/examples/basic/index.md`]: fixture.src['examples/basic/index.md'],
                    [`${libDirPath}/button/examples/advance/advance.component.ts`]: fixture.src['examples/advance/advance.component.ts'],
                    [`${libDirPath}/button/examples/advance/advance.component.html`]:
                        fixture.src['examples/advance/advance.component.html'],
                },
                libs: [library],
            });
            context.config.navs = [
                {
                    title: '组件',
                    path: 'components',
                    lib: 'alib',
                },
            ];
            spyOn(toolkit.fs, 'globSync').and.callFake(() => docFiles);
            const apiDocs: Record<string, unknown[]> = {
                'zh-cn': [
                    {
                        type: 'directive',
                        name: 'alibButton',
                        className: 'AlibButtonDirective',
                        selector: '[alibButton]',
                        exportAs: '',
                        description: '按钮指令',
                        properties: [
                            { name: 'alibType', kind: 'Input', type: 'string', default: 'null', description: '类型' },
                            { name: 'alibSize', kind: 'Input', type: 'string', description: '大小' },
                        ],
                        methods: [
                            {
                                name: 'show',
                                description: '显示按钮',
                                parameters: [{ name: 'delay', type: 'number', description: '延迟时间' }],
                                returnValue: { type: 'Promise<void>', description: [{ text: '返回 Promise', kind: 'text' }] },
                            },
                        ],
                    },
                ],
                'en-us': [
                    {
                        type: 'directive',
                        name: 'alibButton',
                        className: 'AlibButtonDirective',
                        selector: '[alibButton]',
                        exportAs: '',
                        description: 'Button directive',
                        properties: [
                            { name: 'alibType', kind: 'Input', type: 'string', default: 'null', description: 'Type of Button' },
                            { name: 'alibSize', kind: 'Input', type: 'string', description: 'Size of Button' },
                        ],
                    },
                ],
            };
            spyOn(cosmiconfigModule, 'cosmiconfig').and.callFake(((moduleName: string) => {
                return {
                    search: async () => ({
                        config: apiDocs[moduleName],
                    }),
                };
            }) as any);
        });

        async function buildIndexes() {
            await context.docsBuilder.initialize();
            await context.librariesBuilder.initialize();
            await context.docsBuilder.build();
            await context.librariesBuilder.build();
            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const zhJSON = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/search-index-zh-cn.json`);
            const enJSON = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/search-index-en-us.json`);
            return {
                zh: JSON.parse(zhJSON) as SearchIndex,
                en: JSON.parse(enJSON) as SearchIndex,
            };
        }

        it('should index guide body, headings, component overview and API fields', async () => {
            const { zh, en } = await buildIndexes();
            expect(zh.version).toEqual(SEARCH_INDEX_VERSION);
            expect(zh.locale).toEqual('zh-cn');
            expect(en.locale).toEqual('en-us');

            const searchPage = zh.entries.find((entry) => entry.kind === 'page' && entry.path === 'guides/search');
            expect(searchPage).toBeTruthy();
            expect(searchPage?.title).toEqual('搜索指南');
            expect(searchPage?.content).toContain('本地全文索引覆盖指南正文');

            const searchHeading = zh.entries.find((entry) => entry.kind === 'heading' && entry.title === '安装');
            expect(searchHeading?.path.startsWith('guides/search#')).toBeTrue();
            expect(searchHeading?.pageTitle).toEqual('搜索指南');

            const overview = zh.entries.find((entry) => entry.kind === 'overview' && entry.path === 'components/button/overview');
            expect(overview).toBeTruthy();
            expect(overview?.title).toEqual('按钮');
            expect(overview?.content).toContain('这是一个按钮');

            const api = zh.entries.find((entry) => entry.kind === 'api' && entry.path === 'components/button/api#alibButton');
            expect(api).toBeTruthy();
            expect(api?.title).toEqual('alibButton');
            expect(api?.pageTitle).toEqual('按钮');
            expect(api?.content).toContain('alibType');
            expect(api?.content).toContain('类型');
            expect(api?.content).toContain('alibSize');
            expect(api?.content).toContain('大小');
            expect(api?.content).toContain('show');
            expect(api?.content).toContain('延迟时间');
            expect(api?.content).toContain('返回 Promise');

            const enApi = en.entries.find((entry) => entry.kind === 'api' && entry.path === 'components/button/api#alibButton');
            expect(enApi?.content).toContain('Type of Button');
            const enOverview = en.entries.find((entry) => entry.kind === 'overview' && entry.path === 'components/button/overview');
            expect(enOverview?.content).toContain('This is button');
        });
    });
});
