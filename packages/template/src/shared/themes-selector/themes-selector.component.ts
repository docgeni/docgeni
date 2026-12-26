import { Component, OnInit, HostListener, inject } from '@angular/core';
import { NavigationService, GlobalContext } from '../../services/public-api';
import { DocgeniAppearance } from '../../interfaces';
import { NgClass } from '@angular/common';
import { Icon } from '../icon/icon.component';

@Component({
    selector: 'dg-themes-selector',
    templateUrl: './themes-selector.component.html',
    imports: [NgClass, Icon],
    host: {
        class: 'dg-themes-selector',
    },
})
export class ThemesSelector implements OnInit {
    global = inject(GlobalContext);

    navigationService = inject(NavigationService);

    cacheKey = 'docgeni-theme';

    isDropdownOpen = false;

    docgeniTheme = DocgeniAppearance;

    theme!: DocgeniAppearance;

    themesMap = {
        [DocgeniAppearance.light]: { key: DocgeniAppearance.light, name: '亮色主题', icon: 'lightTheme' },
        [DocgeniAppearance.dark]: { key: DocgeniAppearance.dark, name: '暗黑主题', icon: 'darkTheme' },
        [DocgeniAppearance.system]: { key: DocgeniAppearance.system, name: '跟随系统', icon: 'systemTheme' },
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
