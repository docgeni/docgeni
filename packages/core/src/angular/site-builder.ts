import { DocgeniContext } from '../docgeni.interface';
import { existsSync } from 'fs';
import { createRequire } from 'module';
import * as path from 'path';
import { toolkit } from '@docgeni/toolkit';
import { AngularCommandOptions, SiteProject } from './types';
import Handlebars from 'handlebars';
import { createNgSourceFile, ts } from '@docgeni/ngdoc';
import { ValidationError } from '../errors';
import { DocgeniStyleLanguage } from '../interfaces';
import semver from 'semver';
import { spawn } from 'child_process';
import { SITE_ASSETS_RELATIVE_PATH } from '../constants';
import { getNgModuleMetadataFromDefaultExport } from '../ast-utils';
import { NgSourceUpdater } from '../ng-source-updater';
import { resolveGeneratedSiteBuildOptions } from './site-build-config';
import { applySiteIndexHtmlBootstrap } from './site-index-html';
import { resolveDocgeniTheme } from '../theme-resolver';

interface CopyFile {
    from: string;
    to: string;
}

/** SSG / SSR 共用的服务端模板文件 */
const SITE_TEMPLATE_SERVER_FILES = ['**/main.server.ts', '**/app.config.server.ts', '**/app.routes.server.ts'];

/** 仅 SSR 需要的模板文件 */
const SITE_TEMPLATE_SSR_ONLY_FILES = ['**/server.ts'];

/** publicDir 中除默认 styles.scss 之外支持自动注册的额外全局样式入口 */
const PUBLIC_EXTRA_STYLE_FILES: CopyFile[] = [
    {
        from: 'styles.sass',
        to: 'src/styles.sass',
    },
    {
        from: 'styles.less',
        to: 'src/styles.less',
    },
    {
        from: 'styles.css',
        to: 'src/styles.css',
    },
];

const COPY_FILES: CopyFile[] = [
    {
        from: 'styles.scss',
        to: 'src/styles.scss',
    },
    ...PUBLIC_EXTRA_STYLE_FILES,
    {
        from: 'index.html',
        to: 'src/index.html',
    },
    {
        from: 'favicon.ico',
        to: 'src/favicon.ico',
    },
    {
        from: '.browserslistrc',
        to: '.browserslistrc',
    },
    {
        from: 'tsconfig.json',
        to: 'tsconfig.app.json',
    },
];

export class SiteBuilder {
    public ngVersion: string;
    public enableIvy: boolean;
    private publicDirPath: string;
    private srcAppDirPath: string;
    private siteProject: SiteProject;
    private outputRoots: string[] = [];
    private runningChild?: any;
    private runningExitPromise?: Promise<void>;
    private resolveRunningExit?: () => void;

    spawn = spawn;

    static create(docgeni: DocgeniContext) {
        return new SiteBuilder(docgeni);
    }

    constructor(private docgeni: DocgeniContext) {
        if (this.docgeni.config.publicDir) {
            this.publicDirPath = this.docgeni.paths.getAbsPath(this.docgeni.config.publicDir);
        }
        this.srcAppDirPath = this.docgeni.paths.getAbsPath('.docgeni/app');
    }

    public async build() {
        await this.detect();
        if (!this.docgeni.resolvedTheme || this.docgeni.resolvedTheme.specifier !== (this.docgeni.config.theme || 'default')) {
            this.docgeni.resolvedTheme = await resolveDocgeniTheme(this.docgeni);
        }
        if (this.siteProject) {
            this.docgeni.paths.setSitePaths(this.siteProject.root, this.siteProject.sourceRoot);
            await this.syncSiteProject();
            this.watchSiteProject();
        } else {
            await this.createSiteProject();
            await this.syncPublic();
            await this.prepareIndexHtml();
            await this.syncSrcApp();
            this.watchPublic();
            this.watchSrcApp();
        }
    }

    public async runNgCommand(cmdOptions: AngularCommandOptions) {
        const argv = this.parseCommandOptionsToArgs(cmdOptions);
        await this.execAngularCommand(this.docgeni.watch ? 'serve' : 'build', argv);
    }

    private async detect() {
        const angularJsonPath = this.docgeni.paths.getAbsPath('./angular.json');
        const angularCorePackageJsonPath = this.docgeni.paths.getAbsPath('./node_modules/@angular/core/package.json');

        if (await this.docgeni.host.exists(angularCorePackageJsonPath)) {
            const angularCorePackageJson = await this.docgeni.host.readJSON<{ version: string }>(angularCorePackageJsonPath);
            this.ngVersion = angularCorePackageJson.version;
        }

        if (this.docgeni.config.siteProjectName && (await this.docgeni.host.exists(angularJsonPath))) {
            const angularJson = await this.docgeni.host.readJSON<{ projects: Record<string, SiteProject> }>(angularJsonPath);
            const siteProject: SiteProject = angularJson.projects[this.docgeni.config.siteProjectName];
            if (siteProject) {
                siteProject.name = this.docgeni.config.siteProjectName;
                siteProject.custom = true;
                this.siteProject = siteProject;
                this.outputRoots = this.resolveAngularOutputRoots(
                    path.dirname(toolkit.path.getSystemPath(angularJsonPath)),
                    angularJsonPath,
                    siteProject,
                );
            }
        }

        this.enableIvy = this.ngVersion ? semver.gte(this.ngVersion, '9.0.0') : true;

        if (this.docgeni.config.siteProjectName && !this.siteProject) {
            throw new ValidationError(`site project name(${this.docgeni.config.siteProjectName}) is not exists`);
        }
    }

    private async createSiteProject(): Promise<void> {
        const sitePath = toolkit.path.resolve(this.docgeni.paths.cwd, this.docgeni.config.siteDir);
        const siteProject: SiteProject = {
            name: 'site',
            root: sitePath,
            sourceRoot: toolkit.path.resolve(sitePath, 'src'),
        };
        this.siteProject = siteProject;
        this.docgeni.paths.setSitePaths(sitePath, siteProject.sourceRoot);
        await this.copySiteTemplate(sitePath);
        await this.writeSiteAngularConfig();
        await this.syncTsconfig();
    }

    private getRenderMode() {
        return this.docgeni.config.renderMode || 'csr';
    }

    private getSiteTemplateCopyExclude(): string[] | undefined {
        const renderMode = this.getRenderMode();
        if (renderMode === 'csr') {
            return [...SITE_TEMPLATE_SERVER_FILES, ...SITE_TEMPLATE_SSR_ONLY_FILES];
        }
        if (renderMode === 'ssg') {
            return SITE_TEMPLATE_SSR_ONLY_FILES;
        }
        return undefined;
    }

    private async removeExcludedSiteTemplateFiles(sitePath: string, exclude: string[]) {
        if (!(await this.docgeni.host.exists(sitePath))) {
            return;
        }
        const files = await this.docgeni.host.getFiles(sitePath, { recursively: true });
        await Promise.all(
            files
                .filter((file) => toolkit.utils.matchGlob(file, exclude))
                .map((file) => this.docgeni.host.delete(toolkit.path.resolve(sitePath, file))),
        );
    }

    private async copySiteTemplate(sitePath: string) {
        const siteTemplatePath = toolkit.path.resolve(__dirname, '../site-template');
        const exclude = this.getSiteTemplateCopyExclude();
        if (exclude) {
            await this.removeExcludedSiteTemplateFiles(sitePath, exclude);
        }
        await this.docgeni.host.copy(siteTemplatePath, sitePath, exclude ? { exclude } : undefined);
        if (this.getRenderMode() !== 'csr') {
            await this.writeServerRoutesFile(sitePath);
        }
    }

    private async writeServerRoutesFile(sitePath: string) {
        const serverRoutesPath = toolkit.path.resolve(sitePath, 'src/app/app.routes.server.ts');
        if (!(await this.docgeni.host.exists(serverRoutesPath))) {
            return;
        }
        const content = await this.docgeni.host.readFile(serverRoutesPath);
        const wildcardRenderMode = this.getRenderMode() === 'ssr' ? 'Server' : 'Prerender';
        await this.docgeni.host.writeFile(
            serverRoutesPath,
            content.replace('RenderMode.__WILDCARD_RENDER_MODE__', `RenderMode.${wildcardRenderMode}`),
        );
    }

    private getSiteRenderModeOptions() {
        const renderMode = this.getRenderMode();
        return {
            renderMode,
            enableServer: renderMode === 'ssg' || renderMode === 'ssr',
            isSsg: renderMode === 'ssg',
            isSsr: renderMode === 'ssr',
            isCsr: renderMode === 'csr',
        };
    }

    private async writeSiteAngularConfig() {
        const renderModeOptions = this.getSiteRenderModeOptions();
        const angularJSONPath = toolkit.path.resolve(this.siteProject.root, './angular.json');
        const angularJSONContent = toolkit.template.compile('angular-json.hbs', {
            root: this.docgeni.config.siteDir,
            outputPath: toolkit.path.normalize(path.relative(this.docgeni.config.siteDir, this.docgeni.config.outputDir)),
            ...renderModeOptions,
        });
        const angularJson = JSON.parse(angularJSONContent);
        const build = angularJson.projects.site.architect.build;
        const buildOptions = await resolveGeneratedSiteBuildOptions(this.docgeni, this.siteProject.root);
        build.options.assets.push(...buildOptions.assets);
        const publicExtraStyles = await this.getPublicExtraStyles();
        const themeStyles = this.getResolvedThemeStyles();
        const styles = [...new Set([...(build.options.styles || []), ...publicExtraStyles, ...buildOptions.styles, ...themeStyles])];
        build.options.styles = styles;
        if (buildOptions.inlineStyleLanguage) {
            build.options.inlineStyleLanguage = buildOptions.inlineStyleLanguage;
        }
        await this.verifyLessPreprocessor(styles, buildOptions.inlineStyleLanguage);
        build.options.allowedCommonJsDependencies = buildOptions.allowedCommonJsDependencies;
        build.options.stylePreprocessorOptions = {
            includePaths: buildOptions.styleIncludePaths,
        };
        build.configurations.production.budgets = [
            {
                type: 'initial',
                maximumWarning: buildOptions.budgets.initial.maximumWarning,
                maximumError: buildOptions.budgets.initial.maximumError,
            },
            {
                type: 'anyComponentStyle',
                maximumWarning: buildOptions.budgets.anyComponentStyle.maximumWarning,
                maximumError: buildOptions.budgets.anyComponentStyle.maximumError,
            },
        ];
        await this.docgeni.host.writeFile(angularJSONPath, `${JSON.stringify(angularJson, null, 2)}\n`);
        this.outputRoots = this.resolveAngularOutputRoots(this.siteProject.root, angularJSONPath, angularJson.projects.site);
    }

    private resolveAngularOutputRoots(workspaceRoot: string, angularJsonPath: string, project: SiteProject): string[] {
        const options = (project as SiteProject & { architect?: { build?: { options?: { outputPath?: unknown } } } })?.architect?.build
            ?.options;
        const outputPath = options?.outputPath;
        if (!outputPath) {
            return [];
        }
        const roots: string[] = [];
        const addRoot = (value: string) => {
            const absPath = toolkit.path.resolve(workspaceRoot, value);
            if (!roots.includes(absPath)) {
                roots.push(absPath);
            }
        };
        if (typeof outputPath === 'string') {
            const basePath = toolkit.path.resolve(workspaceRoot, outputPath);
            addRoot(basePath);
            addRoot(toolkit.path.resolve(basePath, 'browser'));
        } else if (outputPath && typeof outputPath === 'object') {
            const { base, browser } = outputPath as { base?: string; browser?: string };
            if (base) {
                const basePath = toolkit.path.resolve(workspaceRoot, base);
                addRoot(basePath);
                if (browser) {
                    addRoot(toolkit.path.resolve(basePath, browser));
                } else {
                    addRoot(toolkit.path.resolve(basePath, 'browser'));
                }
            }
        }
        return roots;
    }

    private async syncTsconfig() {
        const tsPaths: { key: string; value: Handlebars.SafeString }[] = [];
        for (const lib of toolkit.utils.coerceArray(this.docgeni.config.libs || this.docgeni.config.lib || [])) {
            const prebuiltDir = lib.prebuiltDir ? toolkit.path.resolve(this.docgeni.paths.cwd, lib.prebuiltDir) : undefined;
            const libraryRootDir = prebuiltDir || toolkit.path.resolve(this.docgeni.paths.cwd, lib.rootDir);
            const packageJsonPath = prebuiltDir
                ? toolkit.path.resolve(prebuiltDir, 'package.json')
                : this.docgeni.paths.getAbsPath(`${lib.rootDir}/package.json`);
            if (!(await this.docgeni.host.exists(packageJsonPath))) {
                const location = prebuiltDir ? `prebuiltDir(${lib.prebuiltDir})` : `rootDir(${lib.rootDir})`;
                throw new ValidationError(
                    `Can't find package.json in ${lib.name} lib's ${location}, please check the configuration of ${prebuiltDir ? 'prebuiltDir' : 'rootDir'}`,
                );
            }
            const packageJson = await this.docgeni.host.readJSON<{ name: string }>(packageJsonPath);
            if (prebuiltDir) {
                const relPrebuiltDir = toolkit.path.relative(this.siteProject.root, prebuiltDir);
                tsPaths.push(
                    {
                        key: `${packageJson.name}/*`,
                        value: new Handlebars.SafeString(`"${relPrebuiltDir}/*"`),
                    },
                    {
                        key: packageJson.name,
                        value: new Handlebars.SafeString(`"${relPrebuiltDir}"`),
                    },
                );
            } else {
                const relRootDir = toolkit.path.relative(this.siteProject.root, libraryRootDir);
                tsPaths.push(
                    {
                        key: `${packageJson.name}/*`,
                        value: new Handlebars.SafeString(`"${relRootDir}/*"`),
                    },
                    {
                        key: packageJson.name,
                        value: new Handlebars.SafeString(`"${relRootDir}/index.ts","${relRootDir}/public-api.ts"`),
                    },
                );
            }
        }
        const { includes, excludes } = this.getLocalThemeTsconfigGlobs();
        const tsconfigAppJsonPath = toolkit.path.resolve(this.siteProject.root, './tsconfig.app.json');
        const tsconfigAppJsonContent = toolkit.template.compile('tsconfig-app-json.hbs', {
            paths: tsPaths,
            includes,
            excludes,
        });
        await this.docgeni.host.writeFile(tsconfigAppJsonPath, tsconfigAppJsonContent);
    }

    private getResolvedThemeStyles(): string[] {
        const styles = this.docgeni.resolvedTheme?.styles || [];
        return styles.map((stylePath) => toolkit.path.normalize(toolkit.path.relative(this.siteProject.root, stylePath)));
    }

    private async getPublicExtraStyles(): Promise<string[]> {
        if (!(await this.publicDirExists())) {
            return [];
        }
        const styles: string[] = [];
        for (const styleFile of PUBLIC_EXTRA_STYLE_FILES) {
            const fromPath = toolkit.path.resolve(this.publicDirPath, styleFile.from);
            if (await this.docgeni.host.pathExists(fromPath)) {
                styles.push(styleFile.to);
            }
        }
        return styles;
    }

    private async verifyLessPreprocessor(styles: string[], inlineStyleLanguage?: DocgeniStyleLanguage): Promise<void> {
        const needsLess = inlineStyleLanguage === 'less' || styles.some((style) => /\.less$/i.test(style));
        if (!needsLess) {
            return;
        }
        if (await this.isLessPackageInstalled()) {
            return;
        }
        throw new ValidationError(
            'Less stylesheets are configured, but the "less" package is not installed. Please install it first (e.g. npm install -D less).',
        );
    }

    private async isLessPackageInstalled(): Promise<boolean> {
        let currentDir = this.docgeni.paths.cwd;
        while (currentDir) {
            const lessPkgPath = toolkit.path.resolve(currentDir, 'node_modules/less/package.json');
            if (await this.docgeni.host.exists(lessPkgPath)) {
                return true;
            }
            const parentDir = path.posix.dirname(currentDir);
            if (!parentDir || parentDir === currentDir) {
                break;
            }
            currentDir = parentDir;
        }

        try {
            const sysCwd = toolkit.path.getSystemPath(this.docgeni.paths.cwd);
            if (!existsSync(sysCwd)) {
                return false;
            }
            const req = createRequire(path.join(sysCwd, 'package.json'));
            try {
                req.resolve('less/package.json', { paths: [sysCwd] });
                return true;
            } catch {
                // Also check @angular/build's own resolution scope (e.g. pnpm peer/hoisted dependencies)
                const angularBuildPkg = req.resolve('@angular/build/package.json', { paths: [sysCwd] });
                req.resolve('less/package.json', { paths: [path.dirname(angularBuildPkg)] });
                return true;
            }
        } catch {
            return false;
        }
    }

    private getLocalThemeTsconfigGlobs(): { includes: string[]; excludes: string[] } {
        const includes: string[] = [];
        const excludes: string[] = [];
        const chain = this.docgeni.resolvedTheme?.chain || [];
        for (const layer of chain) {
            if (layer.kind !== 'local' || !layer.entryPath) {
                continue;
            }
            const relToSourceRoot = toolkit.path.normalize(toolkit.path.relative(this.siteProject.sourceRoot, layer.entryPath));
            if (!relToSourceRoot.startsWith('..')) {
                continue;
            }
            if (layer.isSingleFile) {
                const relEntry = toolkit.path.normalize(toolkit.path.relative(this.siteProject.root, layer.entryPath));
                if (!includes.includes(relEntry)) {
                    includes.push(relEntry);
                }
            } else if (layer.rootDir) {
                const relRoot = toolkit.path.normalize(toolkit.path.relative(this.siteProject.root, layer.rootDir));
                const includeGlob = `${relRoot}/**/*.ts`;
                const excludeGlob = `${relRoot}/**/*.spec.ts`;
                if (!includes.includes(includeGlob)) {
                    includes.push(includeGlob);
                }
                if (!excludes.includes(excludeGlob)) {
                    excludes.push(excludeGlob);
                }
            }
        }
        return { includes, excludes };
    }

    private async ensureLocalThemeInTsconfig() {
        const { includes, excludes } = this.getLocalThemeTsconfigGlobs();
        if (includes.length === 0 && excludes.length === 0) {
            return;
        }
        const tsconfigAppJsonPath = toolkit.path.resolve(this.siteProject.root, './tsconfig.app.json');
        if (!(await this.docgeni.host.pathExists(tsconfigAppJsonPath))) {
            return;
        }
        const rawText = await this.docgeni.host.readFile(tsconfigAppJsonPath);
        const parsed = ts.parseConfigFileTextToJson(tsconfigAppJsonPath, rawText);
        if (parsed.error || !parsed.config || typeof parsed.config !== 'object') {
            return;
        }
        const config = parsed.config as { include?: string[]; exclude?: string[] };
        const currentInclude = Array.isArray(config.include) ? [...config.include] : [];
        const currentExclude = Array.isArray(config.exclude) ? [...config.exclude] : [];
        let changed = false;
        for (const item of includes) {
            if (!currentInclude.includes(item)) {
                currentInclude.push(item);
                changed = true;
            }
        }
        for (const item of excludes) {
            if (!currentExclude.includes(item)) {
                currentExclude.push(item);
                changed = true;
            }
        }
        if (changed) {
            if (currentInclude.length > 0) {
                config.include = currentInclude;
            }
            if (currentExclude.length > 0) {
                config.exclude = currentExclude;
            }
            await this.docgeni.host.writeFile(tsconfigAppJsonPath, `${JSON.stringify(config, null, 2)}\n`);
        }
    }

    private async publicDirExists() {
        if (this.publicDirPath) {
            const result = await this.docgeni.host.exists(this.publicDirPath);
            return result;
        }
        return false;
    }

    private async srcAppDirExists() {
        if (this.srcAppDirPath) {
            const result = await this.docgeni.host.exists(this.srcAppDirPath);
            return result;
        }
        return false;
    }

    private async syncPublic() {
        if (await this.publicDirExists()) {
            const assetsPath = toolkit.path.resolve(this.publicDirPath, `assets`);
            if (await this.docgeni.host.pathExists(assetsPath)) {
                await this.docgeni.host.copy(assetsPath, toolkit.path.resolve(this.siteProject.sourceRoot, 'assets'));
            }
            for (const copyFile of COPY_FILES) {
                const fromPath = toolkit.path.resolve(this.publicDirPath, copyFile.from);
                if (await this.docgeni.host.pathExists(fromPath)) {
                    await this.docgeni.host.copy(fromPath, toolkit.path.resolve(this.siteProject.root, copyFile.to));
                }
            }
            await this.ensureLocalThemeInTsconfig();
            this.updateShareExampleBundleJson(this.publicDirPath);
        }
    }

    private async prepareIndexHtml() {
        const indexPath = toolkit.path.resolve(this.siteProject.root, 'src/index.html');
        if (!(await this.docgeni.host.pathExists(indexPath))) {
            return;
        }
        const html = await this.docgeni.host.readFile(indexPath);
        const prepared = applySiteIndexHtmlBootstrap(html, this.docgeni.config);
        if (prepared !== html) {
            await this.docgeni.host.writeFile(indexPath, prepared);
        }
    }

    private async syncSrcApp() {
        if (await this.srcAppDirExists()) {
            await this.docgeni.host.copy(this.srcAppDirPath, toolkit.path.resolve(this.siteProject.sourceRoot, 'app'));
            await this.buildAppConfig();
        }
    }

    private async watchSrcApp() {
        if (this.docgeni.watch && (await this.srcAppDirExists())) {
            this.docgeni.host.watchAggregated(this.srcAppDirPath).subscribe(async (events) => {
                for (const event of events) {
                    const distPath = event.path.replace(this.srcAppDirPath, toolkit.path.resolve(this.siteProject.sourceRoot, 'app'));
                    if (event.type === toolkit.fs.HostWatchEventType.Deleted) {
                        await this.docgeni.host.delete(distPath);
                    } else {
                        await this.docgeni.host.copy(event.path, distPath);
                    }
                    if (event.path.includes(toolkit.path.resolve(this.srcAppDirPath, 'module.ts'))) {
                        this.buildAppConfig();
                    }
                }
            });
        }
    }

    private async buildAppConfig() {
        const modulePath = toolkit.path.resolve(this.srcAppDirPath, './module.ts');
        if (!(await this.docgeni.host.pathExists(modulePath))) {
            return;
        }

        const siteTemplateAppConfigPath = toolkit.path.resolve(__dirname, '../site-template/src/app/app.config.ts');
        const templateText = await this.docgeni.host.readFile(siteTemplateAppConfigPath);
        const templateSourceFile = createNgSourceFile(siteTemplateAppConfigPath, templateText);

        const moduleText = await this.docgeni.host.readFile(modulePath);
        const moduleSourceFile = createNgSourceFile(modulePath, moduleText);
        const moduleMetadata = getNgModuleMetadataFromDefaultExport(moduleSourceFile);
        if (!moduleSourceFile.getDefaultExportNode()) {
            return;
        }

        const updater = new NgSourceUpdater(templateSourceFile);
        updater.insertImports(moduleSourceFile.getImportStructures());
        updater.insertProviders(moduleMetadata.imports, 'imports');
        updater.insertProviders(moduleMetadata.providers, 'providers');

        await this.docgeni.host.writeFile(toolkit.path.resolve(this.siteProject.sourceRoot, './app/app.config.ts'), updater.update());
    }

    private async watchPublic() {
        if (this.docgeni.watch && (await this.publicDirExists())) {
            const assetsPath = toolkit.path.resolve(this.publicDirPath, 'assets');

            const fromToMap = new Map<string, string>();
            const publicExtraStylePaths = new Set<string>(
                PUBLIC_EXTRA_STYLE_FILES.map((styleFile) => toolkit.path.resolve(this.publicDirPath, styleFile.from)),
            );
            const watchFilePaths: string[] = [];
            COPY_FILES.forEach((copyFile) => {
                const fromPath = toolkit.path.resolve(this.publicDirPath, copyFile.from);
                const toPath = toolkit.path.resolve(this.siteProject.root, copyFile.to);
                fromToMap.set(fromPath, toPath);
                watchFilePaths.push(fromPath);
            });
            this.docgeni.host.watchAggregated([assetsPath, ...watchFilePaths]).subscribe(async (events) => {
                let shouldUpdateAngularConfig = false;
                for (const event of events) {
                    let distPath: string;
                    if (fromToMap.get(event.path)) {
                        distPath = fromToMap.get(event.path);
                    } else {
                        distPath = toolkit.path.resolve(this.siteProject.sourceRoot, toolkit.path.relative(this.publicDirPath, event.path));
                    }
                    if (event.type === toolkit.fs.HostWatchEventType.Deleted) {
                        await this.docgeni.host.delete(distPath);
                    } else {
                        await this.docgeni.host.copy(event.path, distPath);
                    }
                    if (event.path === toolkit.path.resolve(this.publicDirPath, 'tsconfig.json')) {
                        await this.ensureLocalThemeInTsconfig();
                    }
                    if (event.path === toolkit.path.resolve(this.publicDirPath, 'index.html')) {
                        await this.prepareIndexHtml();
                    }
                    if (
                        publicExtraStylePaths.has(event.path) &&
                        (event.type === toolkit.fs.HostWatchEventType.Created || event.type === toolkit.fs.HostWatchEventType.Deleted)
                    ) {
                        shouldUpdateAngularConfig = true;
                    }
                }
                if (shouldUpdateAngularConfig) {
                    await this.writeSiteAngularConfig();
                }
                const isStackBlitzDir = events.some(
                    (event) => !toolkit.path.relative(toolkit.path.resolve(assetsPath, 'stack-blitz'), event.path).startsWith('..'),
                );
                if (isStackBlitzDir) {
                    this.updateShareExampleBundleJson(this.publicDirPath);
                }
            });
        }
    }

    private async syncSiteProject() {
        this.updateShareExampleBundleJson(toolkit.path.resolve(this.docgeni.paths.absSitePath, 'src'));
    }

    private async watchSiteProject() {
        if (this.docgeni.watch) {
            const sourceRoot = toolkit.path.resolve(this.docgeni.paths.absSitePath, 'src');
            const assetsPath = toolkit.path.resolve(sourceRoot, 'assets');
            this.docgeni.host.watchAggregated([`${assetsPath}/stack-blitz`]).subscribe(async (events) => {
                const isStackBlitzDir = events.some((event) => !event.path.endsWith('stack-blitz/bundle.json'));
                if (isStackBlitzDir) {
                    this.updateShareExampleBundleJson(sourceRoot);
                }
            });
        }
    }

    private execAngularCommand(command: string, args: Array<string> = []): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                const commandArgs = [command, this.siteProject.name, ...args];
                const commandCwd = this.siteProject.custom ? undefined : toolkit.path.getSystemPath(this.docgeni.paths.absSitePath);
                this.docgeni.logger.fancy(`\nStart run ${toolkit.print.colors.blueBright(`ng ${commandArgs.join(' ')}`)} for site...`);
                const child = this.spawn('ng', commandArgs, {
                    stdio: 'inherit',
                    cwd: commandCwd,
                    shell: process.platform === 'win32', // 仅在当前运行环境为 Windows 时，才使用 shell
                });
                this.runningChild = child;
                let settled = false;
                this.runningExitPromise = new Promise<void>((resolveExit) => {
                    this.resolveRunningExit = resolveExit;
                });
                const markExited = () => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    if (this.runningChild === child) {
                        this.runningChild = undefined;
                        this.runningExitPromise = undefined;
                        this.resolveRunningExit?.();
                        this.resolveRunningExit = undefined;
                    }
                };
                child.on('data', (data) => {
                    this.docgeni.logger.info(data);
                });
                child.on('error', (error) => {
                    markExited();
                    this.docgeni.logger.error(error);
                    reject(error);
                });
                child.on('exit', (code, signal) => {
                    markExited();
                    if (code) {
                        reject(new Error(`Child exited with code ${code}`));
                        return;
                    }
                    if (signal) {
                        reject(new Error(`Child was killed with signal ${signal}`));
                        return;
                    }
                    resolve();
                });
            } catch (error) {
                this.docgeni.logger.error(error);
                reject(error);
            }
        });
    }

    /** Terminate the running Angular command and wait until its process exits. */
    public async stopNgCommand(): Promise<void> {
        const child = this.runningChild;
        const exitPromise = this.runningExitPromise;
        if (!child || !exitPromise) {
            return;
        }
        if (typeof child.kill !== 'function') {
            return;
        }
        try {
            child.kill();
        } catch {
            return;
        }
        await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
                try {
                    child.kill('SIGKILL');
                } catch {
                    // Ignore errors when the process already exited.
                }
                resolve();
            }, 5000);
            exitPromise.then(() => {
                clearTimeout(timer);
                resolve();
            });
        });
    }

    /**
     * Search index files are generated after the generated site inputs are ready and may finish while
     * `ng build` is running. Ensure they are present in the build output even if Angular copied assets earlier.
     */
    public async syncDeferredContentAssetsToOutput() {
        const assetsContentPath = this.docgeni.paths.absSiteAssetsContentPath;
        if (!assetsContentPath || !this.outputRoots.length) {
            return;
        }
        const localeKeys = (this.docgeni.config.locales || []).map((locale) => locale.key);
        if (!localeKeys.length && this.docgeni.config.defaultLocale) {
            localeKeys.push(this.docgeni.config.defaultLocale);
        }
        const files: string[] = [];
        for (const localeKey of localeKeys) {
            const fileName = `search-index-${localeKey}.json`;
            if (await this.docgeni.host.pathExists(toolkit.path.resolve(assetsContentPath, fileName))) {
                files.push(fileName);
            }
        }
        if (!files.length) {
            return;
        }
        for (const outputRoot of this.outputRoots) {
            const outputRootExists =
                (await this.docgeni.host.pathExists(toolkit.path.resolve(outputRoot, 'index.html'))) ||
                (await this.docgeni.host.pathExists(toolkit.path.resolve(outputRoot, 'index.csr.html')));
            if (!outputRootExists) {
                continue;
            }
            for (const file of files) {
                await this.docgeni.host.writeFile(
                    toolkit.path.resolve(toolkit.path.resolve(outputRoot, 'assets/content'), file),
                    await this.docgeni.host.readFile(toolkit.path.resolve(assetsContentPath, file)),
                );
            }
        }
    }

    public async emitStaticNotFoundPage() {
        if (this.getRenderMode() === 'ssr') {
            return;
        }
        const outputRoot = toolkit.path.resolve(this.docgeni.paths.cwd, this.docgeni.config.outputDir);
        const notFoundHtml = toolkit.path.resolve(outputRoot, '404/index.html');
        const csrShellHtml = toolkit.path.resolve(outputRoot, 'index.csr.html');
        const indexHtml = toolkit.path.resolve(outputRoot, 'index.html');
        let sourcePath: ReturnType<typeof toolkit.path.resolve> | undefined;
        if (await this.docgeni.host.pathExists(notFoundHtml)) {
            sourcePath = notFoundHtml;
        } else if (await this.docgeni.host.pathExists(csrShellHtml)) {
            sourcePath = csrShellHtml;
        } else if (this.getRenderMode() === 'csr' && (await this.docgeni.host.pathExists(indexHtml))) {
            sourcePath = indexHtml;
        }
        if (!sourcePath) {
            return;
        }
        const content = await this.docgeni.host.readFile(sourcePath);
        await this.docgeni.host.writeFile(toolkit.path.resolve(outputRoot, '404.html'), content);
    }

    private parseCommandOptionsToArgs(cmdOptions: AngularCommandOptions) {
        return Object.keys(cmdOptions)
            .filter((key) => {
                return !toolkit.utils.isUndefinedOrNull(cmdOptions[key]);
            })
            .reduce((result, key) => {
                return [...result, `--${key}`, cmdOptions[key]];
            }, []);
    }

    private async updateShareExampleBundleJson(sitePath: string) {
        const sharedExampleDir = toolkit.path.resolve(toolkit.path.resolve(sitePath, 'assets'), 'stack-blitz');
        if (!(await this.docgeni.host.exists(sharedExampleDir))) {
            await this.docgeni.host.writeFile(
                toolkit.path.resolve(this.siteProject.root, `${SITE_ASSETS_RELATIVE_PATH}/stack-blitz/bundle.json`),
                `[]`,
            );
            return;
        }
        const files = await this.docgeni.host.getFiles(sharedExampleDir, { recursively: true });
        const list = [];
        for (const file of files) {
            if (file === 'bundle.json') {
                continue;
            }
            list.push({ path: file, content: await this.docgeni.host.readFile(toolkit.path.resolve(sharedExampleDir, file)) });
        }
        const content = JSON.stringify(list);
        await this.docgeni.host.writeFile(
            toolkit.path.resolve(this.docgeni.paths.absSitePath, `${SITE_ASSETS_RELATIVE_PATH}/stack-blitz/bundle.json`),
            content,
        );
    }
}
