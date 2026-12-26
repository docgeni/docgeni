import { DocgeniBuildAsset, DocgeniBuildConfig, DocgeniConfig } from './interfaces';

export interface NormalizedDocgeniBuildConfig {
    assets: DocgeniBuildAsset[];
    styleIncludePaths: string[];
    allowedCommonJsDependencies: string[];
    budgets: {
        initial: {
            maximumWarning: string;
            maximumError: string;
        };
        anyComponentStyle: {
            maximumWarning: string;
            maximumError: string;
        };
    };
}

export const DEFAULT_BUILD_CONFIG: NormalizedDocgeniBuildConfig = {
    assets: [],
    styleIncludePaths: [],
    allowedCommonJsDependencies: [],
    budgets: {
        initial: {
            maximumWarning: '5mb',
            maximumError: '10mb',
        },
        anyComponentStyle: {
            maximumWarning: '6kb',
            maximumError: '10kb',
        },
    },
};

export const DEFAULT_CONFIG: Partial<DocgeniConfig> = {
    title: 'Docgeni',
    description: '',
    mode: 'lite',
    theme: 'default',
    docsDir: 'docs',
    siteDir: '.docgeni/site',
    componentsDir: '.docgeni/components',
    outputDir: 'dist/docgeni-site',
    publicDir: '.docgeni/public',
    locales: [],
    defaultLocale: 'en-us',
    appearance: false,
    switchTheme: false,
    toc: 'content',
    renderMode: 'csr',
    build: DEFAULT_BUILD_CONFIG,
};

export function normalizeBuildConfig(build?: DocgeniBuildConfig): NormalizedDocgeniBuildConfig {
    return {
        assets: build?.assets ?? DEFAULT_BUILD_CONFIG.assets,
        styleIncludePaths: build?.styleIncludePaths ?? DEFAULT_BUILD_CONFIG.styleIncludePaths,
        allowedCommonJsDependencies: build?.allowedCommonJsDependencies ?? DEFAULT_BUILD_CONFIG.allowedCommonJsDependencies,
        budgets: {
            initial: {
                maximumWarning: build?.budgets?.initial?.maximumWarning ?? DEFAULT_BUILD_CONFIG.budgets.initial.maximumWarning,
                maximumError: build?.budgets?.initial?.maximumError ?? DEFAULT_BUILD_CONFIG.budgets.initial.maximumError,
            },
            anyComponentStyle: {
                maximumWarning:
                    build?.budgets?.anyComponentStyle?.maximumWarning ?? DEFAULT_BUILD_CONFIG.budgets.anyComponentStyle.maximumWarning,
                maximumError:
                    build?.budgets?.anyComponentStyle?.maximumError ?? DEFAULT_BUILD_CONFIG.budgets.anyComponentStyle.maximumError,
            },
        },
    };
}
