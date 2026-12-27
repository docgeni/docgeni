import { GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { Injectable, inject } from '@angular/core';
import { Route, Router, Routes } from '@angular/router';
import { NavigationItem } from '../interfaces';
import { DocViewer, DocViewerHome } from '../pages/doc-viewer/doc-viewer.component';
import { ComponentOverview } from '../pages/component-viewer/overview/component-overview.component';
import { ComponentApi, ComponentEmpty, ComponentExamples } from '../pages/component-viewer';
import { Home } from '../pages/home/home.component';
import { ExampleIsolatedViewer } from '../pages/example/example.component';
import { NotFound } from '../pages/not-found/not-found.component';
import { Layout } from '../pages/root/root.component';
import { THEME_LAYOUT, THEME_OUTLETS } from '../theme/theme';

const componentChildrenRoutes: Routes = [
    {
        path: '',
        component: DocViewerHome,
    },
    {
        path: 'overview',
        component: ComponentOverview,
    },
    {
        path: 'api',
        component: ComponentApi,
    },
    {
        path: 'examples',
        component: ComponentExamples,
    },
    {
        path: 'empty',
        component: ComponentEmpty,
    },
    {
        path: '**',
        component: ComponentExamples,
    },
];

@Injectable({
    providedIn: 'root',
})
export class RouterResetService {
    private router = inject(Router);
    private global = inject(GlobalContext);
    private navigationService = inject(NavigationService);
    private themeLayout = inject(THEME_LAYOUT, { optional: true });
    private themeOutlets = inject(THEME_OUTLETS, { optional: true });

    resetRoutes() {
        const config = this.router.config;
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
        const rootRoutes: Routes = [
            ...this.global.config.locales!.map((locale) => {
                return {
                    path: locale.key,
                    component: rootLayout,
                    children: routes,
                };
            }),
            {
                path: '',
                component: rootLayout,
                children: routes,
            },
            {
                path: '~examples/:name',
                component: ExampleIsolatedViewer,
            },
        ];

        let shouldRemoveHome = false;
        if (this.global.channelNav ?? this.global.config.mode === 'full') {
            this.navigationService
                .channels()
                .filter((channel) => !channel.isExternal && channel.path)
                .forEach((channel) => {
                    const firstDocItem = channel.items?.length
                        ? this.navigationService.searchFirstDocItem(channel.items as NavigationItem[])
                        : null;
                    const hasChannelIndexDoc = this.global.docItems.some(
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
            this.global.docItems.forEach((docItem) => {
                const route: Route = docItem.importSpecifier
                    ? {
                          path: docItem.path,
                          component: DocViewer,
                          children: componentChildrenRoutes,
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
            this.global.docItems.forEach((docItem) => {
                const route = docItem.importSpecifier
                    ? {
                          path: docItem.path,
                          component: DocViewer,
                          children: componentChildrenRoutes,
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

        this.router.resetConfig([
            ...config,
            ...rootRoutes,
            {
                path: '404',
                component: NotFound,
            },
            {
                path: '**',
                component: NotFound,
            },
        ]);
    }
}
