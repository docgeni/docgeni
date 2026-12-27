import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    EnvironmentProviders,
    HostListener,
    Injector,
    OnInit,
    PLATFORM_ID,
    afterNextRender,
    computed,
    inject,
    provideAppInitializer,
    signal,
} from '@angular/core';
import { DocgeniThemeConfig, injectViewContext } from '@docgeni/template';

export type DocgeniSiteThemeName = 'default' | 'angular' | 'vue' | 'react';

interface SiteThemeOption {
    key: DocgeniSiteThemeName;
    label: string;
    swatch: string;
    themeConfig: DocgeniThemeConfig;
}

const SITE_THEME_STORAGE_KEY = 'docgeni-site-theme';
const SITE_THEME_HYDRATING_CLASS = 'dg-theme-hydrating';
const SITE_THEME_OPTIONS: SiteThemeOption[] = [
    {
        key: 'default',
        label: 'Default',
        swatch: '#6698ff',
        themeConfig: { layout: 'site', nav: { channel: true, action: true } },
    },
    {
        key: 'angular',
        label: 'Angular',
        swatch: '#dd0031',
        themeConfig: { layout: 'site', nav: { channel: true, action: true } },
    },
    {
        key: 'vue',
        label: 'Vue',
        swatch: '#42b883',
        themeConfig: { layout: 'sidebar', nav: { channel: true, action: true } },
    },
    {
        key: 'react',
        label: 'React',
        swatch: '#087ea4',
        themeConfig: { layout: 'site', nav: { channel: true, action: true } },
    },
];

function isSiteThemeName(value: string | null | undefined): value is DocgeniSiteThemeName {
    return value === 'default' || value === 'angular' || value === 'vue' || value === 'react';
}

function getCachedSiteTheme(): DocgeniSiteThemeName | null {
    try {
        const cached = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
        return isSiteThemeName(cached) ? cached : null;
    } catch {
        return null;
    }
}

export function provideSiteThemeRestore(): EnvironmentProviders {
    return provideAppInitializer(() => {
        const platformId = inject(PLATFORM_ID);
        if (!isPlatformBrowser(platformId)) {
            return;
        }
        const view = injectViewContext();
        const doc = inject(DOCUMENT);
        const injector = inject(Injector);
        const cached = getCachedSiteTheme();
        if (cached) {
            const option = SITE_THEME_OPTIONS.find((item) => item.key === cached);
            view.setTheme(cached);
            if (option) {
                view.setThemeConfig(option.themeConfig);
            }
        }
        afterNextRender(
            () => {
                doc.documentElement.classList.remove(SITE_THEME_HYDRATING_CLASS);
            },
            { injector },
        );
    });
}

@Component({
    selector: 'docgeni-site-theme-switcher',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'dg-site-theme-switcher',
    },
    template: `
        <button
            type="button"
            class="action-icon"
            [class.active]="isOpen()"
            [attr.aria-expanded]="isOpen()"
            aria-haspopup="menu"
            title="Switch theme"
            (click)="toggleDropdown($event)"
        >
            <svg
                class="site-theme-icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 21 7.5C21 5 17 3 12 3Z"></path>
                <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"></circle>
                <circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none"></circle>
                <circle cx="15" cy="7.5" r="1" fill="currentColor" stroke="none"></circle>
            </svg>
        </button>

        @if (isOpen()) {
            <div class="site-theme-dropdown" role="menu">
                <div class="site-theme-menu">
                    @for (option of options; track option.key) {
                        <button
                            type="button"
                            class="site-theme-option"
                            role="menuitemradio"
                            [attr.aria-checked]="activeTheme() === option.key"
                            [class.active]="activeTheme() === option.key"
                            (click)="selectTheme(option.key, $event)"
                        >
                            <span class="site-theme-swatch" [style.background-color]="option.swatch"></span>
                            <span class="site-theme-label">{{ option.label }}</span>
                            @if (activeTheme() === option.key) {
                                <svg
                                    class="site-theme-check"
                                    viewBox="0 0 16 16"
                                    width="14"
                                    height="14"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <path d="M6.012 11.201L1.313 6.832l-.817.879 5.54 5.15 9.304-9.163-.842-.855z"></path>
                                </svg>
                            }
                        </button>
                    }
                </div>
            </div>
        }
    `,
})
export class SiteThemeSwitcher implements OnInit {
    private readonly view = injectViewContext();
    private readonly platformId = inject(PLATFORM_ID);
    private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

    readonly options = SITE_THEME_OPTIONS;
    readonly isOpen = signal(false);
    readonly activeTheme = computed<DocgeniSiteThemeName>(() => {
        const current = this.view.theme();
        return isSiteThemeName(current) ? current : 'default';
    });

    private readonly isBrowser = isPlatformBrowser(this.platformId);

    ngOnInit(): void {
        if (this.isBrowser) {
            const cached = getCachedSiteTheme();
            if (cached && cached !== this.view.theme()) {
                this.applyTheme(cached);
            }
        }
    }

    toggleDropdown(event: MouseEvent): void {
        event.stopPropagation();
        this.isOpen.update((open) => !open);
    }

    selectTheme(theme: DocgeniSiteThemeName, event: MouseEvent): void {
        event.stopPropagation();
        this.applyTheme(theme);
        if (this.isBrowser) {
            try {
                window.localStorage.setItem(SITE_THEME_STORAGE_KEY, theme);
            } catch {
                // ignore storage write errors
            }
        }
        this.isOpen.set(false);
    }

    private applyTheme(theme: DocgeniSiteThemeName): void {
        const option = this.options.find((item) => item.key === theme);
        this.view.setTheme(theme);
        if (option) {
            this.view.setThemeConfig(option.themeConfig);
        }
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent): void {
        if (!this.isOpen()) {
            return;
        }
        const target = event.target;
        if (target instanceof Node && !this.elementRef.nativeElement.contains(target)) {
            this.isOpen.set(false);
        }
    }

    @HostListener('document:keydown.escape')
    onEscape(): void {
        if (this.isOpen()) {
            this.isOpen.set(false);
        }
    }
}
