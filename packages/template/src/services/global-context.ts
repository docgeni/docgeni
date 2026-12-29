import { Injectable, InjectionToken, Signal, computed, WritableSignal, signal, DOCUMENT, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
    DocgeniSiteConfig,
    NavigationItem,
    DocgeniMode,
    HomeDocMeta,
    CategoryItem,
    DocgeniAppearance,
    SearchIndex,
    DocgeniLayout,
    DocgeniThemeConfig,
    ResolvedDocgeniThemeConfig,
    Locale,
} from '../interfaces/public-api';
import { HttpClient } from '@angular/common/http';
import { languageCompare } from '../utils/language-compare';
import { resolveLocaleDir, resolveLocaleLang } from '../utils/locale-attributes';
import { isDocNavigationItem } from '../utils/doc-navigation';
import { Location } from '@angular/common';
import { DOCGENI_THEME, DOCGENI_THEME_CHAIN } from '../theme/theme';

export const CONFIG_TOKEN = new InjectionToken('DOC_SITE_CONFIG');

export const DEFAULT_CONFIG: DocgeniSiteConfig = {
    title: 'Docgeni',
    description: '',
};

const DOCGENI_LOCALE_KEY = 'docgeni-locale';
const DOCGENI_MODE_KEY = 'docgeni-mode';
const DOCGENI_THEME_KEY = 'docgeni-theme';

interface NavigationsResponse {
    navs: NavigationItem[];
    docs: NavigationItem[];
    homeMeta?: HomeDocMeta;
    contentsPath?: string;
}

export interface LocaleNavigation {
    homeMeta?: HomeDocMeta;
    navs: NavigationItem[];
    docItems: NavigationItem[];
}

@Injectable({
    providedIn: 'root',
})
export class GlobalContext {
    private readonly baseConfig = inject<DocgeniSiteConfig>(CONFIG_TOKEN);
    private http = inject(HttpClient);
    private location = inject(Location);

    private readonly _locale = signal<string>('');

    private readonly _navs = signal<NavigationItem[]>(undefined as unknown as NavigationItem[]);

    private readonly _docItems = signal<NavigationItem[]>(undefined as unknown as NavigationItem[]);

    private readonly _homeMeta = signal<HomeDocMeta | undefined>(undefined);

    private readonly _theme = signal<string>('default');

    private readonly _themeConfig = signal<ResolvedDocgeniThemeConfig>({
        layout: 'sidebar',
        navbar: { nav: false, actions: false },
        toc: 'content',
        tocLevels: undefined,
        footer: undefined,
        search: { disable: false, provider: 'local' },
        socialLinks: undefined,
    });

    get config(): DocgeniSiteConfig {
        const localeConfig = this.getActiveLocaleConfig();
        if (!localeConfig) {
            return this.baseConfig;
        }
        return {
            ...this.baseConfig,
            title: localeConfig.title ?? this.baseConfig.title,
            description: localeConfig.description ?? this.baseConfig.description,
            titleTemplate: localeConfig.titleTemplate ?? this.baseConfig.titleTemplate,
            themeConfig: this.resolveThemeConfig(),
        };
    }

    get locale(): string {
        return this._locale();
    }

    set locale(value: string) {
        this._locale.set(value);
        this.syncDocumentLocale();
    }

    get localeDir(): 'ltr' | 'rtl' {
        return resolveLocaleDir(this._locale(), this.getActiveLocaleConfig());
    }

    /** Registered by RouterResetService to switch locales through client-side routing */
    localeNavigator?: (locale: string, path: string) => Promise<unknown>;

    get navs(): NavigationItem[] {
        return this._navs();
    }

    set navs(value: NavigationItem[]) {
        this._navs.set(value);
    }

    get docItems(): NavigationItem[] {
        return this._docItems();
    }

    set docItems(value: NavigationItem[]) {
        this._docItems.set(value);
    }

    get homeMeta(): HomeDocMeta | undefined {
        return this._homeMeta();
    }

    set homeMeta(value: HomeDocMeta | undefined) {
        this._homeMeta.set(value);
    }

    owner!: string;

    repo!: string;

    appearance: WritableSignal<DocgeniAppearance> = signal(DocgeniAppearance.light);

    isDarkTheme: Signal<boolean> = computed(() => {
        if (!this.isBrowser) {
            return this.appearance() === DocgeniAppearance.dark;
        }
        return (
            (this.appearance() === DocgeniAppearance.system &&
                window.matchMedia &&
                window.matchMedia('(prefers-color-scheme: dark)').matches) ||
            this.appearance() === DocgeniAppearance.dark
        );
    });

    private isBrowser: boolean;

    private document = inject(DOCUMENT);

    private themeDefinition = inject(DOCGENI_THEME, { optional: true });

    private themeChain = inject(DOCGENI_THEME_CHAIN, { optional: true });

    private initialThemeName = 'default';

    get theme(): string {
        return this._theme();
    }

    get isDefaultLocale() {
        return this._locale() === this.baseConfig.defaultLocale;
    }

    constructor() {
        const platformId = inject(PLATFORM_ID);

        this.isBrowser = isPlatformBrowser(platformId);
        this.setup();
    }

    private sanitizeThemeName(raw?: string): string {
        return (raw || 'default').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'default';
    }

    private resolveNavbarPatch(navbar?: DocgeniThemeConfig['navbar']): { nav?: boolean; actions?: boolean } | undefined {
        if (typeof navbar === 'boolean') {
            return { nav: navbar, actions: navbar };
        }
        return navbar && typeof navbar === 'object' ? navbar : undefined;
    }

    private getActiveLocaleConfig(): Locale | undefined {
        const locale = this._locale();
        return (this.baseConfig.locales || []).find((item) => item.key === locale);
    }

    private resolveLocaleThemeConfig(base: ResolvedDocgeniThemeConfig, patch?: DocgeniThemeConfig): ResolvedDocgeniThemeConfig {
        if (!patch) {
            return base;
        }
        const navbar = this.resolveNavbarPatch(patch.navbar);
        return {
            layout: patch.layout ?? base.layout,
            navbar: {
                nav: navbar?.nav ?? base.navbar.nav,
                actions: navbar?.actions ?? base.navbar.actions,
            },
            toc: patch.toc ?? base.toc,
            tocLevels: patch.tocLevels ?? base.tocLevels,
            footer: 'footer' in patch ? patch.footer : base.footer,
            search: {
                disable: patch.search?.disable ?? base.search.disable,
                provider: patch.search?.provider ?? base.search.provider,
            },
            socialLinks: patch.socialLinks ?? base.socialLinks,
        };
    }

    private buildThemeConfig(): ResolvedDocgeniThemeConfig {
        const config = this.baseConfig;
        const mode = config.mode;
        const modeNavbar = mode === 'full';
        const algolia = config.algolia;
        const hasAlgolia = !!(algolia && algolia.apiKey && algolia.indexName);
        const navbar = this.resolveNavbarPatch(config.themeConfig?.navbar);
        return {
            layout: config.themeConfig?.layout ?? (modeNavbar ? 'site' : 'sidebar'),
            navbar: {
                nav: navbar?.nav ?? modeNavbar,
                actions: navbar?.actions ?? modeNavbar,
            },
            toc: config.themeConfig?.toc ?? config.toc ?? 'content',
            tocLevels: config.themeConfig?.tocLevels ?? config.tocLevels,
            footer: config.themeConfig?.footer ?? config.footer,
            search: {
                disable: config.themeConfig?.search?.disable ?? false,
                provider: config.themeConfig?.search?.provider ?? (hasAlgolia ? 'algolia' : 'local'),
            },
            socialLinks: config.themeConfig?.socialLinks,
        };
    }

    private syncBodyLayoutClasses() {
        const body = this.document.body;
        if (!body) {
            return;
        }
        body.classList.remove('dg-layout-site', 'dg-layout-sidebar');
        body.classList.add(`dg-layout-${this.layout}`);
        body.classList.toggle('dg-has-topbar', this.hasTopBar);
    }

    private resolveBodyThemeClasses(activeName: string, chain?: readonly string[]): string[] {
        const names: string[] = [];
        for (const raw of [...(chain || []), activeName]) {
            const sanitized = this.sanitizeThemeName(raw);
            if (!names.includes(sanitized)) {
                names.push(sanitized);
            }
        }
        const hasStyledBuiltin = names.includes('angular') || names.includes('vue') || names.includes('react');
        if (hasStyledBuiltin && names.length > 1) {
            return names.filter((name) => name !== 'default');
        }
        return names;
    }

    private syncBodyThemeClasses(themeNames: string[]) {
        const body = this.document.body;
        if (!body) {
            return;
        }
        for (const cls of Array.from(body.classList)) {
            if (cls.startsWith('dg-theme-')) {
                body.classList.remove(cls);
            }
        }
        for (const themeName of themeNames) {
            body.classList.add(`dg-theme-${themeName}`);
        }
    }

    private getLocaleKey(): string {
        const localeKeyFromUrl = this.getLocalKeyFromUrl();
        if (localeKeyFromUrl) {
            return localeKeyFromUrl;
        } else {
            const cacheLocale = this.isBrowser ? window.localStorage.getItem(DOCGENI_LOCALE_KEY) || window.navigator.language || '' : '';
            const locale = (this.baseConfig.locales || []).find((locale) => {
                return languageCompare(locale.key, cacheLocale);
            });
            if (locale) {
                return locale.key;
            } else {
                return this.baseConfig.defaultLocale as string;
            }
        }
    }

    private setup() {
        this.setLocale(this.getLocaleKey());
        this.setAppearance(this.getAppearance());

        const cacheMode = this.isBrowser ? window.localStorage.getItem(DOCGENI_MODE_KEY) : null;
        if (cacheMode && ['lite', 'full'].includes(cacheMode)) {
            this.baseConfig.mode = cacheMode as DocgeniMode;
            const baseThemeConfig = this.buildThemeConfig();
            this.baseConfig.themeConfig = {
                ...baseThemeConfig,
                layout: cacheMode === 'full' ? 'site' : 'sidebar',
                navbar: { nav: cacheMode === 'full', actions: cacheMode === 'full' },
            };
        }

        this._themeConfig.set(this.buildThemeConfig());
        this.initialThemeName = this.sanitizeThemeName(this.themeDefinition?.name || this.baseConfig.theme);
        this._theme.set(this.initialThemeName);

        if (this.document.body) {
            this.syncBodyLayoutClasses();
            this.syncBodyThemeClasses(this.resolveBodyThemeClasses(this.theme, this.themeChain ?? undefined));
        }
        if (this.baseConfig.repoUrl) {
            const pattern = /https:\/\/github.com\/([^\/]*)\/([^\/]*)/.exec(this.baseConfig.repoUrl);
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
        return this.resolveThemeConfig().navbar.nav;
    }

    get actionNav(): boolean {
        return this.resolveThemeConfig().navbar.actions;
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
        return this.baseConfig.appearance ?? this.baseConfig.switchTheme ?? false;
    }

    get footerHtml(): string | undefined {
        return this.resolveThemeConfig().footer;
    }

    resolveThemeConfig(): ResolvedDocgeniThemeConfig {
        const base = this._themeConfig();
        const localeConfig = this.getActiveLocaleConfig();
        return this.resolveLocaleThemeConfig(base, localeConfig?.themeConfig);
    }

    public setTheme(theme: string) {
        const sanitized = this.sanitizeThemeName(theme);
        this.baseConfig.theme = theme;
        this._theme.set(sanitized);
        const chain = this.resolveThemeChainFor(sanitized);
        this.syncBodyThemeClasses(this.resolveBodyThemeClasses(sanitized, chain));
    }

    private resolveThemeChainFor(sanitizedTheme: string): readonly string[] | undefined {
        if (!this.themeChain?.length) {
            return undefined;
        }
        if (sanitizedTheme === this.initialThemeName) {
            return this.themeChain;
        }
        const index = this.themeChain.findIndex((item) => this.sanitizeThemeName(item) === sanitizedTheme);
        if (index >= 0) {
            return this.themeChain.slice(0, index + 1);
        }
        return undefined;
    }

    public setThemeConfig(patch: DocgeniThemeConfig) {
        const current = this._themeConfig();
        const navbarPatch = this.resolveNavbarPatch(patch.navbar);
        const next: ResolvedDocgeniThemeConfig = {
            layout: patch.layout ?? current.layout,
            navbar: {
                nav: navbarPatch?.nav ?? current.navbar.nav,
                actions: navbarPatch?.actions ?? current.navbar.actions,
            },
            toc: patch.toc ?? current.toc,
            tocLevels: patch.tocLevels ?? current.tocLevels,
            footer: 'footer' in patch ? patch.footer : current.footer,
            search: {
                disable: patch.search?.disable ?? current.search.disable,
                provider: patch.search?.provider ?? current.search.provider,
            },
            socialLinks: patch.socialLinks ?? current.socialLinks,
        };
        this.baseConfig.themeConfig = next;
        this._themeConfig.set(next);
        this.syncBodyLayoutClasses();
    }

    public getLocalKeyFromUrl() {
        const currentPath = this.location.path();
        const localeFromUrl = (this.baseConfig.locales || []).find((locale) => {
            const prefix = `/${locale.key}`;
            return currentPath === prefix || currentPath.startsWith(`${prefix}/`) || currentPath.startsWith(`${prefix}?`);
        });
        return localeFromUrl && localeFromUrl.key;
    }

    public resolveLocalePath(locale: string): string {
        const currentPath = this.location.path();
        const localeKeyFromUrl = this.getLocalKeyFromUrl();
        const basePath = localeKeyFromUrl ? currentPath.slice(`/${localeKeyFromUrl}`.length) : currentPath;
        let normalizedBase = '';
        if (basePath && basePath !== '/') {
            normalizedBase = basePath.startsWith('/') || basePath.startsWith('?') ? basePath : `/${basePath}`;
        }
        if (locale === this.baseConfig.defaultLocale) {
            if (!normalizedBase) {
                return '/';
            }
            return normalizedBase.startsWith('?') ? `/${normalizedBase}` : normalizedBase;
        }
        return `/${locale}${normalizedBase}`;
    }

    private syncDocumentLocale() {
        const element = this.document.documentElement;
        const locale = this._locale();
        const entry = this.getActiveLocaleConfig();
        const lang = resolveLocaleLang(locale, entry);
        if (!element || !lang) {
            return;
        }
        element.setAttribute('lang', lang);
        if (resolveLocaleDir(locale, entry) === 'rtl') {
            element.setAttribute('dir', 'rtl');
        } else {
            element.removeAttribute('dir');
        }
    }

    public setLocale(locale: string) {
        this.locale = locale;
        if (this.isBrowser) {
            window.localStorage.setItem(DOCGENI_LOCALE_KEY, locale);
        }
        if (this.document.body) {
            this.syncBodyLayoutClasses();
        }
    }

    public switchLocale(locale: string, options?: { reload?: boolean }): string {
        const nextPath = this.resolveLocalePath(locale);
        if (this.localeNavigator && options?.reload !== true) {
            void this.localeNavigator(locale, nextPath);
            return nextPath;
        }
        this.setLocale(locale);
        if (nextPath !== this.location.path()) {
            this.location.go(nextPath);
        }
        if (this.isBrowser && options?.reload !== false) {
            this.reloadPage();
        }
        return nextPath;
    }

    public reloadPage() {
        const win = this.document.defaultView;
        if (win?.location) {
            win.location.href = win.location.href;
        }
    }

    private getAppearance(): DocgeniAppearance {
        const cacheAppearance = this.isBrowser ? (window.localStorage.getItem(DOCGENI_THEME_KEY) as DocgeniAppearance) : null;
        if (cacheAppearance && [DocgeniAppearance.light, DocgeniAppearance.dark, DocgeniAppearance.system].includes(cacheAppearance)) {
            return cacheAppearance;
        } else {
            return DocgeniAppearance.light;
        }
    }

    public setAppearance(appearance: DocgeniAppearance) {
        this.appearance.set(appearance);
        if (this.isBrowser) {
            window.localStorage.setItem(DOCGENI_THEME_KEY, appearance);
        }

        if (!this.isBrowser) {
            return;
        }

        if (this.isDarkTheme()) {
            this.document.documentElement.setAttribute('theme', DocgeniAppearance.dark);
            this.document.documentElement.style.setProperty('color-scheme', 'dark');
        } else if (this.appearanceEnabled) {
            this.document.documentElement.setAttribute('theme', DocgeniAppearance.light);
            this.document.documentElement.style.removeProperty('color-scheme');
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
            this.http.get<NavigationsResponse>(`assets/content/navigations-${this.locale}.json?t=${this.getNowTimestamp()}`).subscribe({
                next: (response: NavigationsResponse) => {
                    this.homeMeta = response.homeMeta;
                    this.navs = response.navs;
                    this.docItems = this.sortDocItems(this.navs);
                    if (response.contentsPath) {
                        this.loadInlineContents(response.contentsPath, this._docItems() ?? []).then(
                            (docItems) => {
                                this._docItems.set(docItems);
                                resolve(response);
                            },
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

    /** Fetch navigation data for a locale without changing the active state */
    loadLocaleNavigation(locale: string): Promise<LocaleNavigation> {
        return new Promise((resolve, reject) => {
            this.http.get<NavigationsResponse>(`assets/content/navigations-${locale}.json?t=${this.getNowTimestamp()}`).subscribe({
                next: async (response: NavigationsResponse) => {
                    try {
                        let docItems = this.sortDocItems(response.navs);
                        if (response.contentsPath) {
                            docItems = await this.loadInlineContents(response.contentsPath, docItems);
                        }
                        resolve({ homeMeta: response.homeMeta, navs: response.navs, docItems });
                    } catch (error) {
                        reject(error);
                    }
                },
                error: (error) => reject(error),
            });
        });
    }

    applyLocaleNavigation(locale: string, navigation: LocaleNavigation) {
        this.homeMeta = navigation.homeMeta;
        this.navs = navigation.navs;
        this.docItems = navigation.docItems;
        this.setLocale(locale);
    }

    private loadInlineContents(contentsPath: string, docItems: NavigationItem[]) {
        return new Promise<NavigationItem[]>((resolve, reject) => {
            this.http.get<Record<string, string>>(`${this.getAssetsContentPath(contentsPath)}?t=${this.getNowTimestamp()}`).subscribe({
                next: (contents) => {
                    docItems.forEach((docItem) => {
                        const content = contents[docItem.id];
                        if (content !== undefined) {
                            docItem.content = content;
                        }
                    });
                    resolve([...docItems]);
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
                    if (item.items.length) {
                        item.items.forEach((child: CategoryItem) => {
                            child.ancestors = child.ancestors || [];
                            child.ancestors.push(...(item.ancestors || []), item);
                        });
                        navs.unshift(...(item.items as NavigationItem[]));
                    }
                } else if (isDocNavigationItem(item)) {
                    list.push(item);
                }
            }
        }
        return list;
    }
}
