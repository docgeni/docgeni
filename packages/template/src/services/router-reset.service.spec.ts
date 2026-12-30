import { Component } from '@angular/core';
import { Router, RouterModule, Routes } from '@angular/router';
import { createServiceFactory, SpectatorService } from '@ngneat/spectator';
import { DocgeniSiteConfig, NavigationItem } from '../interfaces';
import { Home } from '../pages/home/home.component';
import { NotFound } from '../pages/not-found/not-found.component';
import { THEME_LAYOUT, THEME_OUTLETS } from '../theme/theme';
import { GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { RouterResetService } from './router-reset.service';

@Component({
    selector: 'custom-theme-layout',
    template: '',
})
class CustomThemeLayout {}

@Component({
    selector: 'custom-theme-home',
    template: '',
})
class CustomThemeHome {}

describe('router-reset.service', () => {
    let spectator: SpectatorService<RouterResetService>;
    let mockGlobal: { config: Partial<DocgeniSiteConfig>; navs: NavigationItem[]; docItems: NavigationItem[] };

    const createService = createServiceFactory({
        service: RouterResetService,
        providers: [
            NavigationService,
            {
                provide: GlobalContext,
                useFactory: function () {
                    return mockGlobal;
                },
            },
        ],
        imports: [RouterModule.forRoot([], {})],
        mocks: [],
    });

    beforeEach(() => {
        mockGlobal = {
            config: {
                defaultLocale: 'zh-cn',
                locales: [
                    {
                        key: 'zh-cn',
                        name: 'ZH',
                    },
                    {
                        key: 'en-us',
                        name: 'EN',
                    },
                ],
                mode: 'full',
            },
            navs: [
                {
                    id: '/guides',
                    path: 'guides',
                    title: 'Guide',
                    items: [
                        {
                            id: '/guides/getting-started',
                            path: 'guides/getting-started',
                            title: 'Getting Started',
                        },
                    ],
                },
            ],
            docItems: [
                {
                    id: '/guides/getting-started',
                    path: 'guides/getting-started',
                    channelPath: 'guides',
                    title: 'Getting Started',
                },
            ],
        };
    });

    it('should create success', () => {
        spectator = createService();
        expect(spectator.service).toBeTruthy();
        expect(spectator.inject(Router).config).toEqual([]);
    });

    it('should reset route config success for full mode', () => {
        spectator = createService();
        spectator.service.resetRoutes();
        const config = spectator.inject(Router).config;
        assertRoutes(config, ['en-us', '~examples/:name', '']);
        expect(config.find((route) => route.path === 'zh-cn')).toBeFalsy();
        const rootRoute = config.find((route) => route.path === '')!;
        assertRoutes(rootRoute.children!, ['', 'guides', 'guides/getting-started', '404', '**']);
        expect(rootRoute.children!.find((route) => route.path === '')!.data).toEqual({ standalone: true });
        expect(config.find((route) => route.path === 'en-us')!.children!.map((route) => route.path)).toEqual(
            rootRoute.children!.map((route) => route.path),
        );
    });

    it('should register lib component doc routes with children', () => {
        mockGlobal.navs = [
            {
                id: 'components',
                path: 'components',
                title: 'Components',
                lib: 'alib',
                items: [
                    {
                        id: 'button',
                        path: 'components/button',
                        title: 'Button',
                    },
                ],
            },
        ];
        mockGlobal.docItems = [
            {
                id: 'button',
                path: 'components/button',
                channelPath: 'components',
                title: 'Button',
                importSpecifier: 'alib/button',
                overview: true,
                api: true,
                examples: ['basic'],
            },
        ];
        spectator = createService();
        spectator.service.resetRoutes();
        const routes = spectator.inject(Router).config.find((route) => route.path === '')!.children!;
        expect(routes.find((route) => route.path === 'components/:id')).toBeFalsy();
        const libRoute = routes.find((route) => route.path === 'components/button');
        expect(libRoute).toBeTruthy();
        expect(libRoute!.children!.map((route) => route.path)).toEqual(['', 'overview', 'api', 'examples', '**']);
        const channelRoute = routes.find((route) => route.path === 'components');
        expect(channelRoute!.redirectTo).toEqual('components/button');
    });

    it('should render not found page inside root layout for 404 and unknown routes', () => {
        spectator = createService();
        spectator.service.resetRoutes();
        const config = spectator.inject(Router).config;
        const exampleIndex = config.findIndex((route) => route.path === '~examples/:name');
        const rootIndex = config.findIndex((route) => route.path === '');
        expect(exampleIndex).toBeGreaterThan(-1);
        expect(rootIndex).toBeGreaterThan(exampleIndex);

        const rootRoute = config[rootIndex];
        const enRoute = config.find((route) => route.path === 'en-us');
        expect(rootRoute.children?.find((route) => route.path === '404')?.component).toBe(NotFound);
        expect(rootRoute.children?.find((route) => route.path === '**')?.component).toBe(NotFound);
        expect(rootRoute.children?.find((route) => route.path === '**')?.redirectTo).toBeUndefined();
        expect(enRoute?.children?.find((route) => route.path === '404')?.component).toBe(NotFound);
        expect(enRoute?.children?.find((route) => route.path === '**')?.component).toBe(NotFound);
    });

    it('should use THEME_LAYOUT component when provided by a theme', () => {
        spectator = createService({
            providers: [{ provide: THEME_LAYOUT, useValue: CustomThemeLayout }],
        });
        spectator.service.resetRoutes();
        const enRoute = spectator.inject(Router).config.find((route) => route.path === 'en-us');
        const rootRoute = spectator.inject(Router).config.find((route) => route.path === '');
        expect(enRoute?.component).toBe(CustomThemeLayout);
        expect(rootRoute?.component).toBe(CustomThemeLayout);
        expect(rootRoute?.children?.find((route) => route.path === '')?.component).toBe(Home);
    });

    it('should resolve home route component from THEME_OUTLETS when provided', () => {
        spectator = createService({
            providers: [{ provide: THEME_OUTLETS, useValue: { home: CustomThemeHome } }],
        });
        spectator.service.resetRoutes();
        const rootRoute = spectator.inject(Router).config.find((route) => route.path === '');
        expect(rootRoute?.children?.find((route) => route.path === '')?.component).toBe(CustomThemeHome);
    });

    it('should not create local routes for external links or non-document navigation leaves', () => {
        mockGlobal.docItems = [
            {
                id: 'getting-started',
                path: 'guides/getting-started',
                channelPath: 'guides',
                title: 'Getting Started',
            },
            {
                id: 'external',
                path: 'https://github.com/docgeni/docgeni',
                title: 'GitHub',
                isExternal: true,
            },
            {
                id: 'nav-link',
                path: 'community',
                title: 'Community',
            } as NavigationItem,
        ];
        spectator = createService();
        spectator.service.resetRoutes();
        const routes = spectator.inject(Router).config.find((route) => route.path === '')!.children!;
        const paths = routes.map((route) => route.path);
        expect(paths).toContain('guides/getting-started');
        expect(paths).not.toContain('https://github.com/docgeni/docgeni');
        expect(paths).not.toContain('community');
    });

    it('should only register component child routes that have content', () => {
        mockGlobal.navs = [];
        mockGlobal.docItems = [
            {
                id: 'button',
                path: 'components/button',
                channelPath: 'components',
                title: 'Button',
                importSpecifier: 'alib/button',
                overview: true,
            },
            {
                id: 'card',
                path: 'components/card',
                channelPath: 'components',
                title: 'Card',
                importSpecifier: 'alib/card',
                api: true,
            },
            {
                id: 'list',
                path: 'components/list',
                channelPath: 'components',
                title: 'List',
                importSpecifier: 'alib/list',
                examples: ['basic'],
            },
            {
                id: 'empty',
                path: 'components/empty',
                channelPath: 'components',
                title: 'Empty',
                importSpecifier: 'alib/empty',
            },
        ];
        spectator = createService();
        spectator.service.resetRoutes();
        const routes = spectator.inject(Router).config.find((route) => route.path === '')!.children!;
        const getChildren = (path: string) => routes.find((route) => route.path === path)!.children!.map((route) => route.path);
        expect(getChildren('components/button')).toEqual(['', 'overview', '**']);
        expect(getChildren('components/card')).toEqual(['', 'api', '**']);
        expect(getChildren('components/list')).toEqual(['', 'examples', '**']);
        expect(getChildren('components/empty')).toEqual(['', 'empty', '**']);
    });

    it('should build an SSG route manifest without default locale duplicates or empty component routes', () => {
        mockGlobal.config.defaultLocale = 'en-us';
        mockGlobal.config.locales = [
            { key: 'zh-cn', name: 'ZH' },
            { key: 'en-us', name: 'EN' },
        ];
        mockGlobal.navs = [];
        mockGlobal.docItems = [
            {
                id: 'guides/intro',
                path: 'guides/intro',
                channelPath: 'guides',
                title: 'Intro',
            },
            {
                id: 'button',
                path: 'components/button',
                channelPath: 'components',
                title: 'Button',
                importSpecifier: 'alib/button',
                overview: true,
                api: true,
                examples: ['basic'],
            },
            {
                id: 'card',
                path: 'components/card',
                channelPath: 'components',
                title: 'Card',
                importSpecifier: 'alib/card',
                overview: true,
            },
        ];
        spectator = createService();
        spectator.service.resetRoutes();
        const config = spectator.inject(Router).config;
        expect(config.map((route) => route.path)).toEqual(['zh-cn', '~examples/:name', '']);
        const collectStaticRoutes = (routes: Routes, prefix: string): string[] => {
            const result: string[] = [];
            routes.forEach((route) => {
                if (!route.path || route.path.includes('*') || route.path === '404' || route.redirectTo) {
                    return;
                }
                const fullPath = prefix ? `${prefix}/${route.path}` : route.path;
                result.push(fullPath);
                if (route.children) {
                    route.children.forEach((child) => {
                        if (!child.path || child.path.includes('*')) {
                            return;
                        }
                        result.push(child.path ? `${fullPath}/${child.path}` : fullPath);
                    });
                }
            });
            return result;
        };
        const defaultRoutes = collectStaticRoutes(config.find((route) => route.path === '')!.children!, '');
        const enRoutes = collectStaticRoutes(config.find((route) => route.path === 'zh-cn')!.children!, 'zh-cn');
        expect(defaultRoutes).toEqual([
            'guides/intro',
            'components/button',
            'components/button/overview',
            'components/button/api',
            'components/button/examples',
            'components/card',
            'components/card/overview',
        ]);
        expect(enRoutes).toEqual(defaultRoutes.map((route) => `zh-cn/${route}`));
        expect(config.some((route) => route.path === 'en-us')).toBeFalsy();
    });

    function assertRoutes(routes: Routes, paths: string[]) {
        paths.forEach((path) => {
            const route = routes.find((route) => {
                return route.path === path;
            });
            expect(route, `${path} route is not found`).toBeTruthy();
        });
    }
});
