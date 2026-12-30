import { GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser, Location } from '@angular/common';
import {
    CanMatchFn,
    NavigationCancel,
    NavigationCancellationCode,
    NavigationError,
    NavigationStart,
    RedirectCommand,
    Route,
    Router,
    Routes,
} from '@angular/router';
import { NavbarService } from '../shared/navbar/navbar.service';
import { SearchService } from './search.service';
import { ComponentDocItem, NavigationItem } from '../interfaces';
import { isDocNavigationItem } from '../utils/doc-navigation';
import { DocViewer, DocViewerHome } from '../pages/doc-viewer/doc-viewer.component';
import { ComponentOverview } from '../pages/component-page/overview/component-overview.component';
import { ComponentApi, ComponentEmpty, ComponentExamples } from '../pages/component-page';
import { Home } from '../pages/home/home.component';
import { ExampleIsolatedViewer } from '../pages/example/example.component';
import { NotFound } from '../pages/not-found/not-found.component';
import { Layout } from '../pages/root/root.component';
import { THEME_LAYOUT, THEME_OUTLETS } from '../theme/theme';

/**
 * Build component child routes from the actual component content.
 * Only register overview / api / examples routes that exist so SSG only prerenders real pages.
 */
function getComponentChildrenRoutes(docItem: ComponentDocItem): Routes {
    const routes: Routes = [
        {
            path: '',
            component: DocViewerHome,
        },
    ];
    if (docItem.overview) {
        routes.push({
            path: 'overview',
            component: ComponentOverview,
        });
    }
    if (docItem.api) {
        routes.push({
            path: 'api',
            component: ComponentApi,
        });
    }
    if (Array.isArray(docItem.examples) && docItem.examples.length > 0) {
        routes.push({
            path: 'examples',
            component: ComponentExamples,
        });
    }
    if (!docItem.overview && !docItem.api && !(Array.isArray(docItem.examples) && docItem.examples.length > 0)) {
        routes.push({
            path: 'empty',
            component: ComponentEmpty,
        });
    }
    routes.push({
        path: '**',
        component: ComponentExamples,
    });
    return routes;
}

@Injectable({
    providedIn: 'root',
})
export class RouterResetService {
    private router = inject(Router);
    private global = inject(GlobalContext);
    private navigationService = inject(NavigationService);
    private themeLayout = inject(THEME_LAYOUT, { optional: true });
    private themeOutlets = inject(THEME_OUTLETS, { optional: true });

    private searchService = inject(SearchService);
    private navbarService = inject(NavbarService);
    private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private baseRoutes?: Routes;
    private location = inject(Location);
    private localeSwitchId = 0;
    private restoredLocale?: string;

    private readonly syncLocale: CanMatchFn = async () => {
        const navigation = this.router.currentNavigation();
        if (!navigation) {
            return true;
        }
        const urlTree = navigation.extractedUrl;
        const firstSegment = urlTree.root.children['primary']?.segments[0]?.path;
        const prefixLocale = this.findLocale(firstSegment);
        const targetLocale = prefixLocale || (navigation.trigger === 'popstate' ? this.restoredLocale : undefined);
        if (!targetLocale || targetLocale === this.global.locale) {
            return true;
        }
        const url = this.router.serializeUrl(urlTree);
        const switchId = ++this.localeSwitchId;
        try {
            const data = await this.global.loadLocaleNavigation(targetLocale);
            if (switchId !== this.localeSwitchId || this.router.currentNavigation()?.id !== navigation.id) {
                navigation.abort();
                return false;
            }
            this.applyLocale(targetLocale, data, url);
        } catch (error) {
            console.error(error);
            // Cancel the navigation so it does not fall through to another route
            navigation.abort();
            return false;
        }
        return new RedirectCommand(this.router.parseUrl(url), {
            state: navigation.extras.state,
            onSameUrlNavigation: 'reload',
        });
    };

    /** Switch locales through the Angular router instead of reloading the page */
    enableLocaleNavigation() {
        const locales = this.global.config.locales || [];
        if (!this.isBrowser || locales.length < 2) {
            return;
        }
        this.global.localeNavigator = (locale, path) => this.navigateToLocale(locale, path);
        this.router.events.subscribe((event) => {
            if (event instanceof NavigationStart) {
                this.restoredLocale = this.findLocale(event.restoredState?.['docgeniLocale']);
                // The router writes this state into the history entry, so it survives page reloads
                const navigation = this.router.currentNavigation();
                if (navigation) {
                    navigation.extras.state = { ...navigation.extras.state, docgeniLocale: this.global.locale };
                }
            } else if (
                event instanceof NavigationError ||
                (event instanceof NavigationCancel &&
                    event.code !== NavigationCancellationCode.Redirect &&
                    event.code !== NavigationCancellationCode.SupersededByNewNavigation)
            ) {
                this.restoreHistoryLocale();
            }
        });
        this.resetRoutes();
    }

    private findLocale(key: unknown): string | undefined {
        return (this.global.config.locales || []).find((locale) => locale.key === key)?.key;
    }

    /** The router drops custom history state when a navigation is canceled */
    private restoreHistoryLocale() {
        const state = this.location.getState() as Record<string, unknown> | null;
        if (!state?.['navigationId'] || state['docgeniLocale'] === this.global.locale) {
            return;
        }
        const path = this.location.path(true);
        this.location.replaceState(path.startsWith('/') ? path : `/${path}`, '', { ...state, docgeniLocale: this.global.locale });
    }

    async navigateToLocale(locale: string, path: string) {
        const switchId = ++this.localeSwitchId;
        try {
            if (locale !== this.global.locale) {
                const data = await this.global.loadLocaleNavigation(locale);
                if (switchId !== this.localeSwitchId) {
                    return false;
                }
                this.applyLocale(locale, data, path);
            }
            return await this.router.navigateByUrl(path, { onSameUrlNavigation: 'reload' });
        } catch (error) {
            console.error(error);
            return false;
        }
    }

    private applyLocale(locale: string, data: Awaited<ReturnType<GlobalContext['loadLocaleNavigation']>>, url: string) {
        this.global.applyLocaleNavigation(locale, data);
        this.searchService.reset();
        this.navigationService.docItem.set(null);
        this.navigationService.docPages.set(null);
        this.navigationService.resetShowSidebar();
        this.navbarService.showNav.set(false);
        this.navigationService.syncStandalonePage(url);
        if (this.global.channelNav) {
            this.navigationService.selectChannelByPath(url);
        } else {
            this.navigationService.clearChannel();
        }
        this.resetRoutes();
    }

    resetRoutes() {
        this.baseRoutes = this.baseRoutes || this.router.config;
        const config = this.baseRoutes;
        const canMatch = this.global.localeNavigator ? [this.syncLocale] : undefined;
        const rootLayout = this.themeLayout ?? Layout;
        const homeComponent = this.themeOutlets?.home ?? Home;
        const routes: Routes = [
            {
                path: '',
                component: homeComponent,
                data: {
                    standalone: true,
                },
            },
        ];
        const defaultLocale = this.global.config.defaultLocale;
        const rootRoutes: Routes = [
            ...(this.global.config.locales || [])
                .filter((locale) => locale.key !== defaultLocale)
                .map((locale) => {
                    return {
                        path: locale.key,
                        component: rootLayout,
                        children: routes,
                        canMatch,
                    };
                }),
            {
                path: '~examples/:name',
                component: ExampleIsolatedViewer,
            },
            {
                path: '',
                component: rootLayout,
                children: routes,
                canMatch,
            },
        ];

        let shouldRemoveHome = false;
        const docItems = (this.global.docItems || []).filter((docItem) => isDocNavigationItem(docItem));
        if (this.global.channelNav ?? this.global.config.mode === 'full') {
            this.navigationService
                .channels()
                .filter((channel) => !this.navbarService.isExternalNav(channel) && channel.path)
                .forEach((channel) => {
                    const firstDocItem = channel.items?.length
                        ? this.navigationService.searchFirstDocItem(channel.items as NavigationItem[])
                        : null;
                    const hasChannelIndexDoc = docItems.some(
                        (docItem) => docItem.channelPath === channel.path && docItem.path === channel.path,
                    );
                    if (firstDocItem?.path && !hasChannelIndexDoc && firstDocItem.path !== channel.path) {
                        routes.push({
                            path: channel.path!,
                            redirectTo: firstDocItem.path,
                            pathMatch: 'full',
                        });
                    }
                });
            docItems.forEach((docItem) => {
                const route: Route = docItem.importSpecifier
                    ? {
                          path: docItem.path,
                          component: DocViewer,
                          children: getComponentChildrenRoutes(docItem),
                      }
                    : {
                          path: docItem.path,
                          component: DocViewer,
                      };

                if (docItem.channelPath) {
                    routes.push(route);
                } else if (!docItem.importSpecifier) {
                    // 独立的页面，不属于任何频道
                    route.data = {
                        single: true,
                        standalone: true,
                    };
                    routes.push(route);
                }
                if (route.path === '') {
                    shouldRemoveHome = true;
                }
            });
            if (shouldRemoveHome) {
                routes.splice(0, 1);
            }
        } else {
            docItems.forEach((docItem) => {
                const route = docItem.importSpecifier
                    ? {
                          path: docItem.path,
                          component: DocViewer,
                          children: getComponentChildrenRoutes(docItem),
                      }
                    : {
                          path: docItem.path,
                          component: DocViewer,
                      };
                // remove home when route path is ''
                if (route.path === '') {
                    shouldRemoveHome = true;
                }
                routes.push(route);
            });
            if (shouldRemoveHome) {
                routes.splice(0, 1);
            }
        }

        routes.push(
            {
                path: '404',
                component: NotFound,
            },
            {
                path: '**',
                component: NotFound,
            },
        );

        this.router.resetConfig([...config, ...rootRoutes]);
    }
}
