import { Component, OnInit, ElementRef, inject } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { Logo } from '../logo/logo.component';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon.component';
import { Search } from '../search/search.component';
import { LocalesSelector } from '../locales-selector/locales-selector.component';
import { ThemesSelector } from '../themes-selector/themes-selector.component';
import { NavbarNav } from './navbar-nav.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-navbar',
    templateUrl: './navbar.component.html',
    imports: [Logo, RouterLink, Icon, NavbarNav, Search, LocalesSelector, ThemesSelector],
    host: {
        class: 'dg-navbar',
        '[class.show]': 'showNav()',
    },
})
export class Navbar implements OnInit {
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
