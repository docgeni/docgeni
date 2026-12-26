import { Location, NgClass } from '@angular/common';
import { Component, OnInit, HostListener, inject } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { Icon } from '../icon/icon.component';

@Component({
    selector: 'dg-locales-selector',
    templateUrl: './locales-selector.component.html',
    host: {
        class: 'dg-locales-selector',
    },
    imports: [NgClass, Icon],
})
export class LocalesSelector implements OnInit {
    global = inject(GlobalContext);
    navigationService = inject(NavigationService);
    private location = inject(Location);

    locale!: string;

    isDropdownOpen = false;

    ngOnInit(): void {
        this.locale = this.global.locale;
    }

    @HostListener('mouseenter')
    openDropdown() {
        this.isDropdownOpen = true;
    }

    @HostListener('mouseleave')
    closeDropdown() {
        this.isDropdownOpen = false;
    }

    selectLocale(locale: string) {
        this.locale = locale;
        this.isDropdownOpen = false;
        this.localeModelChange();
    }

    localeModelChange() {
        const isDefaultLocale = this.locale === this.global.config.defaultLocale;
        const localKeyFromUrl = this.global.getLocalKeyFromUrl();
        if (isDefaultLocale) {
            this.global.setLocale(this.locale);
        }
        const currentPath = this.location.path();
        if (localKeyFromUrl) {
            this.location.go(currentPath.replace('/' + localKeyFromUrl, isDefaultLocale ? '' : `/${this.locale}`));
        } else {
            this.location.go(isDefaultLocale ? currentPath : `/${this.locale}${currentPath}`);
        }
        // 强制刷新
        location.href = location.href;
    }
}
