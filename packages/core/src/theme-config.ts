import {
    DocgeniConfig,
    DocgeniLayout,
    DocgeniMode,
    DocgeniSearchProvider,
    DocgeniThemeConfig,
    DocItemToc,
    HomeDocMeta,
    ResolvedDocgeniThemeConfig,
} from './interfaces';

const TOC_VALUES: DocItemToc[] = ['content', 'menu', 'hidden', false];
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

export function isChannelNavEnabled(config: Pick<DocgeniConfig, 'mode' | 'themeConfig'>): boolean {
    if (typeof config.themeConfig?.nav?.channel === 'boolean') {
        return config.themeConfig.nav.channel;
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
    const modeChannel = options.explicitMode ? channelFromMode(config.mode) : undefined;

    const layout = config.themeConfig?.layout ?? modeLayout ?? themeDefaults?.layout ?? layoutFromMode(config.mode);
    const channel =
        typeof config.themeConfig?.nav?.channel === 'boolean'
            ? config.themeConfig.nav.channel
            : typeof modeChannel === 'boolean'
              ? modeChannel
              : typeof themeDefaults?.nav?.channel === 'boolean'
                ? themeDefaults.nav.channel
                : channelFromMode(config.mode);
    const action =
        typeof config.themeConfig?.nav?.action === 'boolean'
            ? config.themeConfig.nav.action
            : typeof themeDefaults?.nav?.action === 'boolean'
              ? themeDefaults.nav.action
              : true;
    const toc = (config.themeConfig?.toc ?? config.toc ?? themeDefaults?.toc ?? 'content') as DocItemToc;
    const footer = config.themeConfig?.footer ?? config.footer ?? themeDefaults?.footer;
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
    return {
        layout,
        nav: { channel, action },
        toc,
        footer,
        search,
    };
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
