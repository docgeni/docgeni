import { Injectable, computed, inject, signal } from '@angular/core';
import { Locale, NavigationItem } from '../../interfaces/public-api';
import { GlobalContext, NavigationService } from '../../services/public-api';

@Injectable({
    providedIn: 'root',
})
export class NavbarService {
    private readonly global = inject(GlobalContext);
    private readonly navigationService = inject(NavigationService);

    readonly showNav = signal(false);

    readonly navs = this.navigationService.navs;

    readonly showSidebarToggler = computed(() => this.global.isSidebarLayout && !this.navigationService.standalonePage());

    readonly showBrand = computed(() => this.global.isSiteLayout || this.navigationService.standalonePage());

    readonly showChannel = computed(() => this.navigationService.standalonePage() || this.global.channelNav);

    readonly showActions = computed(() => {
        if (this.navigationService.standalonePage() || this.global.actionNav) {
            return true;
        }
        return !this.sidebarShown();
    });

    get title(): string {
        return this.global.config.title || '';
    }

    get repoUrl(): string | undefined {
        return this.global.config.repoUrl;
    }

    get locales(): Locale[] {
        return this.global.config.locales || [];
    }

    get showLocales(): boolean {
        return this.locales.length > 1;
    }

    get searchEnabled(): boolean {
        return !this.global.searchDisabled;
    }

    get appearanceEnabled(): boolean {
        return this.global.appearanceEnabled;
    }

    get themeName(): string {
        return this.global.themeName;
    }

    toggleNavbar(): void {
        this.showNav.update((open) => !open);
    }

    toggleSidebar(): void {
        this.navigationService.toggleSidebar();
    }

    isExternalNav(item: unknown): boolean {
        return !!(item && typeof item === 'object' && 'isExternal' in item && (item as { isExternal?: boolean }).isExternal);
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
