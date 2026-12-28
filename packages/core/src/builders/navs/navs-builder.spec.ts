import { createTestDocgeniFsHost } from '../../../../toolkit/src/testing';
import { DocgeniContext } from '../../docgeni.interface';
import { createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH, FixtureResult, loadFixture, updateContext } from '../../testing';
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
        });
    }
});
