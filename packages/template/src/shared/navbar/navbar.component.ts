import { Component, OnInit, ElementRef, inject, ChangeDetectionStrategy } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { LogoComponent } from '../logo/logo.component';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../icon/icon.component';
import { SearchComponent } from '../search/search.component';
import { LocalesSelectorComponent } from '../locales-selector/locales-selector.component';
import { ThemesSelectorComponent } from '../themes-selector/themes-selector.component';
import { NavbarNavComponent } from './navbar-nav.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-navbar',
    templateUrl: './navbar.component.html',
    imports: [
        LogoComponent,
        RouterLink,
        IconComponent,
        NavbarNavComponent,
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
    navbar = inject(NavbarService);
    global = inject(GlobalContext);
    navigationService = inject(NavigationService);
    private elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

    readonly showNav = this.navbar.showNav;

    readonly showChannel = this.navbar.showChannel;

    readonly showActions = this.navbar.showActions;

    ngOnInit(): void {
        if (this.navbar.themeName) {
            this.elementRef.nativeElement.classList.add(this.navbar.themeName);
        }
    }

    toggleNavbar() {
        this.navbar.toggleNavbar();
    }

    toggleSidebar() {
        this.navbar.toggleSidebar();
    }
}
