import { NgClass } from '@angular/common';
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
        this.isDropdownOpen = false;
        if (locale === this.global.locale) {
            return;
        }
        this.locale = locale;
        this.localeModelChange();
    }

    localeModelChange() {
        this.global.switchLocale(this.locale);
    }
}
