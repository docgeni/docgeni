import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, ElementRef, contentChildren, inject } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';
import { Logo } from '../logo/logo.component';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon.component';
import { Search } from '../search/search.component';
import { LocalesSelector } from '../locales-selector/locales-selector.component';
import { AppearanceSwitcher } from '../appearance-switcher/appearance-switcher.component';
import { NavbarNav } from './navbar-nav.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-navbar',
    templateUrl: './navbar.component.html',
    providers: [ThemeTemplateRegistry],
    imports: [NgTemplateOutlet, Logo, RouterLink, Icon, NavbarNav, Search, LocalesSelector, AppearanceSwitcher],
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
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    readonly showNav = this.navbar.showNav;

    readonly showChannel = this.navbar.showChannel;

    readonly showActions = this.navbar.showActions;

    constructor() {
        this.templates.bind(this.templateDefs);
    }

    ngOnInit(): void {
        if (this.navbar.theme) {
            this.elementRef.nativeElement.classList.add(this.navbar.theme);
        }
    }

    toggleNavbar() {
        this.navbar.toggleNavbar();
    }

    toggleSidebar() {
        this.navbar.toggleSidebar();
    }
}
