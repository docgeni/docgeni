import { Docgeni, DEFAULT_BUILD_CONFIG, DEFAULT_CONFIG, DocgeniConfig } from '../src';
import { toolkit, fs } from '@docgeni/toolkit';
import { createTestDocgeniFsHost } from '../../toolkit/src/testing';
import { expectThrowAsync } from '../src/testing';
import { normalize, getSystemPath } from '@angular-devkit/core';

describe('#config', () => {
    let docgeniHost: fs.DocgeniFsHost;
    beforeEach(() => {
        docgeniHost = createTestDocgeniFsHost({
            'docs/getting-started.md': 'Getting Started',
        });
    });

    describe('normalize', () => {
        it('should normalize default config success', async () => {
            const docgeni = new Docgeni({});
            expect(docgeni.config.defaultLocale).toEqual(DEFAULT_CONFIG.defaultLocale);
            expect(docgeni.config.title).toEqual(DEFAULT_CONFIG.title);
            expect(docgeni.config.description).toEqual(DEFAULT_CONFIG.description);
            expect(docgeni.config.mode).toEqual(DEFAULT_CONFIG.mode);
            expect(docgeni.config.theme).toEqual(DEFAULT_CONFIG.theme);
            expect(docgeni.config.docsDir).toEqual(DEFAULT_CONFIG.docsDir);
            expect(docgeni.config.siteDir).toEqual(DEFAULT_CONFIG.siteDir);
            expect(docgeni.config.publicDir).toEqual(DEFAULT_CONFIG.publicDir);
            expect(docgeni.config.outputDir).toEqual(DEFAULT_CONFIG.outputDir);
            expect(docgeni.config.libs).toEqual([]);
            expect(docgeni.config.locales).toEqual([
                {
                    name: DEFAULT_CONFIG.defaultLocale,
                    key: DEFAULT_CONFIG.defaultLocale,
                },
            ]);

            expect(docgeni.config).toEqual({
                title: 'Docgeni',
                description: '',
                mode: 'lite',
                theme: 'default',
                docsDir: 'docs',
                siteDir: '.docgeni/site',
                componentsDir: '.docgeni/components',
                outputDir: 'dist/docgeni-site',
                publicDir: '.docgeni/public',
                locales: [{ name: 'en-us', key: 'en-us' }],
                defaultLocale: 'en-us',
                appearance: false,
                switchTheme: false,
                libs: [],
                navs: [],
                toc: 'content',
                themeConfig: {
                    layout: 'sidebar',
                    navbar: { nav: false, actions: false },
                    toc: 'content',
                    footer: undefined,
                    search: { disable: false, provider: 'local' },
                },
                renderMode: 'csr',
                build: DEFAULT_BUILD_CONFIG,
            });
        });

        it('should get correct config when input custom config', () => {
            const customConfig: DocgeniConfig = {
                title: toolkit.strings.generateRandomId(),
                description: toolkit.strings.generateRandomId(),
                mode: 'full',
                theme: 'angular',
                baseHref: '/',
                docsDir: toolkit.strings.generateRandomId(),
                siteDir: toolkit.strings.generateRandomId(),
                componentsDir: toolkit.strings.generateRandomId(),
                outputDir: `dist/${toolkit.strings.generateRandomId()}`,
                publicDir: `.docgeni/${toolkit.strings.generateRandomId()}`,
                locales: [
                    { key: 'en-us', name: 'EN' },
                    { key: 'zh-cn', name: '中文' },
                    { key: 'zh-tw', name: '繁体' },
                ],
                defaultLocale: 'zh-tw',
                switchTheme: true,
                libs: [
                    {
                        name: 'alib',
                        rootDir: './packages/a-lib',
                        include: ['common'],
                        exclude: '',
                        categories: [
                            {
                                id: 'general',
                                title: '通用',
                                locales: {
                                    'en-us': {
                                        title: 'General',
                                    },
                                },
                            },
                            {
                                id: 'layout',
                                title: '布局',
                                locales: {
                                    'en-us': {
                                        title: 'Layout',
                                    },
                                },
                            },
                        ],
                    },
                ],
                navs: [
                    {
                        title: '组件',
                        path: 'components',
                        lib: 'alib',
                        locales: {
                            'en-us': {
                                title: 'Components',
                            },
                        },
                    },
                    {
                        title: 'GitHub',
                        path: 'https://github.com/docgeni/docgeni',
                        isExternal: true,
                    },
                ],
                footer: 'Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode',
                toc: 'menu',
            };
            const docgeni = new Docgeni({
                config: customConfig,
            });

            expect(docgeni.config).toEqual({
                ...customConfig,
                appearance: true,
                switchTheme: true,
                toc: 'menu',
                footer: customConfig.footer,
                themeConfig: {
                    layout: 'site',
                    navbar: { nav: true, actions: true },
                    toc: 'menu',
                    footer: customConfig.footer,
                    search: { disable: false, provider: 'local' },
                },
                renderMode: 'csr',
                build: DEFAULT_BUILD_CONFIG,
            });
        });

        it('should keep per-locale site config overrides', () => {
            const docgeni = new Docgeni({
                config: {
                    title: 'Docgeni',
                    description: 'Root description',
                    locales: [
                        { key: 'en-us', name: 'English', title: 'Docs', description: 'English description' },
                        {
                            key: 'zh-cn',
                            name: '中文',
                            title: '文档站',
                            titleTemplate: ':title | :siteTitle',
                            themeConfig: {
                                layout: 'site',
                                footer: '中文页脚',
                                search: { disable: true },
                            },
                        },
                    ],
                    defaultLocale: 'en-us',
                },
            });

            expect(docgeni.config.locales).toEqual([
                { key: 'en-us', name: 'English', title: 'Docs', description: 'English description' },
                {
                    key: 'zh-cn',
                    name: '中文',
                    title: '文档站',
                    titleTemplate: ':title | :siteTitle',
                    themeConfig: {
                        layout: 'site',
                        footer: '中文页脚',
                        search: { disable: true },
                    },
                },
            ]);
        });

        it('should validate per-locale site config overrides', () => {
            const valid = new Docgeni({
                config: {
                    locales: [{ key: 'ar', name: 'العربية', lang: 'ar-SA', dir: 'rtl' }],
                    defaultLocale: 'ar',
                },
            });
            expect(valid.config.locales).toEqual([{ key: 'ar', name: 'العربية', lang: 'ar-SA', dir: 'rtl' }]);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [{ key: 'en-us', name: 'English', lang: '' }],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.lang must be a non-empty string/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [{ key: 'en-us', name: 'English', dir: 'auto' as any }],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.dir must be ltr or rtl/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [{ key: 'en-us', name: 'English', title: 123 as any }],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.title must be a string/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [{ key: 'en-us', name: 'English', themeConfig: { layout: 'grid' as any } }],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.themeConfig\.layout must be sidebar or site/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [{ key: 'en-us', name: 'English', themeConfig: { search: { provider: 'other' as any } } }],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.themeConfig\.search\.provider must be local or algolia/);
        });

        it('should let themeConfig override the layout defaults from mode', () => {
            const docgeni = new Docgeni({
                config: {
                    mode: 'lite',
                    appearance: false,
                    switchTheme: true,
                    toc: 'menu',
                    footer: 'legacy footer',
                    themeConfig: {
                        layout: 'site',
                        navbar: { nav: true, actions: true },
                        toc: 'hidden',
                        footer: 'theme footer',
                        search: { disable: true, provider: 'algolia' },
                    },
                },
            });

            expect(docgeni.config.appearance).toBe(false);
            expect(docgeni.config.switchTheme).toBe(false);
            expect(docgeni.config.toc).toBe('hidden');
            expect(docgeni.config.footer).toBe('theme footer');
            expect(docgeni.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'hidden',
                footer: 'theme footer',
                search: { disable: true, provider: 'algolia' },
            });
        });

        it('should default themeConfig.search.provider to algolia when algolia is configured', () => {
            const withAlgolia = new Docgeni({
                config: {
                    algolia: {
                        apiKey: 'test-key',
                        indexName: 'test-index',
                    },
                },
            });
            expect(withAlgolia.config.themeConfig?.search).toEqual({
                disable: false,
                provider: 'algolia',
            });

            const explicitLocal = new Docgeni({
                config: {
                    algolia: {
                        apiKey: 'test-key',
                        indexName: 'test-index',
                    },
                    themeConfig: {
                        search: { provider: 'local' },
                    },
                },
            });
            expect(explicitLocal.config.themeConfig?.search).toEqual({
                disable: false,
                provider: 'local',
            });
        });

        it('should normalize tocLevels from top-level and themeConfig', () => {
            const fromTopLevel = new Docgeni({
                config: {
                    tocLevels: [2, 3],
                },
            });
            expect(fromTopLevel.config.tocLevels).toEqual([2, 3]);
            expect(fromTopLevel.config.themeConfig?.tocLevels).toEqual([2, 3]);

            const fromThemeConfig = new Docgeni({
                config: {
                    tocLevels: [1, 4],
                    themeConfig: {
                        tocLevels: [2, 5],
                    },
                },
            });
            expect(fromThemeConfig.config.themeConfig?.tocLevels).toEqual([2, 5]);
        });

        it('should normalize themeConfig.socialLinks and keep locale overrides', () => {
            const socialLinks = [
                { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
                { icon: { svg: '<svg viewBox="0 0 24 24"></svg>' }, link: 'https://example.com', ariaLabel: 'Custom' },
            ];
            const docgeni = new Docgeni({
                config: {
                    themeConfig: {
                        socialLinks,
                    },
                    locales: [
                        { key: 'en-us', name: 'English' },
                        {
                            key: 'zh-cn',
                            name: '中文',
                            themeConfig: {
                                socialLinks: [{ icon: 'discord', link: 'https://discord.gg/docgeni' }],
                            },
                        },
                    ],
                },
            });
            expect(docgeni.config.themeConfig?.socialLinks).toEqual(socialLinks);
            expect(docgeni.config.locales?.[1].themeConfig?.socialLinks).toEqual([{ icon: 'discord', link: 'https://discord.gg/docgeni' }]);
        });

        it('should validate themeConfig.socialLinks', () => {
            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                socialLinks: 'github' as any,
                            },
                        },
                    }),
            ).toThrowError(/themeConfig\.socialLinks must be an array/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                socialLinks: [{ icon: 'github' }] as any,
                            },
                        },
                    }),
            ).toThrowError(/themeConfig\.socialLinks\[0\]/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                socialLinks: [{ icon: { svg: '' }, link: 'https://example.com' }] as any,
                            },
                        },
                    }),
            ).toThrowError(/themeConfig\.socialLinks\[0\]/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                socialLinks: [{ icon: 'github', link: '' }] as any,
                            },
                        },
                    }),
            ).toThrowError(/themeConfig\.socialLinks\[0\]/);

            expect(
                () =>
                    new Docgeni({
                        config: {
                            locales: [
                                {
                                    key: 'en-us',
                                    name: 'English',
                                    themeConfig: { socialLinks: [{ icon: 'x', link: '', ariaLabel: 1 as any }] },
                                },
                            ],
                        },
                    }),
            ).toThrowError(/locales\.en-us\.themeConfig\.socialLinks\[0\]/);
        });

        it('should keep navbar actions off when themeConfig.navbar.actions is false', () => {
            const docgeni = new Docgeni({
                config: {
                    themeConfig: {
                        navbar: { actions: false },
                    },
                },
            });

            expect(docgeni.config.themeConfig?.navbar).toEqual({ nav: false, actions: false });
        });

        it('should support themeConfig.navbar boolean shorthand', () => {
            const hiddenNavbar = new Docgeni({
                config: {
                    mode: 'full',
                    themeConfig: {
                        layout: 'sidebar',
                        navbar: false,
                    },
                },
            });
            expect(hiddenNavbar.config.themeConfig?.navbar).toEqual({ nav: false, actions: false });

            const visibleNavbar = new Docgeni({
                config: {
                    mode: 'lite',
                    themeConfig: {
                        navbar: true,
                    },
                },
            });
            expect(visibleNavbar.config.themeConfig?.navbar).toEqual({ nav: true, actions: true });
        });

        it('should apply built-in vue theme defaults and merge in order: theme < explicit mode < user themeConfig', () => {
            const vueOnly = new Docgeni({
                config: {
                    theme: 'vue',
                },
            });
            expect(vueOnly.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: true, actions: true },
                toc: 'content',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });

            const vueWithMode = new Docgeni({
                config: {
                    theme: 'vue',
                    mode: 'full',
                },
            });
            expect(vueWithMode.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });

            const vueWithLite = new Docgeni({
                config: {
                    theme: 'vue',
                    mode: 'lite',
                },
            });
            expect(vueWithLite.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: false, actions: false },
                toc: 'content',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });

            const vueWithModeAndUser = new Docgeni({
                config: {
                    theme: 'vue',
                    mode: 'lite',
                    themeConfig: {
                        navbar: { nav: true, actions: false },
                        toc: 'menu',
                    },
                },
            });
            expect(vueWithModeAndUser.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: true, actions: false },
                toc: 'menu',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });
        });

        it('should apply built-in react theme defaults and allow mode/themeConfig overrides', () => {
            const reactOnly = new Docgeni({
                config: {
                    theme: 'react',
                },
            });
            expect(reactOnly.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });

            const reactWithOverride = new Docgeni({
                config: {
                    theme: 'react',
                    themeConfig: {
                        layout: 'sidebar',
                        navbar: { actions: false },
                        toc: 'menu',
                    },
                },
            });
            expect(reactWithOverride.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: true, actions: false },
                toc: 'menu',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });
        });

        it('should apply built-in ai theme defaults and allow themeConfig overrides', () => {
            const aiOnly = new Docgeni({
                config: {
                    theme: 'ai',
                },
            });
            expect(aiOnly.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });

            const aiWithOverride = new Docgeni({
                config: {
                    theme: 'ai',
                    themeConfig: {
                        layout: 'sidebar',
                        navbar: { actions: false },
                        toc: 'menu',
                    },
                },
            });
            expect(aiWithOverride.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: true, actions: false },
                toc: 'menu',
                footer: undefined,
                search: { disable: false, provider: 'local' },
            });
        });

        it('should merge external theme defaults, explicit mode defaults, and user themeConfig in order', async () => {
            const cwd = process.cwd();
            docgeniHost.writeFile(
                `${cwd}/my-theme/index.ts`,
                `export default {
                    name: 'custom-theme',
                    themeConfig: {
                        layout: 'site',
                        navbar: { nav: true, actions: false },
                        toc: 'menu',
                        footer: 'theme footer',
                    },
                };`,
            );

            const themeOnly = new Docgeni({
                config: {
                    theme: './my-theme',
                },
                host: docgeniHost,
            });
            await themeOnly.resolveTheme();
            expect(themeOnly.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: false },
                toc: 'menu',
                footer: 'theme footer',
                search: { disable: false, provider: 'local' },
            });
            expect(themeOnly.config.toc).toBe('menu');
            expect(themeOnly.config.footer).toBe('theme footer');

            const withExplicitMode = new Docgeni({
                config: {
                    theme: './my-theme',
                    mode: 'lite',
                },
                host: docgeniHost,
            });
            await withExplicitMode.resolveTheme();
            expect(withExplicitMode.config.themeConfig).toEqual({
                layout: 'sidebar',
                navbar: { nav: false, actions: false },
                toc: 'menu',
                footer: 'theme footer',
                search: { disable: false, provider: 'local' },
            });

            const withUserOverride = new Docgeni({
                config: {
                    theme: './my-theme',
                    mode: 'lite',
                    themeConfig: {
                        layout: 'site',
                        navbar: { actions: true },
                        toc: 'hidden',
                        footer: 'user footer',
                    },
                },
                host: docgeniHost,
            });
            await withUserOverride.resolveTheme();
            expect(withUserOverride.config.themeConfig).toEqual({
                layout: 'site',
                navbar: { nav: false, actions: true },
                toc: 'hidden',
                footer: 'user footer',
                search: { disable: false, provider: 'local' },
            });
        });

        it('should normalize lib and keep libs compatible', () => {
            const library = {
                name: 'alib',
                rootDir: './packages/a-lib',
            };
            const fromLib = new Docgeni({
                config: {
                    lib: library,
                },
            });
            expect(fromLib.config.libs).toEqual([library]);
            expect(fromLib.config.lib).toEqual([library]);

            const fromLibArray = new Docgeni({
                config: {
                    lib: [library],
                },
            });
            expect(fromLibArray.config.libs).toEqual([library]);
            expect(fromLibArray.config.lib).toEqual([library]);

            const fromLibs = new Docgeni({
                config: {
                    libs: [library],
                },
            });
            expect(fromLibs.config.libs).toEqual([library]);
            expect(fromLibs.config.lib).toBeUndefined();

            const fromLibsObject = new Docgeni({
                config: {
                    libs: library,
                },
            });
            expect(fromLibsObject.config.libs).toEqual([library]);
            expect(fromLibsObject.config.lib).toBeUndefined();

            expect(
                () =>
                    new Docgeni({
                        config: {
                            lib: library,
                            libs: [library],
                        },
                    }),
            ).toThrowError(/either "lib" or "libs"/);
        });

        it('should use custom locales', () => {
            const docgeni = new Docgeni({
                config: {
                    locales: [
                        {
                            key: 'en-us',
                            name: 'EN',
                        },
                    ],
                },
            });
            expect(docgeni.config.locales).toEqual([
                {
                    key: 'en-us',
                    name: 'EN',
                },
            ]);
        });
    });

    describe('verify', () => {
        it('should throw error when default locale is not in locales', async () => {
            await expectThrowAsync(async () => {
                await new Docgeni({
                    config: {
                        locales: [
                            {
                                key: 'en-us',
                                name: 'EN',
                            },
                        ],
                        defaultLocale: 'zh-cn',
                    },
                }).verifyConfig();
            }, `default locale(zh-cn) is not in locales`);
        });

        it('should throw error when default locale has not in locales', async () => {
            await expectThrowAsync(async () => {
                docgeniHost.writeFile(`${process.cwd()}/docs/index.md`, 'content');
                const docgeni = new Docgeni({
                    config: {
                        locales: [
                            {
                                key: 'en-us',
                                name: 'EN',
                            },
                        ],
                        defaultLocale: 'zh-cn',
                    },
                    host: docgeniHost,
                });
                await docgeni.verifyConfig();
            }, `default locale(zh-cn) is not in locales`);
        });

        it('should throw error when doc dir has not exists', async () => {
            const notFoundPath = 'not-found/path';
            const expectFullPath = normalize(`${process.cwd()}/${notFoundPath}`);
            await expectThrowAsync(
                async () => {
                    const docgeni = new Docgeni({
                        config: {
                            docsDir: notFoundPath,
                        },
                        host: docgeniHost,
                    });
                    await docgeni.verifyConfig();
                },
                `docs dir(${notFoundPath}) has not exists, full path: ${getSystemPath(expectFullPath)}`,
            );
            docgeniHost.writeFile(`${process.cwd()}/${notFoundPath}/index.md`, 'content');
            await new Docgeni({
                config: {
                    docsDir: notFoundPath,
                },
                host: docgeniHost,
            }).verifyConfig();
        });

        // it('should throw error when siteProject is not found', async () => {
        //     const notFoundProject = 'not-found-project-name';

        //     await expectThrowAsync(async () => {
        //         const docgeni = new Docgeni({
        //             config: {
        //                 siteProjectName: notFoundProject
        //             },
        //             host: docgeniHost
        //         });
        //         await docgeni.run();
        //     }, `site project name(${notFoundProject}) is not exists`);
        // });

        it('should throw error when mode is not match', async () => {
            await expectThrowAsync(async () => {
                const docgeni = new Docgeni({
                    config: {
                        mode: 'full1' as any,
                    },
                    host: docgeniHost,
                });
                await docgeni.verifyConfig();
            }, `mode must be full or lite, current is full1`);
        });

        it('should throw error when serverRoutes is used with csr', async () => {
            await expectThrowAsync(async () => {
                const docgeni = new Docgeni({
                    config: {
                        renderMode: 'csr',
                        serverRoutes: [{ path: 'guides/playground', renderMode: 'client' }],
                    },
                    host: docgeniHost,
                });
                await docgeni.verifyConfig();
            }, `serverRoutes requires renderMode ssg or ssr`);
        });

        it('should throw error when renderMode is not match', async () => {
            await expectThrowAsync(async () => {
                const docgeni = new Docgeni({
                    config: {
                        renderMode: 'isr' as any,
                    },
                    host: docgeniHost,
                });
                await docgeni.verifyConfig();
            }, `renderMode must be csr, ssg or ssr, current is isr`);
        });

        it('should throw error when build.inlineStyleLanguage is not match', async () => {
            await expectThrowAsync(async () => {
                const docgeni = new Docgeni({
                    config: {
                        build: {
                            inlineStyleLanguage: 'stylus' as any,
                        },
                    },
                    host: docgeniHost,
                });
                await docgeni.verifyConfig();
            }, `build.inlineStyleLanguage must be css, scss, sass, less, current is stylus`);
        });

        it('should throw error when themeConfig.navbar is invalid', () => {
            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                navbar: 'none' as any,
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.navbar must be a boolean or an object, current is none');

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                navbar: {
                                    nav: 'true' as any,
                                },
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.navbar.nav must be a boolean, current is true');

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                navbar: {
                                    actions: 'false' as any,
                                },
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.navbar.actions must be a boolean, current is false');
        });

        it('should throw error when tocLevels is invalid', () => {
            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                tocLevels: [1, 7] as any,
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.tocLevels must be a [min, max] heading level pair between 1 and 6, current is [1,7]');

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                tocLevels: [3, 2] as any,
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.tocLevels must be a [min, max] heading level pair between 1 and 6, current is [3,2]');

            expect(
                () =>
                    new Docgeni({
                        config: {
                            tocLevels: [1, 4, 6] as any,
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('tocLevels must be a [min, max] heading level pair between 1 and 6, current is [1,4,6]');
        });

        it('should throw error when themeConfig.search is invalid', () => {
            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                search: {
                                    disable: 'true' as any,
                                },
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.search.disable must be a boolean, current is true');

            expect(
                () =>
                    new Docgeni({
                        config: {
                            themeConfig: {
                                search: {
                                    provider: 'elastic' as any,
                                },
                            },
                        },
                        host: docgeniHost,
                    }),
            ).toThrowError('themeConfig.search.provider must be local or algolia, current is elastic');
        });

        it('should throw error when theme path, package, or export is invalid during verifyConfig', async () => {
            const cwd = process.cwd();
            docgeniHost.writeFile(`${cwd}/docs/index.md`, 'content');
            docgeniHost.writeFile(`${cwd}/bad-theme.ts`, `export const x = 1;`);

            await expectAsync(
                new Docgeni({
                    config: {
                        theme: './not-exists-theme',
                    },
                    host: docgeniHost,
                }).verifyConfig(),
            ).toBeRejectedWithError(/Theme path "\.\/not-exists-theme" does not exist/);

            await expectAsync(
                new Docgeni({
                    config: {
                        theme: 'docgeni-theme-not-installed',
                    },
                    host: docgeniHost,
                }).verifyConfig(),
            ).toBeRejectedWithError(/Cannot resolve theme package "docgeni-theme-not-installed"/);

            await expectAsync(
                new Docgeni({
                    config: {
                        theme: './bad-theme.ts',
                    },
                    host: docgeniHost,
                }).verifyConfig(),
            ).toBeRejectedWithError(/must have a default export/);
        });
    });
});
