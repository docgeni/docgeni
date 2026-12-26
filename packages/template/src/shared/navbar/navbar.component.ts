import { Component, OnInit, ElementRef, computed, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { LogoComponent } from '../logo/logo.component';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IconComponent } from '../icon/icon.component';
import { DropdownDirective } from '../dropdown/dropdown.directive';
import { DropdownMenuComponent } from '../dropdown/dropdown-menu.component';
import { SearchComponent } from '../search/search.component';
import { LocalesSelectorComponent } from '../locales-selector/locales-selector.component';
import { ThemesSelectorComponent } from '../themes-selector/themes-selector.component';

@Component({
    selector: 'dg-navbar',
    templateUrl: './navbar.component.html',
    imports: [
        LogoComponent,
        RouterLink,
        IconComponent,
        DropdownDirective,
        RouterLinkActive,
        DropdownMenuComponent,
        SearchComponent,
        LocalesSelectorComponent,
        ThemesSelectorComponent,
    ],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: {
        class: 'dg-navbar',
        '[class.show]': 'showNav()',
    },
})
export class NavbarComponent implements OnInit {
    global = inject(GlobalContext);
    navigationService = inject(NavigationService);
    private elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

    readonly showNav = signal(false);

    readonly showChannel = computed(() => this.navigationService.standalonePage() || this.global.channelNav);

    readonly showActions = computed(() => {
        if (this.navigationService.standalonePage() || this.global.actionNav) {
            return true;
        }
        return !this.sidebarShown();
    });

    ngOnInit(): void {
        this.elementRef.nativeElement.classList.add(this.global.config.theme!);
    }

    toggleNavbar() {
        this.showNav.update((open) => !open);
    }

    toggleSidebar() {
        this.navigationService.toggleSidebar();
    }

    private sidebarShown(): boolean {
        if (this.navigationService.standalonePage()) {
            return false;
        }
        if (this.global.isSidebarLayout) {
            return true;
        }
        if (!this.global.channelNav) {
            return this.navigationService.navs().length > 0;
        }
        return (this.navigationService.channel()?.items?.length ?? 0) > 0;
    }
}
