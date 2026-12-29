import { DocgeniSiteConfig } from './../interfaces/config';
import { CONFIG_TOKEN, GlobalContext } from './global-context';
import { createServiceFactory, createHttpFactory, SpectatorHttp, HttpMethod } from '@ngneat/spectator';
import { DocItem, DocgeniAppearance, NavigationItem } from '../interfaces';
import { TestBed } from '@angular/core/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient, provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { Location } from '@angular/common';
import { EnvironmentProviders, PLATFORM_ID, Provider } from '@angular/core';
import { BUILTIN_THEMES, defineTheme, DOCGENI_THEME, provideDocgeniTheme } from '../theme/theme';

describe('GlobalContext', () => {
    let spectator: SpectatorHttp<GlobalContext>;
    const createService = createHttpFactory({
        service: GlobalContext,
        providers: [
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    defaultLocale: 'zh-cn',
                },
            },
        ],
        mocks: [],
    });

    function createGlobalContext(
        config: Partial<DocgeniSiteConfig>,
        options?: {
            url?: string;
            providers?: Array<Provider | EnvironmentProviders>;
        },
    ) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [],
            providers: [
                GlobalContext,
                { provide: CONFIG_TOKEN, useValue: config },
                ...(options?.providers || []),
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ],
        });
        if (options?.url) {
            TestBed.inject(Location).go(options.url);
        }
        return TestBed.inject(GlobalContext);
    }

    afterEach(() => {
        window.localStorage.setItem('docgeni-locale', '');
    });

    it('should create success', () => {
        spectator = createService();
        expect(spectator.service).toBeTruthy();
    });

    describe('locale', () => {
        beforeEach(() => {
            window.localStorage.setItem('docgeni-locale', '');
        });

        afterEach(() => {
            window.localStorage.setItem('docgeni-locale', '');
        });

        it(`should set locale from defaultLocale in site config`, () => {
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
            });
            expect(globalContext.locale).toBe('zh-cn');
        });

        it(`should set locale from cache`, () => {
            window.localStorage.setItem('docgeni-locale', 'en-us');
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                locales: [
                    { key: 'zh-cn', name: '中文' },
                    { key: 'en-us', name: '英文' },
                ],
            } as DocgeniSiteConfig);
            expect(globalContext.locale).toBe('en-us');
        });

        it(`should use default locale when cache locale is not in locales`, () => {
            window.localStorage.setItem('docgeni-locale', 'en-us');
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                locales: [{ key: 'zh-cn', name: '中文' }],
            } as DocgeniSiteConfig);
            expect(globalContext.locale).toBe('zh-cn');
        });

        it(`should use browser locale`, () => {
            const browserLanguage = window.navigator.language;
            const globalContext = createGlobalContext({
                defaultLocale: '',
                locales: [{ key: browserLanguage, name: browserLanguage }],
            } as DocgeniSiteConfig);
            expect(globalContext.locale).toBe(browserLanguage);
        });

        it(`should use url locale`, () => {
            const globalContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    locales: [
                        { key: 'zh-cn', name: '中文' },
                        { key: 'en-us', name: 'EN' },
                    ],
                } as DocgeniSiteConfig,
                { url: '/en-us/hello' },
            );
            expect(globalContext.locale).toBe('en-us');
        });

        it(`should resolve locale paths and switch locale with URL rewriting`, () => {
            const globalContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    locales: [
                        { key: 'zh-cn', name: '中文' },
                        { key: 'en-us', name: 'English' },
                        { key: 'ja-jp', name: '日本語' },
                    ],
                } as DocgeniSiteConfig,
                { url: '/guides/intro' },
            );
            const location = TestBed.inject(Location);
            const reloadSpy = vi.spyOn(globalContext, 'reloadPage').mockImplementation(() => undefined);

            expect(globalContext.resolveLocalePath('en-us')).toBe('/en-us/guides/intro');
            expect(globalContext.resolveLocalePath('zh-cn')).toBe('/guides/intro');

            globalContext.switchLocale('en-us');
            expect(globalContext.locale).toBe('en-us');
            expect(location.path()).toBe('/en-us/guides/intro');
            expect(reloadSpy).toHaveBeenCalledTimes(1);

            globalContext.switchLocale('ja-jp', { reload: false });
            expect(globalContext.locale).toBe('ja-jp');
            expect(location.path()).toBe('/ja-jp/guides/intro');
            expect(reloadSpy).toHaveBeenCalledTimes(1);

            globalContext.switchLocale('zh-cn', { reload: false });
            expect(globalContext.locale).toBe('zh-cn');
            expect(location.path()).toBe('/guides/intro');

            location.go('/');
            expect(globalContext.resolveLocalePath('en-us')).toBe('/en-us');
            location.go('/en-us');
            expect(globalContext.resolveLocalePath('zh-cn')).toBe('/');
        });
    });

    it('should override themeConfig.socialLinks at locale level and update via setThemeConfig', () => {
        const baseSocialLinks = [{ icon: 'github', link: 'https://github.com/docgeni/docgeni' }];
        const zhSocialLinks = [{ icon: 'discord', link: 'https://discord.gg/docgeni' }];
        const context = createGlobalContext({
            defaultLocale: 'en-us',
            locales: [
                { key: 'en-us', name: 'English' },
                {
                    key: 'zh-cn',
                    name: '中文',
                    themeConfig: {
                        socialLinks: zhSocialLinks,
                    },
                },
            ],
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: false, provider: 'local' },
                socialLinks: baseSocialLinks,
            },
        } as DocgeniSiteConfig);

        expect(context.resolveThemeConfig().socialLinks).toEqual(baseSocialLinks);
        context.setLocale('zh-cn');
        expect(context.resolveThemeConfig().socialLinks).toEqual(zhSocialLinks);

        context.setLocale('en-us');
        const updatedSocialLinks = [{ icon: 'x', link: 'https://x.com/docgeni' }];
        context.setThemeConfig({ socialLinks: updatedSocialLinks });
        expect(context.resolveThemeConfig().socialLinks).toEqual(updatedSocialLinks);
    });

    describe('locale attributes', () => {
        afterEach(() => {
            window.localStorage.setItem('docgeni-locale', '');
            document.documentElement.removeAttribute('dir');
        });

        it('should sync html lang and dir with the active locale', () => {
            const context = createGlobalContext({
                defaultLocale: 'zh-cn',
                locales: [
                    { key: 'zh-cn', name: '中文', lang: 'zh-Hans' },
                    { key: 'ar-sa', name: 'العربية' },
                    { key: 'he', name: 'Hebrew', dir: 'ltr' },
                    { key: 'custom', name: 'Custom', dir: 'rtl' },
                ],
            } as DocgeniSiteConfig);

            expect(document.documentElement.getAttribute('lang')).toBe('zh-Hans');
            expect(document.documentElement.hasAttribute('dir')).toBe(false);

            context.setLocale('ar-sa');
            expect(document.documentElement.getAttribute('lang')).toBe('ar-sa');
            expect(document.documentElement.getAttribute('dir')).toBe('rtl');
            expect(context.localeDir).toBe('rtl');

            context.setLocale('he');
            expect(document.documentElement.hasAttribute('dir')).toBe(false);

            context.setLocale('custom');
            expect(document.documentElement.getAttribute('dir')).toBe('rtl');
        });

        it('should delegate locale switching to the registered navigator', () => {
            const context = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    locales: [
                        { key: 'zh-cn', name: '中文' },
                        { key: 'en-us', name: 'English' },
                    ],
                } as DocgeniSiteConfig,
                { url: '/guides/intro' },
            );
            const reloadSpy = vi.spyOn(context, 'reloadPage').mockImplementation(() => undefined);
            const navigator = vi.fn(() => Promise.resolve(true));
            context.localeNavigator = navigator;

            expect(context.switchLocale('en-us')).toBe('/en-us/guides/intro');
            expect(navigator).toHaveBeenCalledWith('en-us', '/en-us/guides/intro');
            expect(reloadSpy).not.toHaveBeenCalled();

            context.switchLocale('en-us', { reload: true });
            expect(reloadSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('locale config', () => {
        beforeEach(() => {
            document.body.className = '';
            window.localStorage.setItem('docgeni-locale', '');
        });

        afterEach(() => {
            document.body.className = '';
            window.localStorage.clear();
        });

        it('should resolve per-locale site title, description, titleTemplate and themeConfig overrides', () => {
            const context = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    title: 'Docgeni',
                    description: 'Base description',
                    titleTemplate: ':title - :siteTitle',
                    mode: 'full',
                    locales: [
                        {
                            key: 'zh-cn',
                            name: '中文',
                            title: '文档站',
                            description: '中文描述',
                            titleTemplate: ':title | :siteTitle',
                            themeConfig: {
                                footer: '<p>zh footer</p>',
                                toc: 'menu',
                                search: { disable: true },
                            },
                        },
                        {
                            key: 'en-us',
                            name: 'English',
                            title: 'Docs',
                            description: 'English description',
                            themeConfig: {
                                layout: 'sidebar',
                                navbar: { actions: false },
                                footer: '<p>en footer</p>',
                                search: { provider: 'algolia' },
                            },
                        },
                    ],
                    themeConfig: {
                        layout: 'site',
                        navbar: { nav: true, actions: true },
                        footer: '<p>root footer</p>',
                        search: { disable: false, provider: 'local' },
                    },
                } as DocgeniSiteConfig,
                { url: '/en-us/guides/intro' },
            );

            expect(context.locale).toBe('en-us');
            expect(context.config.title).toBe('Docs');
            expect(context.config.description).toBe('English description');
            expect(context.config.titleTemplate).toBe(':title - :siteTitle');
            expect(context.layout).toBe('sidebar');
            expect(context.channelNav).toBe(true);
            expect(context.actionNav).toBe(false);
            expect(context.footerHtml).toBe('<p>en footer</p>');
            expect(context.searchDisabled).toBe(false);
            expect(context.resolveThemeConfig()).toEqual({
                layout: 'sidebar',
                navbar: { nav: true, actions: false },
                toc: 'content',
                footer: '<p>en footer</p>',
                search: { disable: false, provider: 'algolia' },
            });
            expect(document.body.classList.contains('dg-layout-sidebar')).toBe(true);

            context.switchLocale('zh-cn', { reload: false });
            expect(context.config.title).toBe('文档站');
            expect(context.config.description).toBe('中文描述');
            expect(context.config.titleTemplate).toBe(':title | :siteTitle');
            expect(context.layout).toBe('site');
            expect(context.footerHtml).toBe('<p>zh footer</p>');
            expect(context.searchDisabled).toBe(true);
            expect(context.resolveThemeConfig()).toEqual({
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'menu',
                footer: '<p>zh footer</p>',
                search: { disable: true, provider: 'local' },
            });
            expect(document.body.classList.contains('dg-layout-site')).toBe(true);
        });
    });

    describe('mode', () => {
        beforeEach(() => {
            document.body.className = '';
        });

        afterEach(() => {
            document.body.className = '';
            window.localStorage.clear();
        });

        it(`should set layout class from site config mode without adding dg-mode-* classes`, () => {
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
            } as DocgeniSiteConfig);
            expect(globalContext.config.mode).toBe('full');
            expect(globalContext.channelNav).toBe(true);
            expect(globalContext.actionNav).toBe(true);
            expect(document.body.classList.contains('dg-layout-site')).toBe(true);
            expect(document.body.classList.contains('dg-mode-full')).toBe(false);
        });

        it(`should map lite mode to sidebar layout with hidden navbar`, () => {
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'lite',
            } as DocgeniSiteConfig);
            expect(globalContext.config.mode).toBe('lite');
            expect(globalContext.layout).toBe('sidebar');
            expect(globalContext.channelNav).toBe(false);
            expect(globalContext.actionNav).toBe(false);
            expect(document.body.classList.contains('dg-layout-sidebar')).toBe(true);
            expect(document.body.classList.contains('dg-has-topbar')).toBe(false);
        });

        it('should mark light appearance on html when appearance is enabled, and keep default dark AI theme without the attribute when disabled', () => {
            const lightContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                appearance: true,
            } as DocgeniSiteConfig);
            expect(lightContext.appearance()).toBe(DocgeniAppearance.light);
            expect(document.documentElement.getAttribute('theme')).toBe('light');

            lightContext.setAppearance(DocgeniAppearance.dark);
            expect(document.documentElement.getAttribute('theme')).toBe('dark');

            lightContext.setAppearance(DocgeniAppearance.light);
            expect(document.documentElement.getAttribute('theme')).toBe('light');

            document.documentElement.removeAttribute('theme');
            createGlobalContext({
                defaultLocale: 'zh-cn',
                appearance: false,
            } as DocgeniSiteConfig);
            expect(document.documentElement.getAttribute('theme')).toBeNull();
        });

        it(`should set layout class from cached mode without adding dg-mode-* classes`, () => {
            window.localStorage.setItem('docgeni-mode', 'lite');
            const globalContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
            } as DocgeniSiteConfig);
            expect(globalContext.config.mode).toBe('lite');
            expect(globalContext.channelNav).toBe(false);
            expect(globalContext.actionNav).toBe(false);
            expect(document.body.classList.contains('dg-layout-sidebar')).toBe(true);
            expect(document.body.classList.contains('dg-layout-site')).toBe(false);
            expect(document.body.classList.contains('dg-mode-lite')).toBe(false);
            expect(document.body.classList.contains('dg-mode-full')).toBe(false);
        });
    });

    describe('theme', () => {
        beforeEach(() => {
            document.body.className = '';
        });

        afterEach(() => {
            document.body.className = '';
        });

        it('should add only dg-theme-default without dg-navbar-theme classes by default', () => {
            createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
            } as DocgeniSiteConfig);
            expect(document.body.classList.contains('dg-theme-default')).toBe(true);
            expect(document.body.classList.contains('dg-navbar-theme-default')).toBe(false);
            expect(document.body.classList.contains('dg-navbar-theme-undefined')).toBe(false);
        });

        it('should add only dg-theme-angular without dg-navbar-theme-angular for angular theme', () => {
            createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
                theme: 'angular',
            } as DocgeniSiteConfig);
            expect(document.body.classList.contains('dg-theme-angular')).toBe(true);
            expect(document.body.classList.contains('dg-navbar-theme-angular')).toBe(false);
        });

        it('should prefer DOCGENI_THEME name and sanitize path or package specifiers', () => {
            const themeContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: './themes/custom',
                } as DocgeniSiteConfig,
                {
                    providers: [{ provide: DOCGENI_THEME, useValue: { name: 'brand-docs' } }],
                },
            );
            expect(themeContext.theme).toBe('brand-docs');
            expect(document.body.classList.contains('dg-theme-brand-docs')).toBe(true);

            document.body.className = '';
            const sanitizedContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                theme: '@acme/docgeni-theme',
            } as DocgeniSiteConfig);
            expect(sanitizedContext.theme).toBe('acme-docgeni-theme');
            expect(document.body.classList.contains('dg-theme-acme-docgeni-theme')).toBe(true);
        });

        it('should apply inherited body theme classes from DOCGENI_THEME_CHAIN', () => {
            const vueChild = defineTheme({
                name: 'brand-vue',
                extends: 'vue',
            });
            const vueContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: 'brand-vue',
                } as DocgeniSiteConfig,
                {
                    providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.vue, vueChild)],
                },
            );
            expect(vueContext.theme).toBe('brand-vue');
            expect(document.body.classList.contains('dg-theme-vue')).toBe(true);
            expect(document.body.classList.contains('dg-theme-brand-vue')).toBe(true);
            expect(document.body.classList.contains('dg-theme-default')).toBe(false);

            document.body.className = '';
            const defaultChild = defineTheme({
                name: 'brand-default',
                extends: 'default',
            });
            createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: 'brand-default',
                } as DocgeniSiteConfig,
                {
                    providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, defaultChild)],
                },
            );
            expect(document.body.classList.contains('dg-theme-default')).toBe(true);
            expect(document.body.classList.contains('dg-theme-brand-default')).toBe(true);

            document.body.className = '';
            const unnamedAngularChild = defineTheme({
                extends: 'angular',
            });
            const angularContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: 'my-angular-theme',
                } as DocgeniSiteConfig,
                {
                    providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.angular, unnamedAngularChild)],
                },
            );
            expect(angularContext.theme).toBe('my-angular-theme');
            expect(document.body.classList.contains('dg-theme-angular')).toBe(true);
            expect(document.body.classList.contains('dg-theme-my-angular-theme')).toBe(true);
            expect(document.body.classList.contains('dg-theme-default')).toBe(false);

            document.body.className = '';
            const reactChild = defineTheme({
                name: 'brand-react',
                extends: 'react',
            });
            const reactContext = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: 'brand-react',
                } as DocgeniSiteConfig,
                {
                    providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.react, reactChild)],
                },
            );
            expect(reactContext.theme).toBe('brand-react');
            expect(document.body.classList.contains('dg-theme-react')).toBe(true);
            expect(document.body.classList.contains('dg-theme-brand-react')).toBe(true);
            expect(document.body.classList.contains('dg-theme-default')).toBe(false);
        });

        it('should resolve themeConfig.search defaults and overrides', () => {
            const defaultContext = createGlobalContext({
                defaultLocale: 'zh-cn',
            } as DocgeniSiteConfig);
            expect(defaultContext.searchDisabled).toBe(false);
            expect(defaultContext.resolveThemeConfig().search).toEqual({
                disable: false,
                provider: 'local',
            });

            const algoliaContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                algolia: {
                    apiKey: 'key',
                    indexName: 'idx',
                },
            } as DocgeniSiteConfig);
            expect(algoliaContext.resolveThemeConfig().search).toEqual({
                disable: false,
                provider: 'algolia',
            });

            const disabledContext = createGlobalContext({
                defaultLocale: 'zh-cn',
                themeConfig: {
                    layout: 'sidebar',
                    navbar: { nav: false, actions: true },
                    toc: 'content',
                    search: {
                        disable: true,
                        provider: 'local',
                    },
                },
            } as DocgeniSiteConfig);
            expect(disabledContext.searchDisabled).toBe(true);
            expect(disabledContext.resolveThemeConfig().search).toEqual({
                disable: true,
                provider: 'local',
            });
        });

        it('should update theme and body class via setTheme', () => {
            const context = createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
                theme: 'angular',
            } as DocgeniSiteConfig);
            expect(context.theme).toBe('angular');
            expect(document.body.classList.contains('dg-theme-angular')).toBe(true);

            context.setTheme('@acme/vue-docs');
            expect(context.theme).toBe('acme-vue-docs');
            expect(context.config.theme).toBe('@acme/vue-docs');
            expect(document.body.classList.contains('dg-theme-angular')).toBe(false);
            expect(document.body.classList.contains('dg-theme-acme-vue-docs')).toBe(true);
        });

        it('should preserve inherited body theme classes when switching back to a chained theme via setTheme', () => {
            const vueChild = defineTheme({
                name: 'brand-vue',
                extends: 'vue',
            });
            const context = createGlobalContext(
                {
                    defaultLocale: 'zh-cn',
                    theme: 'brand-vue',
                } as DocgeniSiteConfig,
                {
                    providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.vue, vueChild)],
                },
            );
            expect(document.body.classList.contains('dg-theme-vue')).toBe(true);
            expect(document.body.classList.contains('dg-theme-brand-vue')).toBe(true);

            context.setTheme('angular');
            expect(document.body.classList.contains('dg-theme-angular')).toBe(true);
            expect(document.body.classList.contains('dg-theme-vue')).toBe(false);
            expect(document.body.classList.contains('dg-theme-brand-vue')).toBe(false);

            context.setTheme('brand-vue');
            expect(document.body.classList.contains('dg-theme-vue')).toBe(true);
            expect(document.body.classList.contains('dg-theme-brand-vue')).toBe(true);
            expect(document.body.classList.contains('dg-theme-angular')).toBe(false);
        });

        it('should update themeConfig and body layout classes via setThemeConfig', () => {
            const context = createGlobalContext({
                defaultLocale: 'zh-cn',
                mode: 'full',
                footer: '<p>Initial</p>',
            } as DocgeniSiteConfig);
            expect(context.layout).toBe('site');
            expect(context.channelNav).toBe(true);
            expect(context.actionNav).toBe(true);
            expect(context.searchDisabled).toBe(false);
            expect(context.footerHtml).toBe('<p>Initial</p>');
            expect(document.body.classList.contains('dg-layout-site')).toBe(true);
            expect(document.body.classList.contains('dg-has-topbar')).toBe(true);

            context.setThemeConfig({
                layout: 'sidebar',
                navbar: { nav: false, actions: false },
                search: { disable: true },
                footer: '<p>Updated</p>',
            });
            expect(context.layout).toBe('sidebar');
            expect(context.channelNav).toBe(false);
            expect(context.actionNav).toBe(false);
            expect(context.searchDisabled).toBe(true);
            expect(context.footerHtml).toBe('<p>Updated</p>');
            expect(document.body.classList.contains('dg-layout-site')).toBe(false);
            expect(document.body.classList.contains('dg-layout-sidebar')).toBe(true);
            expect(document.body.classList.contains('dg-has-topbar')).toBe(false);

            context.setThemeConfig({ navbar: true });
            expect(context.channelNav).toBe(true);
            expect(context.actionNav).toBe(true);
            expect(document.body.classList.contains('dg-has-topbar')).toBe(true);

            context.setThemeConfig({ navbar: false });
            expect(context.channelNav).toBe(false);
            expect(context.actionNav).toBe(false);
            expect(document.body.classList.contains('dg-has-topbar')).toBe(false);

            context.setThemeConfig({ footer: undefined });
            expect(context.footerHtml).toBeUndefined();
            expect(context.layout).toBe('sidebar');
            expect(context.searchDisabled).toBe(true);
        });
    });

    it('should get now timestamp success', () => {
        spectator = createService();
        const beforeTimestamp = new Date().getTime();
        const expectedTimestamp = spectator.service.getNowTimestamp();
        const afterTimestamp = new Date().getTime();
        expect(expectedTimestamp >= beforeTimestamp).toBeTruthy();
        expect(expectedTimestamp <= afterTimestamp).toBeTruthy();
    });

    it('should get navigations success', () => {
        spectator = createService();
        const mockNowTimestamp = new Date().getTime();
        const getNowTimestampSyp = vi.spyOn(spectator.service, 'getNowTimestamp');
        getNowTimestampSyp.mockReturnValue(mockNowTimestamp);
        spectator.service.initialize().then((result) => {});
        const req = spectator.expectOne(`assets/content/navigations-zh-cn.json?t=${mockNowTimestamp}`, HttpMethod.GET);

        const data = {
            navs: [
                {
                    id: 'guide',
                    path: 'guide',
                    title: 'Guide',
                    items: [
                        {
                            id: 'guides/intro',
                            path: 'guides/intro',
                            channelPath: 'guides',
                            title: '介绍',
                            items: [
                                {
                                    id: 'index',
                                    path: 'intro',
                                    channelPath: 'guides',
                                    title: '介绍',
                                    order: 10,
                                    contentPath: 'docs/guides/intro/index.html',
                                },
                            ],
                        },
                    ],
                },
            ],
            docs: [
                {
                    id: 'index',
                    path: 'intro',
                    channelPath: 'guides',
                    title: '介绍',
                    order: 10,
                    contentPath: 'docs/guides/intro/index.html',
                },
            ],
        };
        req.flush(data);
        spectator.service.docItems.forEach((docItem) => {
            delete docItem.ancestors;
        });
        expect(spectator.service.navs).toEqual(data.navs);
        expect(spectator.service.docItems).toEqual(data.docs);
    });

    it('should load inline contents when navigations provide contentsPath', async () => {
        spectator = createService();
        const mockNowTimestamp = new Date().getTime();
        vi.spyOn(spectator.service, 'getNowTimestamp').mockReturnValue(mockNowTimestamp);
        const promise = spectator.service.initialize();
        const req = spectator.expectOne(`assets/content/navigations-zh-cn.json?t=${mockNowTimestamp}`, HttpMethod.GET);
        const data = {
            navs: [
                {
                    id: 'api',
                    path: 'api',
                    title: 'REST API',
                    items: [
                        {
                            id: 'api-operation-listPets',
                            path: 'api/operations/listPets',
                            channelPath: 'api',
                            title: 'List pets',
                            contentPath: 'openapi/zh-cn/operation/listPets.html',
                        },
                    ],
                },
            ],
            docs: [],
            contentsPath: 'openapi-contents-zh-cn.json',
        };
        req.flush(data);
        const contentsReq = spectator.expectOne(`assets/content/openapi-contents-zh-cn.json?t=${mockNowTimestamp}`, HttpMethod.GET);
        contentsReq.flush({ 'api-operation-listPets': '<div class="dg-openapi">inline</div>' });
        await promise;
        expect(spectator.service.docItems[0].content).toBe('<div class="dg-openapi">inline</div>');
    });

    it('should load local search index for locale', () => {
        spectator = createService();
        const mockNowTimestamp = new Date().getTime();
        vi.spyOn(spectator.service, 'getNowTimestamp').mockReturnValue(mockNowTimestamp);
        let result: unknown;
        spectator.service.loadSearchIndex().subscribe((value) => (result = value));
        const req = spectator.expectOne(`assets/content/search-index-zh-cn.json?t=${mockNowTimestamp}`, HttpMethod.GET);
        const data = { version: 1, locale: 'zh-cn', entries: [] };
        req.flush(data);
        expect(result).toEqual(data);
    });

    it('should sort doc items success', () => {
        const list: NavigationItem[] = [
            {
                id: '',
                title: '',
                path: '',
                items: [{ id: '', title: '', path: '', items: [{ id: '1', title: '', path: '', channelPath: '' }] }],
            },
            { id: '2', title: '', path: '', channelPath: '' },
            {
                id: '',
                title: '',
                path: '',
                items: [{ id: '3', title: '', path: '', channelPath: '' }],
            },
            { id: '', title: '', path: '', items: [{ id: '4', title: '', path: '', hidden: true, channelPath: '' }] },
        ] as NavigationItem[];
        const globalContext = createGlobalContext({} as DocgeniSiteConfig);
        const result = globalContext.sortDocItems(list);
        expect(result.length).toBe(3);
        expect(result.map((item) => item.id)).toEqual(['1', '2', '3']);
    });

    it('should exclude external links and grouped navigation leaves from doc items', () => {
        const list: NavigationItem[] = [
            { id: 'external-top', title: 'GitHub', path: 'https://github.com/docgeni/docgeni', isExternal: true },
            { id: 'protocol-top', title: 'Discord', path: '//discord.gg/docgeni' },
            {
                id: 'community',
                title: 'Community',
                path: '',
                items: [
                    {
                        id: 'repos',
                        title: 'Repositories',
                        path: '',
                        items: [
                            { id: 'github', title: 'GitHub', path: 'https://github.com/docgeni/docgeni' },
                            { id: 'guides-link', title: 'Guides', path: 'guides' },
                        ],
                    },
                ],
            },
            {
                id: 'guides',
                title: 'Guides',
                path: 'guides',
                items: [
                    {
                        id: 'intro',
                        title: 'Intro',
                        path: 'guides/intro',
                        channelPath: 'guides',
                        contentPath: 'docs/guides/intro.html',
                    },
                ],
            },
        ] as NavigationItem[];
        const globalContext = createGlobalContext({} as DocgeniSiteConfig);
        const result = globalContext.sortDocItems(list);
        expect(result.map((item) => item.id)).toEqual(['intro']);
        expect(result[0].path).toBe('guides/intro');
    });
});
