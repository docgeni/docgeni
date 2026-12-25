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
        '[class.dg-scroll-container]': 'global.isSidebarLayout || !!navigationService.channel()',
        '[class.dg-sidebar-show]': 'navigationService.showSidebar()',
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
        return items?.length ? (items as NavigationItem[]) : null;
    });

    constructor() {
        effect(() => {
            if (!this.global.channelNav) {
                return;
            }
            this.navigationService.selectChannelByPath(this.url() ?? this.router.url);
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
