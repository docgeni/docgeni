import { Component, OnInit, HostListener, inject } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { DocgeniAppearance } from '../../interfaces';
import { NgClass } from '@angular/common';
import { Icon } from '../icon/icon.component';
import { TranslatePipe } from '../pipes/translate.pipe';

@Component({
    selector: 'dg-appearance-switcher',
    templateUrl: './appearance-switcher.component.html',
    imports: [NgClass, Icon, TranslatePipe],
    host: {
        class: 'dg-appearance-switcher',
    },
})
export class AppearanceSwitcher implements OnInit {
    global = inject(GlobalContext);

    navigationService = inject(NavigationService);

    cacheKey = 'docgeni-theme';

    isDropdownOpen = false;

    docgeniTheme = DocgeniAppearance;

    theme!: DocgeniAppearance;

    themesMap = {
        [DocgeniAppearance.light]: { key: DocgeniAppearance.light, name: 'APPEARANCE_LIGHT', icon: 'lightTheme' },
        [DocgeniAppearance.dark]: { key: DocgeniAppearance.dark, name: 'APPEARANCE_DARK', icon: 'darkTheme' },
        [DocgeniAppearance.system]: { key: DocgeniAppearance.system, name: 'APPEARANCE_SYSTEM', icon: 'systemTheme' },
    };

    themes = [this.themesMap[DocgeniAppearance.light], this.themesMap[DocgeniAppearance.dark], this.themesMap[DocgeniAppearance.system]];

    @HostListener('mouseenter')
    openDropdown() {
        this.isDropdownOpen = true;
    }

    @HostListener('mouseleave')
    closeDropdown() {
        this.isDropdownOpen = false;
    }

    ngOnInit(): void {
        this.theme = this.global.appearance();
    }

    setTheme(theme: DocgeniAppearance) {
        this.theme = theme;
        this.global.setAppearance(this.theme);
    }

    selectTheme(theme: DocgeniAppearance) {
        this.setTheme(theme);
        this.isDropdownOpen = false;
    }

    toggleTheme() {
        if (this.theme === DocgeniAppearance.dark) {
            this.setTheme(DocgeniAppearance.light);
        } else if (this.theme === DocgeniAppearance.light) {
            this.setTheme(DocgeniAppearance.dark);
        } else {
        }
    }
}
