import { Injectable, Signal, computed, inject } from '@angular/core';
import {
    ChannelItem,
    ComponentDocItem,
    DocgeniAppearance,
    DocgeniLayout,
    DocgeniSiteConfig,
    DocgeniThemeConfig,
    HomeDocMeta,
    Locale,
    NavigationItem,
    ResolvedDocgeniThemeConfig,
} from '../interfaces/public-api';
import { GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { TocLink, TocService } from './toc.service';

export interface DocgeniDocPages {
    pre?: NavigationItem;
    next?: NavigationItem;
}

export interface DocgeniViewContext {
    /** Site configuration */
    readonly config: DocgeniSiteConfig;
    /** Configured site locales */
    readonly locales: Locale[];
    /** Whether locale switcher should be shown (more than one locale configured) */
    readonly showLocales: boolean;
    /** Whether appearance switching is enabled */
    readonly appearanceEnabled: boolean;

    /** Resolved theme layout, nav, toc, footer, and search configuration */
    readonly themeConfig: Signal<ResolvedDocgeniThemeConfig>;
    /** Active theme name (e.g. 'default', 'angular', 'vue', 'react', 'ai', or custom theme name) */
    readonly theme: Signal<string>;
    /** Current locale key */
    readonly locale: Signal<string>;
    /** Whether the current locale is the default locale */
    readonly isDefaultLocale: Signal<boolean>;
    /** Text direction of the current locale */
    readonly localeDir: Signal<'ltr' | 'rtl'>;
    /** Current appearance mode ('light' | 'dark' | 'system') */
    readonly appearance: Signal<DocgeniAppearance>;
    /** Whether dark mode is currently active */
    readonly isDark: Signal<boolean>;
    /** Active site layout ('site' | 'sidebar') */
    readonly layout: Signal<DocgeniLayout>;
    /** Whether top-level channel navigation is enabled */
    readonly channelNav: Signal<boolean>;
    /** Whether top navbar action bar is enabled */
    readonly actionNav: Signal<boolean>;
    /** Whether search is enabled */
    readonly searchEnabled: Signal<boolean>;
    /** Footer HTML string, if configured */
    readonly footerHtml: Signal<string | undefined>;
    /** Homepage metadata (hero, features, contentPath) */
    readonly homeMeta: Signal<HomeDocMeta | undefined>;

    /** Full navigation tree */
    readonly navs: Signal<NavigationItem[]>;
    /** Top-level channels */
    readonly channels: Signal<ChannelItem[]>;
    /** Flattened document items */
    readonly docItems: Signal<NavigationItem[]>;
    /** Active channel, if any */
    readonly channel: Signal<ChannelItem | null>;
    /** Sidebar menu items for the active route */
    readonly sidebarMenus: Signal<NavigationItem[]>;
    /** Active document item */
    readonly docItem: Signal<NavigationItem | null>;
    /** Active component document item (non-null only on component doc pages) */
    readonly componentDocItem: Signal<ComponentDocItem | null>;
    /** Previous and next document links for the active page */
    readonly docPages: Signal<DocgeniDocPages | null>;
    /** Whether the current route is a standalone page without sidebar sub-menus */
    readonly isStandalonePage: Signal<boolean>;
    /** Whether the current document has inline content TOC links */
    readonly hasContentToc: Signal<boolean>;
    /** Responsive sidebar drawer open state */
    readonly showSidebar: Signal<boolean>;

    /** Table of contents links for the current document */
    readonly tocLinks: Signal<TocLink[]>;
    /** Currently active TOC link while scrolling */
    readonly activeTocLink: Signal<TocLink | null>;

    /** Update the active appearance mode */
    setAppearance(appearance: DocgeniAppearance): void;
    /** Update the active theme name */
    setTheme(theme: string): void;
    /** Update resolved theme configuration at runtime */
    setThemeConfig(config: DocgeniThemeConfig): void;
    /** Switch the active locale through client-side routing (pass `{ reload: true }` to force a full page reload) */
    setLocale(locale: string, options?: { reload?: boolean }): void;
    /** Toggle the responsive sidebar drawer */
    toggleSidebar(): void;
    /** Close the responsive sidebar drawer */
    closeSidebar(): void;
    /** Scroll the active document container to the given heading anchor id */
    scrollToAnchor(id: string): void;
    /** Resolve a relative path under assets/content/ */
    getAssetsContentPath(path: string): string;
}

@Injectable({
    providedIn: 'root',
})
class DocgeniViewContextStore implements DocgeniViewContext {
    private readonly global = inject(GlobalContext);
    private readonly navigation = inject(NavigationService);
    private readonly toc = inject(TocService);

    readonly themeConfig = computed(() => this.global.resolveThemeConfig());
    readonly theme = computed(() => this.global.theme);
    readonly locale = computed(() => this.global.locale);
    readonly isDefaultLocale = computed(() => this.global.isDefaultLocale);
    readonly localeDir = computed(() => this.global.localeDir);
    readonly appearance = this.global.appearance.asReadonly();
    readonly isDark = this.global.isDarkTheme;
    readonly layout = computed(() => this.global.layout);
    readonly channelNav = computed(() => this.global.channelNav);
    readonly actionNav = computed(() => this.global.actionNav);
    readonly searchEnabled = computed(() => !this.global.searchDisabled);
    readonly footerHtml = computed(() => this.global.footerHtml);
    readonly homeMeta = computed(() => this.global.homeMeta);

    readonly navs = this.navigation.navs;
    readonly channels = this.navigation.channels;
    readonly docItems = this.navigation.docItems;
    readonly channel = this.navigation.channel.asReadonly();
    readonly sidebarMenus = this.navigation.sidebarMenus;
    readonly docItem = this.navigation.docItem.asReadonly();
    readonly componentDocItem = this.navigation.componentDocItem;
    readonly docPages = this.navigation.docPages.asReadonly();
    readonly isStandalonePage = this.navigation.standalonePage.asReadonly();
    readonly showSidebar = this.navigation.showSidebar.asReadonly();

    readonly tocLinks = computed<TocLink[]>(() => this.toc.links() ?? []);
    readonly activeTocLink = this.toc.activeLink;
    readonly hasContentToc = computed(() => {
        const item = this.docItem();
        return item?.toc === 'content' && this.tocLinks().length > 0;
    });

    get config(): DocgeniSiteConfig {
        return this.global.config;
    }

    get locales(): Locale[] {
        return this.global.config.locales ?? [];
    }

    get showLocales(): boolean {
        return this.locales.length > 1;
    }

    get appearanceEnabled(): boolean {
        return this.global.appearanceEnabled;
    }

    setAppearance(appearance: DocgeniAppearance): void {
        this.global.setAppearance(appearance);
    }

    setTheme(theme: string): void {
        this.global.setTheme(theme);
    }

    setThemeConfig(config: DocgeniThemeConfig): void {
        this.global.setThemeConfig(config);
    }

    setLocale(locale: string, options?: { reload?: boolean }): void {
        this.global.switchLocale(locale, options);
    }

    toggleSidebar(): void {
        this.navigation.toggleSidebar();
    }

    closeSidebar(): void {
        this.navigation.resetShowSidebar();
    }

    scrollToAnchor(id: string): void {
        this.toc.scrollToAnchor(id);
    }

    getAssetsContentPath(path: string): string {
        return this.global.getAssetsContentPath(path);
    }
}

/**
 * Injects the unified reactive view context for custom Docgeni themes and components.
 * Must be called within an Angular injection context.
 */
export function injectViewContext(): DocgeniViewContext {
    return inject(DocgeniViewContextStore);
}
