import {
    DocgeniConfig,
    DocgeniLayout,
    DocgeniMode,
    DocgeniSearchProvider,
    DocgeniSocialLink,
    DocgeniSocialLinkIcon,
    DocgeniThemeConfig,
    DocgeniThemeNavbarConfig,
    DocgeniThemeNavbarObjectConfig,
    DocgeniTocLevels,
    DocItemToc,
    HomeDocMeta,
    ResolvedDocgeniThemeConfig,
} from './interfaces';

const TOC_VALUES: DocItemToc[] = ['content', 'menu', 'hidden', false];
const TOC_MIN_LEVEL = 1;
const TOC_MAX_LEVEL = 6;
export const DEFAULT_TOC_LEVELS: DocgeniTocLevels = [1, 4];
const SEARCH_PROVIDER_VALUES: DocgeniSearchProvider[] = ['local', 'algolia'];

export interface NormalizeThemeConfigOptions {
    /** Default themeConfig merged from the resolved theme (and its inheritance chain). */
    themeDefaults?: Partial<DocgeniThemeConfig>;
    /** Whether `mode` was explicitly set by the user in config. */
    explicitMode?: boolean;
}

export function layoutFromMode(mode?: DocgeniMode): DocgeniLayout {
    return mode === 'full' ? 'site' : 'sidebar';
}

export function channelFromMode(mode?: DocgeniMode): boolean {
    return mode === 'full';
}

export function navbarFromMode(mode?: DocgeniMode): boolean {
    return mode === 'full';
}

export function normalizeThemeNavbarInput(navbar?: DocgeniThemeNavbarConfig): DocgeniThemeNavbarObjectConfig | undefined {
    if (typeof navbar === 'boolean') {
        return { nav: navbar, actions: navbar };
    }
    if (navbar && typeof navbar === 'object') {
        return navbar;
    }
    return undefined;
}

export function isChannelNavEnabled(config: Pick<DocgeniConfig, 'mode' | 'themeConfig'>): boolean {
    const navbar = normalizeThemeNavbarInput(config.themeConfig?.navbar);
    if (typeof navbar?.nav === 'boolean') {
        return navbar.nav;
    }
    return channelFromMode(config.mode);
}

export function isHomepageConfigured(meta?: Pick<HomeDocMeta, 'hero' | 'features'> | null): boolean {
    if (!meta) {
        return false;
    }
    return !!meta.hero || (!!meta.features && meta.features.length > 0);
}

export function normalizeThemeConfig(config: DocgeniConfig, options: NormalizeThemeConfigOptions = {}): ResolvedDocgeniThemeConfig {
    const themeDefaults = options.themeDefaults;
    const modeLayout = options.explicitMode ? layoutFromMode(config.mode) : undefined;
    const modeNavbar = options.explicitMode ? navbarFromMode(config.mode) : undefined;
    const fallbackNavbar = navbarFromMode(config.mode);
    const userNavbar = normalizeThemeNavbarInput(config.themeConfig?.navbar);
    const defaultNavbar = normalizeThemeNavbarInput(themeDefaults?.navbar);

    const layout = config.themeConfig?.layout ?? modeLayout ?? themeDefaults?.layout ?? layoutFromMode(config.mode);
    const nav =
        typeof userNavbar?.nav === 'boolean'
            ? userNavbar.nav
            : typeof modeNavbar === 'boolean'
              ? modeNavbar
              : typeof defaultNavbar?.nav === 'boolean'
                ? defaultNavbar.nav
                : fallbackNavbar;
    const actions =
        typeof userNavbar?.actions === 'boolean'
            ? userNavbar.actions
            : typeof modeNavbar === 'boolean'
              ? modeNavbar
              : typeof defaultNavbar?.actions === 'boolean'
                ? defaultNavbar.actions
                : fallbackNavbar;
    const toc = (config.themeConfig?.toc ?? config.toc ?? themeDefaults?.toc ?? 'content') as DocItemToc;
    const tocLevels = config.themeConfig?.tocLevels ?? config.tocLevels ?? themeDefaults?.tocLevels;
    const footer = config.themeConfig?.footer ?? config.footer ?? themeDefaults?.footer;
    const socialLinks = config.themeConfig?.socialLinks ?? themeDefaults?.socialLinks;
    const hasAlgolia = !!(config.algolia && config.algolia.apiKey && config.algolia.indexName);
    const search = {
        disable:
            typeof config.themeConfig?.search?.disable === 'boolean'
                ? config.themeConfig.search.disable
                : typeof themeDefaults?.search?.disable === 'boolean'
                  ? themeDefaults.search.disable
                  : false,
        provider: config.themeConfig?.search?.provider ?? themeDefaults?.search?.provider ?? (hasAlgolia ? 'algolia' : 'local'),
    };
    const resolved: ResolvedDocgeniThemeConfig = {
        layout,
        navbar: { nav, actions },
        toc,
        footer,
        search,
    };
    if (tocLevels !== undefined) {
        resolved.tocLevels = tocLevels;
    }
    if (socialLinks !== undefined) {
        resolved.socialLinks = socialLinks;
    }
    return resolved;
}

export function isDocgeniLayout(value: unknown): value is DocgeniLayout {
    return value === 'sidebar' || value === 'site';
}

export function isDocItemToc(value: unknown): value is DocItemToc {
    return TOC_VALUES.includes(value as DocItemToc);
}

export function isDocgeniSearchProvider(value: unknown): value is DocgeniSearchProvider {
    return SEARCH_PROVIDER_VALUES.includes(value as DocgeniSearchProvider);
}

export function isDocgeniSocialLinkIcon(value: unknown): value is DocgeniSocialLinkIcon {
    if (typeof value === 'string') {
        return value.trim().length > 0;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const svg = (value as { svg?: unknown }).svg;
    return typeof svg === 'string' && svg.trim().length > 0;
}

export function isDocgeniSocialLink(value: unknown): value is DocgeniSocialLink {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const socialLink = value as { icon?: unknown; link?: unknown; ariaLabel?: unknown };
    if (!isDocgeniSocialLinkIcon(socialLink.icon)) {
        return false;
    }
    if (typeof socialLink.link !== 'string' || socialLink.link.trim().length === 0) {
        return false;
    }
    if (socialLink.ariaLabel !== undefined && typeof socialLink.ariaLabel !== 'string') {
        return false;
    }
    return true;
}

export function isDocgeniSocialLinks(value: unknown): value is DocgeniSocialLink[] {
    return Array.isArray(value) && value.every((item) => isDocgeniSocialLink(item));
}

export function isDocgeniTocLevels(value: unknown): value is DocgeniTocLevels {
    if (!Array.isArray(value) || value.length !== 2) {
        return false;
    }
    const [minLevel, maxLevel] = value;
    return (
        Number.isInteger(minLevel) &&
        Number.isInteger(maxLevel) &&
        minLevel >= TOC_MIN_LEVEL &&
        maxLevel <= TOC_MAX_LEVEL &&
        minLevel <= maxLevel
    );
}

export function resolveTocLevels(levels?: DocgeniTocLevels): DocgeniTocLevels {
    return levels ?? DEFAULT_TOC_LEVELS;
}
