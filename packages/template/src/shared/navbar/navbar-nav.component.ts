import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NavigationItem } from '../../interfaces/public-api';
import { ThemeTemplateRegistry } from '../../theme/theme-template-def';
import { DropdownDirective } from '../dropdown/dropdown.directive';
import { DropdownMenu } from '../dropdown/dropdown-menu.component';
import { Icon } from '../icon/icon.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-navbar-nav',
    imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, Icon, DropdownDirective, DropdownMenu],
    host: {
        class: 'nav',
    },
    template: `
        <ng-container [ngTemplateOutlet]="templates?.resolve('navbar-nav-before') ?? null" />
        @for (channel of items(); track channel) {
            @if (navbar.isExternalNav(channel)) {
                <a [href]="channel.path" target="_blank" rel="noopener noreferrer">
                    {{ channel.title }} <dg-icon iconName="external"></dg-icon>
                </a>
            } @else if (!channel.path && channel.items?.length) {
                <div dgDropdown class="nav-dropdown" routerLinkActive="active">
                    <span class="nav-dropdown-trigger">
                        {{ channel.title }}
                        <dg-icon iconName="angleRight" class="nav-dropdown-icon"></dg-icon>
                    </span>
                    <dg-dropdown-menu>
                        @for (child of channel.items; track child) {
                            @if (!child.path && childItems(child).length) {
                                <div class="dg-dropdown-group">
                                    <div class="dg-dropdown-group-title">{{ child.title }}</div>
                                    @for (leaf of childItems(child); track leaf) {
                                        @if (navbar.isExternalNav(leaf)) {
                                            <a class="dg-dropdown-item" [href]="leaf.path" target="_blank" rel="noopener noreferrer">
                                                {{ leaf.title }} <dg-icon iconName="external"></dg-icon>
                                            </a>
                                        } @else {
                                            <a class="dg-dropdown-item" [routerLink]="[leaf.path]" routerLinkActive="active">{{
                                                leaf.title
                                            }}</a>
                                        }
                                    }
                                </div>
                            } @else if (navbar.isExternalNav(child)) {
                                <a class="dg-dropdown-item" [href]="child.path" target="_blank" rel="noopener noreferrer">
                                    {{ child.title }} <dg-icon iconName="external"></dg-icon>
                                </a>
                            } @else {
                                <a class="dg-dropdown-item" [routerLink]="[child.path]" routerLinkActive="active">{{ child.title }}</a>
                            }
                        }
                    </dg-dropdown-menu>
                </div>
            } @else {
                <a [routerLink]="channel.path" routerLinkActive="active">{{ channel.title }}</a>
            }
        }
        <ng-container [ngTemplateOutlet]="templates?.resolve('navbar-nav-after') ?? null" />
    `,
})
export class NavbarNav {
    readonly navbar = inject(NavbarService);
    protected readonly templates = inject(ThemeTemplateRegistry, { optional: true });
    readonly navs = input<NavigationItem[]>();
    readonly items = computed(() => this.navs() ?? this.navbar.navs());

    protected childItems(item: unknown): NavigationItem[] {
        return ((item as { items?: NavigationItem[] })?.items ?? []) as NavigationItem[];
    }
}
