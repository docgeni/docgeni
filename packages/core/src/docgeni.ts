import { virtualFs, getSystemPath } from '@angular-devkit/core';
import { SyncHook, AsyncSeriesHook } from 'tapable';
import { Plugin } from './plugins';
import { DocgeniConfig, DocgeniThemeConfig, DocItem, Locale } from './interfaces';
import path from 'path';
import { toolkit, fs, debug } from '@docgeni/toolkit';

import { DocgeniContext, DocgeniHooks, DocgeniOptions } from './docgeni.interface';
import { ALLOWED_STYLE_LANGUAGES, DEFAULT_CONFIG, normalizeBuildConfig } from './defaults';
import { assertServerRoutesConfig } from './angular/server-routes';
import {
    isDocgeniLayout,
    isDocgeniSearchProvider,
    isDocgeniSocialLink,
    isDocgeniTocLevels,
    isDocItemToc,
    normalizeThemeConfig,
} from './theme-config';
import {
    getBuiltinThemeDefaults,
    isBuiltinTheme,
    ResolvedDocgeniTheme,
    resolveBuiltinThemeSync,
    resolveDocgeniTheme,
} from './theme-resolver';
import { DocgeniPaths } from './docgeni-paths';
import { ValidationError } from './errors';
import { DocsBuilder, DocSourceFile, LibrariesBuilder, NavsBuilder } from './builders';
import { DocgeniProgress } from './progress';
import { DocgeniCompilationImpl } from './compilation';
import { CompilationIncrement, DocgeniCompilation, LibraryBuilder, LibraryComponent } from './types';
import { Markdown } from './markdown';
import { OpenApiBuilder } from './openapi/builder';

export class Docgeni implements DocgeniContext {
    watch: boolean;
    only: string[];
    paths: DocgeniPaths;
    config: DocgeniConfig;
    resolvedTheme?: ResolvedDocgeniTheme;
    enableIvy: boolean;
    public docsBuilder: DocsBuilder = new DocsBuilder(this);
    public librariesBuilder: LibrariesBuilder = new LibrariesBuilder(this);
    public navsBuilder: NavsBuilder = new NavsBuilder(this);
    public openApiBuilder: OpenApiBuilder = new OpenApiBuilder(this);
    public fs: virtualFs.Host;
    public host: fs.DocgeniFsHost;
    public version: string;
    private options: DocgeniOptions;
    private rawInputConfig: DocgeniConfig;
    private presets: string[];
    private plugins: string[];
    private initialPlugins: Plugin[] = [];
    private progress = new DocgeniProgress(this);
    private compilation: DocgeniCompilationImpl;
    hooks: DocgeniHooks = Docgeni.createHooks();

    static createHooks(): DocgeniHooks {
        return {
            beforeRun: new AsyncSeriesHook([]),
            run: new AsyncSeriesHook([]),
            done: new AsyncSeriesHook([]),
            contentReady: new SyncHook([]),
            contentReadyFailed: new AsyncSeriesHook([]),
            searchIndexEmitSucceed: new SyncHook([]),
            docBuild: new SyncHook<DocSourceFile>(['docSourceFile']),
            docBuildSucceed: new SyncHook<DocSourceFile>(['docSourceFile']),
            docsBuild: new SyncHook<DocsBuilder, DocSourceFile[]>(['docsBuilder', 'docs']),
            docsBuildSucceed: new SyncHook<DocsBuilder, DocSourceFile[]>(['docsBuilder', 'docs']),
            componentBuild: new SyncHook<LibraryComponent>(['component']),
            componentBuildSucceed: new SyncHook<LibraryComponent>(['component']),
            libraryBuild: new SyncHook<LibraryBuilder, LibraryComponent[]>(['libraryBuilder', 'components']),
            libraryBuildSucceed: new SyncHook<LibraryBuilder, LibraryComponent[]>(['libraryBuilder', 'components']),
            compilation: new SyncHook<DocgeniCompilation>(['compilation', 'compilationIncrement']),
            emit: new AsyncSeriesHook<void>([]),
            navsEmitSucceed: new SyncHook<NavsBuilder, Record<string, DocItem[]>>(['navsBuilder', 'config']),
        };
    }

    logger = toolkit.print;

    constructor(options: DocgeniOptions) {
        this.options = options;
        this.rawInputConfig = options.config || {};
        this.config = this.normalizeConfig(options.config);
        this.paths = new DocgeniPaths(options.cwd || process.cwd(), this.config.docsDir, this.config.outputDir);
        this.watch = options.watch || false;
        this.only = options.only || [];
        this.presets = options.presets || [];
        this.fs = new fs.DocgeniScopedHost(new fs.DocgeniNodeJsAsyncHost(), this.paths.cwd);
        this.host = options.host || fs.createDocgeniFsHost(this.fs);
        this.plugins = options.plugins || [
            require.resolve('./plugins/markdown'),
            require.resolve('./plugins/config'),
            require.resolve('./angular/site-plugin'),
            require.resolve('./plugins/built-in-component/plugin'),
            require.resolve('./plugins/sitemap'),
        ];
        this.version = options.version;

        this.initialize();
    }

    async compile(increment?: CompilationIncrement) {
        if (this.compilation.finished) {
            this.compilation = this.createCompilation(increment);
            await this.compilation.run();
        } else {
            this.logger.warn(`latest compilation is not finished, it trigger recompile by increment.`);
        }
    }

    private createCompilation(increment?: CompilationIncrement) {
        const compilation = new DocgeniCompilationImpl(this, increment);
        this.hooks.compilation.call(compilation);
        return compilation;
    }

    async run() {
        try {
            await this.resolveTheme();
            await this.hooks.beforeRun.promise();
            await this.verifyConfig();
            await this.clearAndEnsureDirs();
            await this.hooks.run.promise();
            debug(`docgeni running, cwd: ${this.paths.cwd}`, 'core');
            this.compilation = this.createCompilation();
            await this.compilation.run();

            await this.hooks.done.promise();
        } catch (error) {
            if (error instanceof ValidationError) {
                this.logger.error(`Validate Error: ${error.message}`);
            } else {
                throw error;
            }
            process.exit(0);
        }
    }

    public async resolveTheme(): Promise<ResolvedDocgeniTheme> {
        const resolved = await resolveDocgeniTheme(this);
        this.resolvedTheme = resolved;
        this.applyThemeConfigDefaults(this.config, this.rawInputConfig, resolved.defaults);
        return resolved;
    }

    private async clearAndEnsureDirs() {
        // clear docs content dist dir
        await toolkit.fs.remove(this.paths.absSiteContentPath);
        // clear assets content dist dir
        await toolkit.fs.remove(this.paths.absSiteAssetsContentPath);
        // ensure docs content dist dir and assets content dist dir
        await toolkit.fs.ensureDir(this.paths.absSiteContentPath);
        await toolkit.fs.ensureDir(this.paths.absSiteAssetsContentPath);
    }

    private initialize() {
        this.loadPresets();
        this.loadPlugins();
        this.initialPlugins.forEach((plugin) => {
            plugin.apply(this);
        });
        toolkit.initialize({
            baseDir: __dirname,
        });
        Markdown.initializeConfig(this.config.markdown);
        if (this.options.progress) {
            this.progress.initialize();
        }
    }

    public async verifyConfig() {
        if (!['full', 'lite'].includes(this.config.mode)) {
            throw new ValidationError(`mode must be full or lite, current is ${this.config.mode}`);
        }

        this.validateThemeConfig(this.config.themeConfig);
        this.validateLocales(this.config.locales);

        if (!['csr', 'ssg', 'ssr'].includes(this.config.renderMode!)) {
            throw new ValidationError(`renderMode must be csr, ssg or ssr, current is ${this.config.renderMode}`);
        }
        assertServerRoutesConfig(this.config.renderMode, this.config.serverRoutes);

        if (
            this.config.build?.inlineStyleLanguage !== undefined &&
            !ALLOWED_STYLE_LANGUAGES.includes(this.config.build.inlineStyleLanguage)
        ) {
            throw new ValidationError(
                `build.inlineStyleLanguage must be ${ALLOWED_STYLE_LANGUAGES.join(', ')}, current is ${this.config.build.inlineStyleLanguage}`,
            );
        }

        await this.resolveTheme();

        if (this.config.docsDir) {
            const absDocsPath = toolkit.path.resolve(this.paths.cwd, this.config.docsDir);
            const docsDosExists = await this.host.pathExists(absDocsPath);
            if (!docsDosExists) {
                throw new ValidationError(`docs dir(${this.config.docsDir}) has not exists, full path: ${getSystemPath(absDocsPath)}`);
            }
        }

        const defaultLocaleObj = this.config.locales.find((item) => {
            return item.key === this.config.defaultLocale;
        });
        if (!defaultLocaleObj) {
            throw new ValidationError(`default locale(${this.config.defaultLocale}) is not in locales`);
        }
    }

    private normalizeConfig(inputConfig: DocgeniConfig) {
        const config = { ...DEFAULT_CONFIG, ...inputConfig };
        config.defaultLocale = config.defaultLocale || DEFAULT_CONFIG.defaultLocale;
        config.mode = config.mode || DEFAULT_CONFIG.mode;
        if (inputConfig?.theme !== undefined && (typeof inputConfig.theme !== 'string' || !inputConfig.theme.trim())) {
            throw new ValidationError(`theme must be a non-empty string, current is ${String(inputConfig.theme)}`);
        }
        config.theme = inputConfig?.theme?.trim() || DEFAULT_CONFIG.theme;
        if (isBuiltinTheme(config.theme)) {
            this.resolvedTheme = resolveBuiltinThemeSync(config.theme);
        }
        this.validateThemeConfig(inputConfig?.themeConfig);
        if (inputConfig?.tocLevels !== undefined && !isDocgeniTocLevels(inputConfig.tocLevels)) {
            throw new ValidationError(
                `tocLevels must be a [min, max] heading level pair between 1 and 6, current is ${JSON.stringify(inputConfig.tocLevels)}`,
            );
        }
        this.validateLocales(inputConfig?.locales);
        const appearance = inputConfig?.appearance ?? inputConfig?.switchTheme ?? DEFAULT_CONFIG.appearance;
        config.appearance = appearance;
        config.switchTheme = appearance;
        this.applyThemeConfigDefaults(config, inputConfig, getBuiltinThemeDefaults(config.theme));
        config.renderMode = config.renderMode || DEFAULT_CONFIG.renderMode;
        config.build = normalizeBuildConfig(inputConfig?.build);
        // set locales from defaultLocale
        if (!config.locales || toolkit.utils.isEmpty(config.locales)) {
            config.locales = [
                {
                    name: config.defaultLocale,
                    key: config.defaultLocale,
                },
            ];
        }
        if (config.lib !== undefined && config.libs !== undefined) {
            throw new ValidationError('Configure either "lib" or "libs", not both');
        }
        const libraries = config.lib !== undefined ? config.lib : config.libs;
        config.libs = toolkit.utils.coerceArray(libraries || []);
        if (config.lib !== undefined) {
            config.lib = config.libs;
        }

        if (!config.navs) {
            config.navs = [];
        }
        return config;
    }

    private validateThemeConfig(themeConfig: DocgeniThemeConfig | undefined, prefix = 'themeConfig') {
        if (themeConfig?.layout !== undefined && !isDocgeniLayout(themeConfig.layout)) {
            throw new ValidationError(`${prefix}.layout must be sidebar or site, current is ${themeConfig.layout}`);
        }
        this.validateThemeNavbarConfig(themeConfig?.navbar, `${prefix}.navbar`);
        if (themeConfig?.toc !== undefined && !isDocItemToc(themeConfig.toc)) {
            throw new ValidationError(`${prefix}.toc must be content, menu, hidden or false, current is ${themeConfig.toc}`);
        }
        if (themeConfig?.tocLevels !== undefined && !isDocgeniTocLevels(themeConfig.tocLevels)) {
            throw new ValidationError(
                `${prefix}.tocLevels must be a [min, max] heading level pair between 1 and 6, current is ${JSON.stringify(themeConfig.tocLevels)}`,
            );
        }
        if (themeConfig?.socialLinks !== undefined) {
            if (!Array.isArray(themeConfig.socialLinks)) {
                throw new ValidationError(`${prefix}.socialLinks must be an array, current is ${JSON.stringify(themeConfig.socialLinks)}`);
            }
            themeConfig.socialLinks.forEach((socialLink, index) => {
                if (!isDocgeniSocialLink(socialLink)) {
                    throw new ValidationError(
                        `${prefix}.socialLinks[${index}] must be an object with icon (string or { svg }) and non-empty link, current is ${JSON.stringify(socialLink)}`,
                    );
                }
            });
        }
        if (themeConfig?.search?.disable !== undefined && typeof themeConfig.search.disable !== 'boolean') {
            throw new ValidationError(`${prefix}.search.disable must be a boolean, current is ${themeConfig.search.disable}`);
        }
        if (themeConfig?.search?.provider !== undefined && !isDocgeniSearchProvider(themeConfig.search.provider)) {
            throw new ValidationError(`${prefix}.search.provider must be local or algolia, current is ${themeConfig.search.provider}`);
        }
    }

    private validateLocales(locales?: Locale[]) {
        (locales || []).forEach((locale) => {
            if (!locale || typeof locale.key !== 'string' || !locale.key.trim()) {
                throw new ValidationError(`locale.key must be a non-empty string, current is ${String(locale?.key)}`);
            }
            if (locale.lang !== undefined && (typeof locale.lang !== 'string' || !locale.lang.trim())) {
                throw new ValidationError(`locales.${locale.key}.lang must be a non-empty string, current is ${String(locale.lang)}`);
            }
            if (locale.dir !== undefined && locale.dir !== 'ltr' && locale.dir !== 'rtl') {
                throw new ValidationError(`locales.${locale.key}.dir must be ltr or rtl, current is ${String(locale.dir)}`);
            }
            if (locale.title !== undefined && typeof locale.title !== 'string') {
                throw new ValidationError(`locales.${locale.key}.title must be a string, current is ${String(locale.title)}`);
            }
            if (locale.description !== undefined && typeof locale.description !== 'string') {
                throw new ValidationError(`locales.${locale.key}.description must be a string, current is ${String(locale.description)}`);
            }
            if (locale.titleTemplate !== undefined && locale.titleTemplate !== false && typeof locale.titleTemplate !== 'string') {
                throw new ValidationError(
                    `locales.${locale.key}.titleTemplate must be a string or false, current is ${String(locale.titleTemplate)}`,
                );
            }
            this.validateThemeConfig(locale.themeConfig, `locales.${locale.key}.themeConfig`);
        });
    }

    private validateThemeNavbarConfig(navbar: unknown, prefix = 'themeConfig.navbar') {
        if (navbar === undefined || typeof navbar === 'boolean') {
            return;
        }
        if (navbar === null || typeof navbar !== 'object' || Array.isArray(navbar)) {
            throw new ValidationError(`${prefix} must be a boolean or an object, current is ${String(navbar)}`);
        }
        const navbarObj = navbar as Record<string, unknown>;
        if (navbarObj.nav !== undefined && typeof navbarObj.nav !== 'boolean') {
            throw new ValidationError(`${prefix}.nav must be a boolean, current is ${navbarObj.nav}`);
        }
        if (navbarObj.actions !== undefined && typeof navbarObj.actions !== 'boolean') {
            throw new ValidationError(`${prefix}.actions must be a boolean, current is ${navbarObj.actions}`);
        }
    }

    private applyThemeConfigDefaults(
        config: DocgeniConfig,
        inputConfig: DocgeniConfig | undefined,
        themeDefaults?: Partial<DocgeniConfig['themeConfig']>,
    ) {
        config.themeConfig = normalizeThemeConfig(
            {
                ...config,
                themeConfig: inputConfig?.themeConfig,
                toc: inputConfig?.themeConfig?.toc ?? inputConfig?.toc,
                tocLevels: inputConfig?.themeConfig?.tocLevels ?? inputConfig?.tocLevels,
                footer: inputConfig?.themeConfig?.footer ?? inputConfig?.footer,
            },
            {
                themeDefaults,
                explicitMode: inputConfig?.mode !== undefined,
            },
        );
        config.toc = config.themeConfig.toc;
        if (config.themeConfig.footer !== undefined) {
            config.footer = config.themeConfig.footer;
        } else {
            delete config.footer;
        }
    }

    public getAbsPath(absOrRelativePath: string) {
        return path.resolve(this.paths.cwd, absOrRelativePath);
    }

    private loadPresets() {
        this.presets.forEach((preset) => {
            const result = require(preset);
            result(this);
        });
    }

    private loadPlugins() {
        this.plugins.map((name) => {
            try {
                const pluginCtor = require(name);
                if (pluginCtor) {
                    this.initialPlugins.push(pluginCtor.default ? new pluginCtor.default() : new pluginCtor());
                } else {
                    throw new Error(`plugin ${name} is not found`);
                }
            } catch (error) {
                throw new Error(`plugin ${name} is not found`);
            }
        });
    }
}
