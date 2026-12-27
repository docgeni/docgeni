import { DocgeniBuildAsset, DocgeniBuildConfig, DocgeniConfig, DocgeniStyleLanguage } from './interfaces';

export const ALLOWED_STYLE_LANGUAGES: readonly DocgeniStyleLanguage[] = ['css', 'scss', 'sass', 'less'];

export interface NormalizedDocgeniBuildConfig {
    assets: DocgeniBuildAsset[];
    styles: string[];
    styleIncludePaths: string[];
    inlineStyleLanguage?: DocgeniStyleLanguage;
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
    styles: [],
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
    const normalized: NormalizedDocgeniBuildConfig = {
        assets: build?.assets ?? DEFAULT_BUILD_CONFIG.assets,
        styles: build?.styles ?? DEFAULT_BUILD_CONFIG.styles,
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
    if (build?.inlineStyleLanguage !== undefined) {
        normalized.inlineStyleLanguage = build.inlineStyleLanguage;
    }
    return normalized;
}
