import { DocgeniConfig, DocgeniLayout, DocgeniMode, DocItemToc, HomeDocMeta, ResolvedDocgeniThemeConfig } from './interfaces';

const TOC_VALUES: DocItemToc[] = ['content', 'menu', 'hidden', false];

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
    return {
        layout,
        nav: { channel, action },
        toc,
        footer,
    };
}

export function isDocgeniLayout(value: unknown): value is DocgeniLayout {
    return value === 'sidebar' || value === 'site';
}

export function isDocItemToc(value: unknown): value is DocItemToc {
    return TOC_VALUES.includes(value as DocItemToc);
}
