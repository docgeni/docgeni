import { Injectable, computed, inject, signal } from '@angular/core';
import { isExternalUrl } from '../../utils/is-external-url';
import { Locale, NavigationItem } from '../../interfaces/public-api';
import { GlobalContext, NavigationService } from '../../services/public-api';

export interface ResolvedNavbarSocialLink {
    link: string;
    ariaLabel: string;
    iconName: string;
    customSvg?: string;
}

function normalizeLinkForComparison(url?: string): string {
    const trimmed = (url || '').trim().replace(/\/+$/, '');
    return trimmed.replace(/^(https?:\/\/[^/?#]+)/i, (origin) => origin.toLowerCase());
}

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

    readonly socialLinks = computed<ResolvedNavbarSocialLink[]>(() => {
        const links = this.global.resolveThemeConfig().socialLinks || [];
        const normalizedRepoUrl = normalizeLinkForComparison(this.global.config.repoUrl);
        return links
            .filter((item) => item && typeof item.link === 'string' && item.link.trim().length > 0 && item.icon)
            .filter((item) => {
                if (!normalizedRepoUrl || typeof item.icon !== 'string' || item.icon.trim().toLowerCase() !== 'github') {
                    return true;
                }
                return normalizeLinkForComparison(item.link) !== normalizedRepoUrl;
            })
            .map((item) => {
                const icon = item.icon;
                if (typeof icon === 'string') {
                    return {
                        link: item.link,
                        ariaLabel: item.ariaLabel || icon,
                        iconName: icon,
                    };
                }
                return {
                    link: item.link,
                    ariaLabel: item.ariaLabel || 'Social link',
                    iconName: '',
                    customSvg: icon.svg,
                };
            });
    });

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

    get theme(): string {
        return this.global.theme;
    }

    toggleNavbar(): void {
        this.showNav.update((open) => !open);
    }

    toggleSidebar(): void {
        this.navigationService.toggleSidebar();
    }

    isExternalNav(item: unknown): boolean {
        if (!item || typeof item !== 'object') {
            return false;
        }
        const nav = item as { isExternal?: boolean; path?: string };
        return !!nav.isExternal || isExternalUrl(nav.path);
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
