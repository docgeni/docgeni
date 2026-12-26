import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NavigationItem } from '../../interfaces/public-api';
import { DropdownDirective } from '../dropdown/dropdown.directive';
import { DropdownMenuComponent } from '../dropdown/dropdown-menu.component';
import { IconComponent } from '../icon/icon.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-navbar-nav',
    imports: [RouterLink, RouterLinkActive, IconComponent, DropdownDirective, DropdownMenuComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: {
        class: 'nav',
    },
    template: `
        @for (channel of items(); track channel) {
            @if (channel.isExternal) {
                <a href="{{ channel.path }}" target="_blank">{{ channel.title }} <dg-icon iconName="external"></dg-icon></a>
            } @else if (!channel.path && channel.items?.length) {
                <div dgDropdown class="nav-dropdown" routerLinkActive="active">
                    <span class="nav-dropdown-trigger">
                        {{ channel.title }}
                        <dg-icon iconName="angleRight" class="nav-dropdown-icon"></dg-icon>
                    </span>
                    <dg-dropdown-menu>
                        @for (child of channel.items; track child) {
                            @if (navbar.isExternalNav(child)) {
                                <a class="dg-dropdown-item" href="{{ child.path }}" target="_blank">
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
    `,
})
export class NavbarNavComponent {
    readonly navbar = inject(NavbarService);
    readonly navs = input<NavigationItem[]>();
    readonly items = computed(() => this.navs() ?? this.navbar.navs());
}
