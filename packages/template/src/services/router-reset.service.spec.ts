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
        assertRoutes(spectator.inject(Router).config, ['zh-cn', 'en-us', '~examples/:name', '']);
        assertRoutes(spectator.inject(Router).config[0].children!, ['', 'guides', 'guides/getting-started', '404', '**']);
        expect(spectator.inject(Router).config[0].children!.find((route) => route.path === '')!.data).toEqual({ standalone: true });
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
            },
        ];
        spectator = createService();
        spectator.service.resetRoutes();
        const routes = spectator.inject(Router).config[0].children!;
        expect(routes.find((route) => route.path === 'components/:id')).toBeFalsy();
        const libRoute = routes.find((route) => route.path === 'components/button');
        expect(libRoute).toBeTruthy();
        expect(libRoute!.children!.map((route) => route.path)).toEqual(['', 'overview', 'api', 'examples', 'empty', '**']);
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
        const zhRoute = config.find((route) => route.path === 'zh-cn');
        expect(rootRoute.children?.find((route) => route.path === '404')?.component).toBe(NotFound);
        expect(rootRoute.children?.find((route) => route.path === '**')?.component).toBe(NotFound);
        expect(rootRoute.children?.find((route) => route.path === '**')?.redirectTo).toBeUndefined();
        expect(zhRoute?.children?.find((route) => route.path === '404')?.component).toBe(NotFound);
        expect(zhRoute?.children?.find((route) => route.path === '**')?.component).toBe(NotFound);
    });

    it('should use THEME_LAYOUT component when provided by a theme', () => {
        spectator = createService({
            providers: [{ provide: THEME_LAYOUT, useValue: CustomThemeLayout }],
        });
        spectator.service.resetRoutes();
        const zhRoute = spectator.inject(Router).config.find((route) => route.path === 'zh-cn');
        const rootRoute = spectator.inject(Router).config.find((route) => route.path === '');
        expect(zhRoute?.component).toBe(CustomThemeLayout);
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
        const routes = spectator.inject(Router).config[0].children!;
        const paths = routes.map((route) => route.path);
        expect(paths).toContain('guides/getting-started');
        expect(paths).not.toContain('https://github.com/docgeni/docgeni');
        expect(paths).not.toContain('community');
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
