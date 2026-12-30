import { createTestDocgeniFsHost } from '../../../../toolkit/src/testing';
import { DocgeniContext } from '../../docgeni.interface';
import {
    createTestDocgeniContext,
    DEFAULT_TEST_ROOT_PATH,
    FixtureResult,
    loadFixture,
    updateContext,
    updateContextConfig,
} from '../../testing';
import { NavsBuilder } from './navs-builder';
import { toolkit } from '@docgeni/toolkit';

describe('#navs-builder', () => {
    for (const dir of ['', 'en-us/']) {
        let context: DocgeniContext;
        let initialFiles: Record<string, string>;
        let fixture: FixtureResult;
        describe(dir, () => {
            beforeEach(async () => {
                fixture = await loadFixture('docs-full');
                initialFiles = {
                    [`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}index.md`]: fixture.src['index.md'],
                    [`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}guides/index.md`]: fixture.src['guides/index.md'],
                    [`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}guides/intro.md`]: fixture.src['guides/intro.md'],
                    [`${DEFAULT_TEST_ROOT_PATH}/docs/zh-cn/guides/intro.md`]: fixture.src['guides/intro.md'],
                };
                context = createTestDocgeniContext({
                    initialFiles: initialFiles,
                });
            });

            it('should build success', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake((pattern, options) => {
                    expect(pattern).toEqual(`/**/*.md`);
                    return Object.keys(initialFiles);
                });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const zhJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-zh-cn.json`);
                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                expect(JSON.parse(enJSONStr)).toEqual({
                    navs: [
                        {
                            id: 'guides',
                            path: 'guides',
                            channelPath: 'guides',
                            title: 'Guide',
                            items: [
                                {
                                    id: 'intro',
                                    path: 'guides/intro',
                                    channelPath: 'guides',
                                    title: 'Introduce',
                                    order: 10,
                                    contentPath: `docs/${dir}guides/intro.html`,
                                    originPath: `docs/${dir}guides/intro.md`,
                                    headings: [],
                                },
                            ],
                            order: 1,
                        },
                    ],
                    docs: [
                        {
                            id: 'intro',
                            path: 'guides/intro',
                            channelPath: 'guides',
                            title: 'Introduce',
                            order: 10,
                            contentPath: `docs/${dir}guides/intro.html`,
                            originPath: `docs/${dir}guides/intro.md`,
                            headings: [],
                        },
                    ],
                    homeMeta: {
                        title: 'Home',
                        order: 10,
                        hero: {
                            title: 'Alib',
                            description: 'A Power and Fast Angular UI Components',
                            actions: [
                                {
                                    text: 'Getting Started',
                                    link: '/guide/intro/getting-started',
                                    btnShape: 'round',
                                },
                            ],
                        },
                        features: [
                            { icon: './assets/images/home/feature1.png', title: 'Feature1', description: 'Feature1 Description' },
                            { icon: './assets/images/home/feature2.png', title: 'Feature2', description: 'Feature2 Description' },
                            { icon: './assets/images/home/feature3.png', title: 'Feature3', description: 'Feature3 Description' },
                            { icon: './assets/images/home/feature4.png', title: 'Feature4', description: 'Feature4 Description' },
                            { icon: './assets/images/home/feature5.png', title: 'Feature5', description: 'Feature5 Description' },
                            { icon: './assets/images/home/feature6.png', title: 'Feature6', description: 'Feature6 Description' },
                        ],
                        contentPath: `docs/${dir}index.html`,
                    },
                });
                expect(JSON.parse(zhJSONStr)).toEqual({
                    navs: [
                        {
                            id: 'guides',
                            path: 'guides',
                            channelPath: 'guides',
                            title: 'Guides',
                            items: [
                                {
                                    id: 'intro',
                                    path: 'guides/intro',
                                    channelPath: 'guides',
                                    title: 'Introduce',
                                    order: 10,
                                    contentPath: 'docs/zh-cn/guides/intro.html',
                                    originPath: 'docs/zh-cn/guides/intro.md',
                                    headings: [],
                                },
                            ],
                            order: 9007199254740991,
                        },
                    ],
                    docs: [
                        {
                            id: 'intro',
                            path: 'guides/intro',
                            channelPath: 'guides',
                            title: 'Introduce',
                            order: 10,
                            contentPath: 'docs/zh-cn/guides/intro.html',
                            originPath: 'docs/zh-cn/guides/intro.md',
                            headings: [],
                        },
                    ],
                });
            });

            it('should emit navigation before deferred search index and notify the index hook', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(initialFiles));
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.build();
                const order: string[] = [];
                context.hooks.navsEmitSucceed.tap('test', () => order.push('navs'));
                context.hooks.searchIndexEmitSucceed.tap('test', () => order.push('searchIndex'));
                await navsBuilder.emitNavigation();
                navsBuilder.notifyNavsEmitSucceed();
                await navsBuilder.emitSearchIndex();
                expect(order).toEqual(['navs', 'searchIndex']);
                const indexJson = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/search-index-en-us.json`);
                expect(JSON.parse(indexJson).entries.length).toBeGreaterThan(0);
            });

            it('should attach git metadata and edit link to doc items', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake(() => {
                    return Object.keys(initialFiles);
                });
                spyOn(toolkit.git, 'fileInfo').and.callFake(() => ({
                    lastUpdatedTime: 1700000000000,
                    contributors: [{ name: 'Alice', login: 'alice' }, { name: 'Bob' }],
                }));
                updateContextConfig(context, {
                    repoUrl: 'https://github.com/docgeni/docgeni.git',
                    editBranch: 'main',
                });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enData = JSON.parse(enJSONStr);
                const docItem = enData.docs.find((doc: any) => doc.id === 'intro');
                expect(docItem.lastUpdatedTime).toEqual(1700000000000);
                expect(docItem.contributors).toEqual([
                    { name: 'Alice', avatarUrl: 'https://github.com/alice.png' },
                    { name: 'Bob', avatarUrl: 'https://github.com/Bob.png' },
                ]);
                expect(docItem.editLink).toEqual(`https://github.com/docgeni/docgeni/edit/main/docs/${dir}guides/intro.md`);
            });

            it('should omit contributors and edit link when repoUrl is not configured', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake(() => {
                    return Object.keys(initialFiles);
                });
                spyOn(toolkit.git, 'fileInfo').and.callFake(() => ({
                    lastUpdatedTime: 1700000000000,
                    contributors: [{ name: 'Alice', login: 'alice' }],
                }));
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enData = JSON.parse(enJSONStr);
                const docItem = enData.docs.find((doc: any) => doc.id === 'intro');
                expect(docItem.lastUpdatedTime).toEqual(1700000000000);
                expect(docItem.contributors).toBeUndefined();
                expect(docItem.editLink).toBeUndefined();
            });

            it('should build success with one locale', async () => {
                initialFiles = {
                    [`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}index.md`]: fixture.src['index.md'],
                };
                spyOn(toolkit.fs, 'globSync').and.callFake((pattern, options) => {
                    expect(pattern).toEqual(`/**/*.md`);
                    return Object.keys(initialFiles);
                });
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const zhJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-zh-cn.json`);
                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                expect(JSON.parse(enJSONStr)).toEqual({
                    navs: [],
                    docs: [],
                    homeMeta: {
                        title: 'Home',
                        order: 10,
                        hero: {
                            title: 'Alib',
                            description: 'A Power and Fast Angular UI Components',
                            actions: [
                                {
                                    text: 'Getting Started',
                                    link: '/guide/intro/getting-started',
                                    btnShape: 'round',
                                },
                            ],
                        },
                        features: [
                            { icon: './assets/images/home/feature1.png', title: 'Feature1', description: 'Feature1 Description' },
                            { icon: './assets/images/home/feature2.png', title: 'Feature2', description: 'Feature2 Description' },
                            { icon: './assets/images/home/feature3.png', title: 'Feature3', description: 'Feature3 Description' },
                            { icon: './assets/images/home/feature4.png', title: 'Feature4', description: 'Feature4 Description' },
                            { icon: './assets/images/home/feature5.png', title: 'Feature5', description: 'Feature5 Description' },
                            { icon: './assets/images/home/feature6.png', title: 'Feature6', description: 'Feature6 Description' },
                        ],
                        contentPath: `docs/${dir}index.html`,
                    },
                });
                expect(JSON.parse(zhJSONStr)).toEqual({
                    navs: [],
                    docs: [],
                });
            });

            it('should keep front matter description on doc items', async () => {
                initialFiles[`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}guides/intro.md`] =
                    `---\ntitle: Introduce\norder: 10\ndescription: Introduce description\n---\n\nHello Docgeni!`;
                spyOn(toolkit.fs, 'globSync').and.callFake((pattern, options) => {
                    expect(pattern).toEqual(`/**/*.md`);
                    return Object.keys(initialFiles);
                });
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enNavigation = JSON.parse(enJSONStr);
                expect(enNavigation.docs[0].description).toEqual('Introduce description');
                expect(enNavigation.navs[0].items[0].description).toEqual('Introduce description');
            });

            it('should keep page front matter tocLevels on doc items without embedding global themeConfig', async () => {
                initialFiles[`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}guides/intro.md`] =
                    `---\ntitle: Introduce\norder: 10\ntocLevels: [2, 3]\n---\n\nHello Docgeni!`;
                spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(initialFiles));
                updateContextConfig(context, {
                    themeConfig: {
                        tocLevels: [2, 4],
                    },
                });
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enNavigation = JSON.parse(enJSONStr);
                expect(enNavigation.docs[0].tocLevels).toEqual([2, 3]);
                expect(enNavigation.navs[0].items[0].tocLevels).toEqual([2, 3]);
            });

            it('should leave tocLevels undefined when only themeConfig.tocLevels is configured', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(initialFiles));
                updateContextConfig(context, {
                    themeConfig: {
                        tocLevels: [2, 4],
                    },
                });
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enNavigation = JSON.parse(enJSONStr);
                expect(enNavigation.docs[0].tocLevels).toBeUndefined();
                expect(enNavigation.navs[0].items[0].tocLevels).toBeUndefined();
            });

            it('should normalize grouped external navs, auto-detect external links and localize groups', async () => {
                spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(initialFiles));
                updateContextConfig(context, {
                    locales: [
                        { key: 'en-us', name: 'English' },
                        { key: 'zh-cn', name: '中文' },
                    ],
                    defaultLocale: 'en-us',
                    navs: [
                        {
                            title: 'Community',
                            path: '',
                            locales: {
                                'zh-cn': { title: '社区' },
                            },
                            items: [
                                {
                                    title: 'Repositories',
                                    locales: {
                                        'zh-cn': { title: '仓库' },
                                    },
                                    items: [
                                        {
                                            title: 'GitHub',
                                            path: 'https://github.com/docgeni/docgeni',
                                            locales: { 'zh-cn': { title: 'GitHub 仓库' } },
                                        },
                                        { title: 'Intro', path: 'guides/intro' },
                                    ],
                                },
                                { title: 'Discord', path: '//discord.gg/docgeni' },
                            ],
                        },
                    ],
                });
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enNavigation = JSON.parse(enJSONStr);
                const enCommunity = enNavigation.navs.find((nav: any) => nav.title === 'Community');
                expect(enCommunity.items[0].title).toBe('Repositories');
                expect(enCommunity.items[0].items[0].title).toBe('GitHub');
                expect(enCommunity.items[0].items[0].path).toBe('https://github.com/docgeni/docgeni');
                expect(enCommunity.items[0].items[0].isExternal).toBe(true);
                expect(enCommunity.items[0].items[1].title).toBe('Intro');
                expect(enCommunity.items[0].items[1].path).toBe('guides/intro');
                expect(enCommunity.items[0].items[1].isExternal).toBeUndefined();
                expect(enCommunity.items[1].title).toBe('Discord');
                expect(enCommunity.items[1].path).toBe('//discord.gg/docgeni');
                expect(enCommunity.items[1].isExternal).toBe(true);

                const zhJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-zh-cn.json`);
                const zhNavigation = JSON.parse(zhJSONStr);
                const zhCommunity = zhNavigation.navs.find((nav: any) => nav.title === '社区');
                expect(zhCommunity.items[0].title).toBe('仓库');
                expect(zhCommunity.items[0].items[0].title).toBe('GitHub 仓库');
                expect(zhCommunity.items[0].locales).toBeUndefined();
                expect(zhCommunity.locales).toBeUndefined();
            });

            it('should keep prev / next front matter on doc items and navigation items', async () => {
                initialFiles[`${DEFAULT_TEST_ROOT_PATH}/docs/${dir}guides/intro.md`] =
                    `---\ntitle: Introduce\norder: 10\nprev: false\nnext:\n  text: GitHub\n  link: https://github.com/docgeni/docgeni\n---\n\nHello Docgeni!`;
                spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(initialFiles));
                const host = createTestDocgeniFsHost(initialFiles);
                updateContext(context, { host: host });
                await context.docsBuilder.run();
                const navsBuilder = new NavsBuilder(context);
                await navsBuilder.run();

                const enJSONStr = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
                const enNavigation = JSON.parse(enJSONStr);
                expect(enNavigation.docs[0].prev).toBe(false);
                expect(enNavigation.docs[0].next).toEqual({
                    text: 'GitHub',
                    link: 'https://github.com/docgeni/docgeni',
                });
                expect(enNavigation.navs[0].items[0].prev).toBe(false);
                expect(enNavigation.navs[0].items[0].next).toEqual({
                    text: 'GitHub',
                    link: 'https://github.com/docgeni/docgeni',
                });
            });
        });
    }
});
