import { EnvironmentProviders, InjectionToken, Provider, Type } from '@angular/core';
import { DocgeniBuiltinTheme, DocgeniThemeConfig, DocgeniThemeNavbarConfig, DocgeniThemeNavbarObjectConfig } from '../interfaces/config';

function normalizeNavbarInput(navbar?: DocgeniThemeNavbarConfig): DocgeniThemeNavbarObjectConfig | undefined {
    if (typeof navbar === 'boolean') {
        return { nav: navbar, actions: navbar };
    }
    return navbar && typeof navbar === 'object' ? navbar : undefined;
}

export type DocgeniThemeOutletName = 'navbar' | 'sidebar' | 'toc' | 'footer' | 'home' | 'docPage' | 'componentPage';

export interface DocgeniThemeOutlets {
    navbar: Type<unknown>;
    sidebar: Type<unknown>;
    toc: Type<unknown>;
    footer: Type<unknown>;
    home: Type<unknown>;
    docPage: Type<unknown>;
    componentPage: Type<unknown>;
}

export const THEME_OUTLETS = new InjectionToken<Partial<DocgeniThemeOutlets>>('DOCGENI_THEME_OUTLETS');

export interface DocgeniThemeDefinition {
    /** Optional theme identifier (used for `dg-theme-<name>` body class). */
    name?: string;
    /** Optional base theme to extend: built-in name, local path, or npm package name. */
    extends?: string;
    /** Default themeConfig values contributed by this theme. */
    themeConfig?: Partial<DocgeniThemeConfig>;
    /** Optional root layout component replacing Layout. */
    layout?: Type<unknown>;
    /** Optional outlet component overrides. */
    outlets?: Partial<DocgeniThemeOutlets>;
    /** Optional Angular providers registered by the theme. */
    providers?: Array<Provider | EnvironmentProviders>;
    /** Optional theme stylesheet path(s), relative to the theme entry/package or package subpath. */
    styles?: string | string[];
}

export const DOCGENI_THEME = new InjectionToken<DocgeniThemeDefinition>('DOCGENI_THEME');
export const DOCGENI_THEME_CHAIN = new InjectionToken<readonly string[]>('DOCGENI_THEME_CHAIN');
export const THEME_LAYOUT = new InjectionToken<Type<unknown>>('DOCGENI_THEME_LAYOUT');

export function defineTheme(theme: DocgeniThemeDefinition): DocgeniThemeDefinition {
    return theme;
}

export const BUILTIN_THEMES: Record<DocgeniBuiltinTheme, DocgeniThemeDefinition> = {
    default: defineTheme({
        name: 'default',
    }),
    angular: defineTheme({
        name: 'angular',
        extends: 'default',
    }),
    vue: defineTheme({
        name: 'vue',
        extends: 'default',
        themeConfig: {
            layout: 'sidebar',
            navbar: {
                nav: true,
                actions: true,
            },
            toc: 'content',
        },
    }),
    react: defineTheme({
        name: 'react',
        extends: 'default',
        themeConfig: {
            layout: 'site',
            navbar: {
                nav: true,
                actions: true,
            },
            toc: 'content',
        },
    }),
    ai: defineTheme({
        name: 'ai',
        extends: 'default',
        themeConfig: {
            layout: 'site',
            navbar: {
                nav: true,
                actions: true,
            },
            toc: 'content',
        },
    }),
};

export function mergeDocgeniThemes(...themes: Array<DocgeniThemeDefinition | undefined | null>): DocgeniThemeDefinition {
    const merged: DocgeniThemeDefinition = {};
    const outlets: Partial<DocgeniThemeOutlets> = {};
    const providers: Array<Provider | EnvironmentProviders> = [];
    const styles: string[] = [];

    for (const theme of themes) {
        if (!theme) {
            continue;
        }
        if (theme.name) {
            merged.name = theme.name;
        } else {
            delete merged.name;
        }
        if (theme.themeConfig) {
            const baseNavbar = normalizeNavbarInput(merged.themeConfig?.navbar);
            const nextNavbar = normalizeNavbarInput(theme.themeConfig.navbar);
            merged.themeConfig = {
                ...merged.themeConfig,
                ...theme.themeConfig,
                navbar: baseNavbar || nextNavbar ? { ...baseNavbar, ...nextNavbar } : undefined,
                search:
                    merged.themeConfig?.search || theme.themeConfig.search
                        ? { ...merged.themeConfig?.search, ...theme.themeConfig.search }
                        : undefined,
            };
        }
        if (theme.layout) {
            merged.layout = theme.layout;
        }
        if (theme.outlets) {
            Object.assign(outlets, theme.outlets);
        }
        if (theme.providers?.length) {
            providers.push(...theme.providers);
        }
        if (theme.styles) {
            const list = Array.isArray(theme.styles) ? theme.styles : [theme.styles];
            styles.push(...list);
        }
    }

    if (Object.keys(outlets).length > 0) {
        merged.outlets = outlets;
    }
    if (providers.length > 0) {
        merged.providers = providers;
    }
    if (styles.length > 0) {
        merged.styles = styles;
    }
    return merged;
}

export function provideDocgeniTheme(...themes: Array<DocgeniThemeDefinition | undefined | null>): Array<Provider | EnvironmentProviders> {
    const resolved = mergeDocgeniThemes(...themes);
    const themeChain: string[] = [];
    for (const theme of themes) {
        if (theme?.name && !themeChain.includes(theme.name)) {
            themeChain.push(theme.name);
        }
    }
    const result: Array<Provider | EnvironmentProviders> = [
        {
            provide: DOCGENI_THEME,
            useValue: resolved,
        },
    ];
    if (themeChain.length > 0) {
        result.push({
            provide: DOCGENI_THEME_CHAIN,
            useValue: themeChain,
        });
    }
    if (resolved.outlets && Object.keys(resolved.outlets).length > 0) {
        result.push({
            provide: THEME_OUTLETS,
            useValue: resolved.outlets,
        });
    }
    if (resolved.layout) {
        result.push({
            provide: THEME_LAYOUT,
            useValue: resolved.layout,
        });
    }
    if (resolved.providers?.length) {
        result.push(...resolved.providers);
    }
    return result;
}
