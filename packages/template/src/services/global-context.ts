import { Injectable, InjectionToken, Signal, computed, WritableSignal, signal, DOCUMENT, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
    DocgeniSiteConfig,
    NavigationItem,
    DocgeniMode,
    HomeDocMeta,
    CategoryItem,
    DocgeniTheme,
    SearchIndex,
    DocgeniLayout,
    ResolvedDocgeniThemeConfig,
} from '../interfaces/public-api';
import { HttpClient } from '@angular/common/http';
import { languageCompare } from '../utils/language-compare';
import { Location } from '@angular/common';
import { DOCGENI_THEME } from '../theme/theme';

export const CONFIG_TOKEN = new InjectionToken('DOC_SITE_CONFIG');

export const DEFAULT_CONFIG: DocgeniSiteConfig = {
    title: 'Docgeni',
    description: '',
};

const DOCGENI_LOCALE_KEY = 'docgeni-locale';
const DOCGENI_MODE_KEY = 'docgeni-mode';
const DOCGENI_THEME_KEY = 'docgeni-theme';

@Injectable({
    providedIn: 'root',
})
export class GlobalContext {
    config = inject<DocgeniSiteConfig>(CONFIG_TOKEN);
    private http = inject(HttpClient);
    private location = inject(Location);

    locale!: string;

    navs!: NavigationItem[];

    docItems!: NavigationItem[];

    homeMeta?: HomeDocMeta;

    owner!: string;

    repo!: string;

    theme: WritableSignal<DocgeniTheme> = signal(DocgeniTheme.light);

    isDarkTheme: Signal<boolean> = computed(() => {
        if (!this.isBrowser) {
            return this.theme() === DocgeniTheme.dark;
        }
        return (
            (this.theme() === DocgeniTheme.system && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ||
            this.theme() === DocgeniTheme.dark
        );
    });

    private isBrowser: boolean;

    private document = inject(DOCUMENT);

    private themeDefinition = inject(DOCGENI_THEME, { optional: true });

    get themeName(): string {
        const raw = this.themeDefinition?.name || this.config.theme || 'default';
        return raw.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'default';
    }

    get isDefaultLocale() {
        return this.locale === this.config.defaultLocale;
    }

    constructor() {
        const platformId = inject(PLATFORM_ID);

        this.isBrowser = isPlatformBrowser(platformId);
        this.setup();
    }

    private getLocaleKey(): string {
        const localeKeyFromUrl = this.getLocalKeyFromUrl();
        if (localeKeyFromUrl) {
            return localeKeyFromUrl;
        } else {
            const cacheLocale = this.isBrowser ? window.localStorage.getItem(DOCGENI_LOCALE_KEY) || window.navigator.language || '' : '';
            const locale = (this.config.locales || []).find((locale) => {
                return languageCompare(locale.key, cacheLocale);
            });
            if (locale) {
                return locale.key;
            } else {
                return this.config.defaultLocale as string;
            }
        }
    }

    private setup() {
        this.setLocale(this.getLocaleKey());
        this.setTheme(this.getTheme());

        const cacheMode = this.isBrowser ? window.localStorage.getItem(DOCGENI_MODE_KEY) : null;
        if (cacheMode && ['lite', 'full'].includes(cacheMode)) {
            this.config.mode = cacheMode as DocgeniMode;
            this.config.themeConfig = {
                ...this.resolveThemeConfig(),
                layout: cacheMode === 'full' ? 'site' : 'sidebar',
                nav: { channel: cacheMode === 'full', action: this.resolveThemeConfig().nav.action },
            };
        }

        if (this.document.body) {
            this.document.body.classList.add(`dg-mode-${this.config.mode}`, `dg-layout-${this.layout}`, `dg-theme-${this.themeName}`);
            if (this.hasTopBar) {
                this.document.body.classList.add('dg-has-topbar');
            }
        }
        if (this.config.repoUrl) {
            const pattern = /https:\/\/github.com\/([^\/]*)\/([^\/]*)/.exec(this.config.repoUrl);
            if (pattern && pattern.length === 3) {
                this.owner = pattern[1];
                this.repo = pattern[2];
            }
        }
    }

    get layout(): DocgeniLayout {
        return this.resolveThemeConfig().layout;
    }

    get channelNav(): boolean {
        return this.resolveThemeConfig().nav.channel;
    }

    get actionNav(): boolean {
        return this.resolveThemeConfig().nav.action;
    }

    get searchDisabled(): boolean {
        return this.resolveThemeConfig().search.disable;
    }

    get isSidebarLayout(): boolean {
        return this.layout === 'sidebar';
    }

    get isSiteLayout(): boolean {
        return this.layout === 'site';
    }

    get hasTopBar(): boolean {
        return this.isSiteLayout || this.channelNav || this.actionNav;
    }

    get appearanceEnabled(): boolean {
        return this.config.appearance ?? this.config.switchTheme ?? false;
    }

    get footerHtml(): string | undefined {
        return this.resolveThemeConfig().footer ?? this.config.footer;
    }

    resolveThemeConfig(): ResolvedDocgeniThemeConfig {
        const mode = this.config.mode;
        const algolia = this.config.algolia;
        const hasAlgolia = !!(algolia && algolia.apiKey && algolia.indexName);
        return {
            layout: this.config.themeConfig?.layout ?? (mode === 'full' ? 'site' : 'sidebar'),
            nav: {
                channel: this.config.themeConfig?.nav?.channel ?? mode === 'full',
                action: this.config.themeConfig?.nav?.action ?? true,
            },
            toc: this.config.themeConfig?.toc ?? this.config.toc ?? 'content',
            footer: this.config.themeConfig?.footer ?? this.config.footer,
            search: {
                disable: this.config.themeConfig?.search?.disable ?? false,
                provider: this.config.themeConfig?.search?.provider ?? (hasAlgolia ? 'algolia' : 'local'),
            },
        };
    }

    public getLocalKeyFromUrl() {
        const localeFromUrl = (this.config.locales || []).find((locale) => {
            return this.location.path().startsWith(`/${locale.key}`);
        });
        return localeFromUrl && localeFromUrl.key;
    }

    public setLocale(locale: string) {
        this.locale = locale;
        if (this.isBrowser) {
            window.localStorage.setItem(DOCGENI_LOCALE_KEY, locale);
        }
    }

    private getTheme(): DocgeniTheme {
        const cacheTheme = this.isBrowser ? (window.localStorage.getItem(DOCGENI_THEME_KEY) as DocgeniTheme) : null;
        if (cacheTheme && [DocgeniTheme.light, DocgeniTheme.dark, DocgeniTheme.system].includes(cacheTheme)) {
            return cacheTheme;
        } else {
            return DocgeniTheme.light;
        }
    }

    public setTheme(theme: DocgeniTheme) {
        this.theme.set(theme);
        if (this.isBrowser) {
            window.localStorage.setItem(DOCGENI_THEME_KEY, theme);
        }

        if (!this.isBrowser) {
            return;
        }

        if (this.isDarkTheme()) {
            this.document.documentElement.setAttribute('theme', DocgeniTheme.dark);
            this.document.documentElement.style.setProperty('color-scheme', 'dark');
        } else {
            this.document.documentElement.removeAttribute('theme');
            this.document.documentElement.style.removeProperty('color-scheme');
        }
    }

    getNowTimestamp() {
        return new Date().getTime();
    }

    initialize() {
        return new Promise((resolve, reject) => {
            this.http
                .get<{
                    navs: NavigationItem[];
                    docs: NavigationItem[];
                    homeMeta?: HomeDocMeta;
                    contentsPath?: string;
                }>(`assets/content/navigations-${this.locale}.json?t=${this.getNowTimestamp()}`)
                .subscribe({
                    next: (response: { navs: NavigationItem[]; docs: NavigationItem[]; homeMeta?: HomeDocMeta; contentsPath?: string }) => {
                        this.homeMeta = response.homeMeta;
                        this.navs = response.navs;
                        this.docItems = this.sortDocItems(this.navs);
                        if (response.contentsPath) {
                            this.loadInlineContents(response.contentsPath).then(
                                () => resolve(response),
                                (error) => reject(error),
                            );
                        } else {
                            resolve(response);
                        }
                    },
                    error: (error) => {
                        reject(error);
                    },
                });
        });
    }

    private loadInlineContents(contentsPath: string) {
        return new Promise<void>((resolve, reject) => {
            this.http.get<Record<string, string>>(`${this.getAssetsContentPath(contentsPath)}?t=${this.getNowTimestamp()}`).subscribe({
                next: (contents) => {
                    this.docItems.forEach((docItem) => {
                        const content = contents[docItem.id];
                        if (content !== undefined) {
                            docItem.content = content;
                        }
                    });
                    resolve();
                },
                error: (error) => {
                    reject(error);
                },
            });
        });
    }

    loadSearchIndex(locale: string = this.locale) {
        return this.http.get<SearchIndex>(`${this.getAssetsContentPath(`search-index-${locale}.json`)}?t=${this.getNowTimestamp()}`);
    }

    getAssetsContentPath(path: string) {
        return path.startsWith('/') ? `assets/content${path}` : `assets/content/${path}`;
    }

    sortDocItems(navs: NavigationItem[]) {
        navs = navs.slice();
        const list: NavigationItem[] = [];
        while (navs.length) {
            const item = navs.shift();
            if (item) {
                if (item.items) {
                    item.items.forEach((child: CategoryItem) => {
                        child.ancestors = child.ancestors || [];
                        child.ancestors.push(...(item.ancestors || []), item);
                    });
                    navs.unshift(...(item.items as NavigationItem[]));
                } else if (!item.hidden) {
                    list.push(item);
                }
            }
        }
        return list;
    }
}
