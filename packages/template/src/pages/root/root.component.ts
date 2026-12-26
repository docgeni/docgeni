import { NavigationService } from './../../services/navigation.service';
import { Component, computed, effect, inject, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, merge, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { GlobalContext } from '../../services/public-api';
import { NavigationItem } from '../../interfaces';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { SidebarComponent } from '../../shared/sidebar/sidebar.component';

@Component({
    selector: 'dg-root-actual',
    templateUrl: './root.component.html',
    host: {
        class: 'dg-main dg-layout',
        '[class.dg-scroll-container]': 'global.isSiteLayout && !!navigationService.channel()',
        '[class.dg-sidebar-show]': 'navigationService.showSidebar()',
        '[class.dg-navbar-hidden]': '!showNavbar()',
    },
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [NavbarComponent, SidebarComponent, RouterOutlet],
})
export class ActualRootComponent {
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

    sidebarMenus = computed(() => {
        if (!this.global.channelNav) {
            return this.navigationService.navs();
        }
        const items = this.navigationService.channel()?.items;
        return items?.length ? (items as NavigationItem[]) : [];
    });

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
        return this.global.channelNav || this.global.actionNav;
    });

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

@Component({
    selector: 'dg-root',
    template: '<router-outlet></router-outlet>',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [RouterOutlet],
})
export class RootComponent {
    public global = inject(GlobalContext);
    public navigationService = inject(NavigationService);

    constructor() {}
}
