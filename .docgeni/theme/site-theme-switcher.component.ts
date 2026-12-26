import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { GlobalContext } from '@docgeni/template';

export type DocgeniSiteThemeName = 'default' | 'angular';

interface SiteThemeOption {
    key: DocgeniSiteThemeName;
    label: string;
    swatch: string;
}

const SITE_THEME_STORAGE_KEY = 'docgeni-site-theme';
const SITE_THEME_OPTIONS: SiteThemeOption[] = [
    { key: 'default', label: 'Default', swatch: '#6698ff' },
    { key: 'angular', label: 'Angular', swatch: '#dd0031' },
];

function isSiteThemeName(value: string | null | undefined): value is DocgeniSiteThemeName {
    return value === 'default' || value === 'angular';
}

@Component({
    selector: 'docgeni-site-theme-switcher',
    standalone: true,
    imports: [CommonModule],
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
    styles: [
        `
            :host {
                position: relative;
                display: inline-flex;
                align-items: center;
            }

            .site-theme-icon {
                display: block;
            }

            .site-theme-dropdown {
                position: absolute;
                top: 100%;
                right: 0;
                min-width: 148px;
                padding-top: 8px;
                z-index: 200;
            }

            .site-theme-menu {
                display: flex;
                flex-direction: column;
                padding: 6px;
                border-radius: 8px;
                background-color: var(--page-background, var(--dg-bg-color, #ffffff));
                border: 1px solid var(--senary-contrast, var(--dg-gray-200, #e5e7eb));
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
                box-sizing: border-box;
            }

            .site-theme-option {
                display: flex;
                align-items: center;
                gap: 8px;
                width: 100%;
                padding: 8px 10px;
                border: none;
                border-radius: 6px;
                background: transparent;
                color: var(--primary-contrast, var(--dg-text-color, #333333));
                font-size: 14px;
                line-height: 1.4;
                text-align: left;
                cursor: pointer;
                white-space: nowrap;
                transition:
                    background-color 0.15s ease,
                    color 0.15s ease;
            }

            .site-theme-option:hover {
                background-color: var(--septenary-contrast, var(--dg-gray-80, rgba(0, 0, 0, 0.05)));
            }

            .site-theme-option.active {
                color: var(--bright-blue, #6698ff);
                background-color: rgba(102, 152, 255, 0.12);
                font-weight: 500;
            }

            .site-theme-swatch {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                flex: 0 0 auto;
            }

            .site-theme-label {
                flex: 1 1 auto;
            }

            .site-theme-check {
                flex: 0 0 auto;
            }
        `,
    ],
})
export class SiteThemeSwitcherComponent implements OnInit {
    private readonly global = inject(GlobalContext);
    private readonly document = inject(DOCUMENT);
    private readonly platformId = inject(PLATFORM_ID);
    private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

    readonly options = SITE_THEME_OPTIONS;
    readonly isOpen = signal(false);
    readonly activeTheme = signal<DocgeniSiteThemeName>('default');

    private readonly isBrowser = isPlatformBrowser(this.platformId);

    ngOnInit(): void {
        const initialTheme = this.resolveInitialTheme();
        this.applyTheme(initialTheme, false);
    }

    toggleDropdown(event: MouseEvent): void {
        event.stopPropagation();
        this.isOpen.update((open) => !open);
    }

    selectTheme(theme: DocgeniSiteThemeName, event: MouseEvent): void {
        event.stopPropagation();
        this.applyTheme(theme, true);
        this.isOpen.set(false);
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

    private resolveInitialTheme(): DocgeniSiteThemeName {
        if (this.isBrowser) {
            const cached = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
            if (isSiteThemeName(cached)) {
                return cached;
            }
        }
        const configured = this.global.themeName;
        return isSiteThemeName(configured) ? configured : 'default';
    }

    private applyTheme(theme: DocgeniSiteThemeName, persist: boolean): void {
        this.activeTheme.set(theme);
        this.global.config.theme = theme;

        const body = this.document.body;
        if (body) {
            for (const cls of Array.from(body.classList)) {
                if (cls.startsWith('dg-theme-')) {
                    body.classList.remove(cls);
                }
            }
            body.classList.add(`dg-theme-${theme}`);
        }

        if (persist && this.isBrowser) {
            window.localStorage.setItem(SITE_THEME_STORAGE_KEY, theme);
        }
    }
}
