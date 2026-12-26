import {
    DocgeniConfig,
    DocgeniLayout,
    DocgeniMode,
    DocgeniSearchProvider,
    DocItemToc,
    HomeDocMeta,
    ResolvedDocgeniThemeConfig,
} from './interfaces';

const TOC_VALUES: DocItemToc[] = ['content', 'menu', 'hidden', false];
const SEARCH_PROVIDER_VALUES: DocgeniSearchProvider[] = ['local', 'algolia'];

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

export function normalizeThemeConfig(config: DocgeniConfig): ResolvedDocgeniThemeConfig {
    const layout = config.themeConfig?.layout ?? layoutFromMode(config.mode);
    const channel = typeof config.themeConfig?.nav?.channel === 'boolean' ? config.themeConfig.nav.channel : channelFromMode(config.mode);
    const action = typeof config.themeConfig?.nav?.action === 'boolean' ? config.themeConfig.nav.action : true;
    const toc = (config.themeConfig?.toc ?? config.toc ?? 'content') as DocItemToc;
    const footer = config.themeConfig?.footer ?? config.footer;
    const hasAlgolia = !!(config.algolia && config.algolia.apiKey && config.algolia.indexName);
    const search = {
        disable: typeof config.themeConfig?.search?.disable === 'boolean' ? config.themeConfig.search.disable : false,
        provider: config.themeConfig?.search?.provider ?? (hasAlgolia ? 'algolia' : 'local'),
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
