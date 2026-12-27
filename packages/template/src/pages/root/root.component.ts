import { NavigationService } from './../../services/navigation.service';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, effect, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, merge, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { GlobalContext } from '../../services/public-api';
import { ThemeOutlet } from '../../theme/theme-outlet.component';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';

@Component({
    selector: 'dg-layout',
    templateUrl: './root.component.html',
    host: {
        class: 'dg-main dg-layout',
        '[class.dg-scroll-container]': 'global.isSiteLayout && !!navigationService.channel()',
        '[class.dg-sidebar-show]': 'navigationService.showSidebar()',
        '[class.dg-navbar-hidden]': '!showNavbar()',
    },
    providers: [ThemeTemplateRegistry],
    imports: [NgTemplateOutlet, ThemeOutlet, RouterOutlet],
})
export class Layout {
    public global = inject(GlobalContext);
    public navigationService = inject(NavigationService);
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    readonly sidebarMenus = this.navigationService.sidebarMenus;

    showSidebar = computed(() => {
        if (this.navigationService.standalonePage()) {
            return false;
        }
        return this.global.isSidebarLayout || this.sidebarMenus().length > 0;
    });

    showNavbar = computed(() => {
        if (this.navigationService.standalonePage()) {
            return true;
        }
        return this.global.isSiteLayout || this.global.channelNav || this.global.actionNav;
    });

    constructor() {
        this.templates.bind(this.templateDefs);
    }
}

@Component({
    selector: 'dg-root',
    template: '<router-outlet></router-outlet>',
    standalone: true,
    imports: [RouterOutlet],
})
export class Root {
    public global = inject(GlobalContext);
    public navigationService = inject(NavigationService);
    private router = inject(Router);

    private url = toSignal(
        merge(
            of(this.router.url),
            this.router.events.pipe(
                filter((event): event is NavigationEnd => event instanceof NavigationEnd),
                map(() => this.router.url),
            ),
        ),
    );

    constructor() {
        effect(() => {
            const path = this.url() ?? this.router.url;
            this.navigationService.syncStandalonePage(path);
            if (!this.global.channelNav) {
                return;
            }
            this.navigationService.selectChannelByPath(path);
        });
    }
}

/** @deprecated Use `Root` instead. */
export { Root as RootComponent };
