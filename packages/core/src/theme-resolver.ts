import * as fs from 'fs';
import { createRequire } from 'module';
import * as systemPath from 'path';
import { ts } from '@docgeni/ngdoc';
import { toolkit, fs as toolkitFs } from '@docgeni/toolkit';
import { DocgeniContext } from './docgeni.interface';
import { ValidationError } from './errors';
import {
    DocgeniBuiltinTheme,
    DocgeniSearchConfig,
    DocgeniSocialLink,
    DocgeniThemeConfig,
    DocgeniThemeNavbarObjectConfig,
    DocgeniTocLevels,
    DocItemToc,
} from './interfaces';
import {
    isDocgeniLayout,
    isDocgeniSearchProvider,
    isDocgeniSocialLink,
    isDocgeniSocialLinks,
    isDocgeniTocLevels,
    isDocItemToc,
    normalizeThemeNavbarInput,
} from './theme-config';

export const BUILTIN_THEME_NAMES: readonly DocgeniBuiltinTheme[] = ['default', 'angular', 'vue', 'react', 'ai'];

const ALLOWED_THEME_KEYS = new Set(['name', 'extends', 'themeConfig', 'layout', 'outlets', 'providers', 'styles']);
const ALLOWED_OUTLET_KEYS = new Set(['navbar', 'sidebar', 'toc', 'footer', 'home', 'docPage', 'componentPage']);
const ALLOWED_THEME_CONFIG_KEYS = new Set(['layout', 'navbar', 'toc', 'tocLevels', 'footer', 'search', 'socialLinks']);
const ALLOWED_NAVBAR_KEYS = new Set(['nav', 'actions']);
const ALLOWED_SEARCH_KEYS = new Set(['disable', 'provider']);

const ENTRY_EXTENSIONS = ['.ts', '.mts', '.js', '.mjs'];
const DIRECTORY_ENTRY_FILES = ['index.ts', 'index.mts', 'index.js', 'index.mjs'];
const CONVENTION_STYLE_FILES = ['styles.scss', 'styles.less', 'styles.sass', 'styles.css'];

export type DocgeniThemeKind = 'builtin' | 'local' | 'package';

export interface ResolvedDocgeniThemeLayer {
    /** Original specifier as configured or extended */
    specifier: string;
    /** Theme source kind */
    kind: DocgeniThemeKind;
    /** Theme identifier name */
    name: string;
    /** Absolute entry file path for local or package themes */
    entryPath?: string;
    /** Package name/subpath for npm package themes */
    packageImportSpecifier?: string;
    /** Root directory of the theme */
    rootDir?: string;
    /** Whether local theme was specified as a single file (vs directory) */
    isSingleFile?: boolean;
    /** Default themeConfig contributed by this layer */
    themeConfig?: Partial<DocgeniThemeConfig>;
    /** Resolved absolute stylesheet paths contributed by this layer */
    styles: string[];
}

export interface ResolvedDocgeniTheme {
    /** Active theme specifier */
    specifier: string;
    /** Active theme kind */
    kind: DocgeniThemeKind;
    /** Active theme name */
    name: string;
    /** Inheritance chain ordered from base theme to active theme */
    chain: ResolvedDocgeniThemeLayer[];
    /** Merged default themeConfig across the inheritance chain */
    defaults: Partial<DocgeniThemeConfig>;
    /** Ordered deduplicated absolute stylesheet paths across the inheritance chain */
    styles: string[];
}

interface BuiltinThemeMetadata {
    name: DocgeniBuiltinTheme;
    extends?: DocgeniBuiltinTheme;
    themeConfig?: Partial<DocgeniThemeConfig>;
}

const BUILTIN_THEME_METADATA: Record<DocgeniBuiltinTheme, BuiltinThemeMetadata> = {
    default: {
        name: 'default',
    },
    angular: {
        name: 'angular',
        extends: 'default',
    },
    vue: {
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
    },
    react: {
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
    },
    ai: {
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
    },
};

interface ParsedThemeMetadata {
    name?: string;
    extends?: string;
    themeConfig?: Partial<DocgeniThemeConfig>;
    styles?: string[];
    hasExplicitStyles: boolean;
}

interface PackageJsonShape {
    name?: string;
    main?: string;
    module?: string;
    fesm2022?: string;
    esm2022?: string;
    style?: string;
    exports?: unknown;
    docgeni?: {
        theme?: string;
        styles?: string | string[];
    };
}

export function isBuiltinTheme(value?: unknown): value is DocgeniBuiltinTheme {
    return typeof value === 'string' && (BUILTIN_THEME_NAMES as readonly string[]).includes(value);
}

export function getBuiltinThemeDefaults(theme?: unknown): Partial<DocgeniThemeConfig> | undefined {
    if (!isBuiltinTheme(theme)) {
        return undefined;
    }
    const meta = BUILTIN_THEME_METADATA[theme];
    const baseDefaults = meta.extends ? getBuiltinThemeDefaults(meta.extends) : undefined;
    return mergeThemeConfigDefaults(baseDefaults, meta.themeConfig);
}

export function mergeThemeConfigDefaults(...configs: Array<Partial<DocgeniThemeConfig> | undefined>): Partial<DocgeniThemeConfig> {
    const merged: Partial<DocgeniThemeConfig> = {};
    for (const config of configs) {
        if (!config) {
            continue;
        }
        if (config.layout !== undefined) {
            merged.layout = config.layout;
        }
        if (config.navbar !== undefined) {
            merged.navbar = {
                ...normalizeThemeNavbarInput(merged.navbar),
                ...normalizeThemeNavbarInput(config.navbar),
            };
        }
        if (config.toc !== undefined) {
            merged.toc = config.toc;
        }
        if (config.tocLevels !== undefined) {
            merged.tocLevels = config.tocLevels;
        }
        if (config.footer !== undefined) {
            merged.footer = config.footer;
        }
        if (config.search) {
            merged.search = {
                ...merged.search,
                ...config.search,
            };
        }
        if (config.socialLinks !== undefined) {
            merged.socialLinks = config.socialLinks;
        }
    }
    return merged;
}

export function classifyThemeSpecifier(specifier: string): DocgeniThemeKind {
    if (isBuiltinTheme(specifier)) {
        return 'builtin';
    }
    if (isLocalThemeSpecifier(specifier)) {
        return 'local';
    }
    return 'package';
}

function isLocalThemeSpecifier(specifier: string): boolean {
    return specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(specifier);
}

function sanitizeThemeName(raw: string): string {
    const cleaned = raw
        .replace(/^@[^/]+\//, '')
        .replace(/\.(ts|mts|js|mjs)$/i, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return cleaned || 'custom';
}

export async function resolveDocgeniTheme(docgeni: Pick<DocgeniContext, 'config' | 'paths' | 'host'>): Promise<ResolvedDocgeniTheme> {
    const rawTheme = docgeni.config.theme === undefined ? 'default' : docgeni.config.theme;
    if (typeof rawTheme !== 'string' || !rawTheme.trim()) {
        throw new ValidationError(`theme must be a non-empty string, current is ${String(rawTheme)}`);
    }
    const resolver = new ThemeResolver(docgeni.host, docgeni.paths.cwd);
    return resolver.resolve(rawTheme.trim());
}

export function resolveBuiltinThemeSync(name: DocgeniBuiltinTheme = 'default'): ResolvedDocgeniTheme {
    const chain: ResolvedDocgeniThemeLayer[] = [];
    const collect = (themeName: DocgeniBuiltinTheme) => {
        const meta = BUILTIN_THEME_METADATA[themeName];
        if (meta.extends) {
            collect(meta.extends);
        }
        chain.push({
            specifier: themeName,
            kind: 'builtin',
            name: themeName,
            themeConfig: meta.themeConfig,
            styles: [],
        });
    };
    collect(name);
    return {
        specifier: name,
        kind: 'builtin',
        name,
        chain,
        defaults: mergeThemeConfigDefaults(...chain.map((layer) => layer.themeConfig)),
        styles: [],
    };
}

function dirnameOf(filePath: string): string {
    return systemPath.posix.dirname(toolkit.path.normalize(filePath));
}

function toThemeRelativeImport(fromDir: string, targetEntryPath: string): string {
    const rawRel = toolkit.path.normalize(toolkit.path.relative(fromDir, targetEntryPath));
    const withoutTsExt = rawRel.replace(/\.(ts|mts)$/i, '');
    if (withoutTsExt.startsWith('./') || withoutTsExt.startsWith('../')) {
        return withoutTsExt;
    }
    return `./${withoutTsExt}`;
}

export function renderSiteThemeContent(resolvedTheme: ResolvedDocgeniTheme, siteContentDir: string): string {
    const externalImports: Array<{ identifier: string; specifier: string }> = [];
    const layerExpressions: string[] = [];
    let hasBuiltinImports = false;

    resolvedTheme.chain.forEach((layer, index) => {
        if (layer.kind === 'builtin') {
            hasBuiltinImports = true;
            layerExpressions.push(`ɵBUILTIN_THEMES['${layer.name}']`);
        } else if (layer.kind === 'package') {
            const identifier = `themeLayer${index}`;
            externalImports.push({
                identifier,
                specifier: layer.packageImportSpecifier || layer.specifier,
            });
            layerExpressions.push(identifier);
        } else if (layer.entryPath) {
            const identifier = `themeLayer${index}`;
            externalImports.push({
                identifier,
                specifier: toThemeRelativeImport(siteContentDir, layer.entryPath),
            });
            layerExpressions.push(identifier);
        }
    });

    return toolkit.template.compile('content-theme.hbs', {
        hasBuiltinImports,
        externalImports,
        layerExpressions,
    });
}

export class ThemeResolver {
    constructor(
        private host: toolkitFs.DocgeniFsHost,
        private cwd: string,
    ) {}

    async resolve(specifier: string): Promise<ResolvedDocgeniTheme> {
        const chain = await this.resolveChain(specifier, this.cwd, new Set<string>());
        const active = chain[chain.length - 1];
        const defaults = mergeThemeConfigDefaults(...chain.map((layer) => layer.themeConfig));
        const styles = [...new Set(chain.flatMap((layer) => layer.styles))];
        return {
            specifier: active.specifier,
            kind: active.kind,
            name: active.name,
            chain,
            defaults,
            styles,
        };
    }

    private async resolveChain(specifier: string, baseDir: string, visited: Set<string>): Promise<ResolvedDocgeniThemeLayer[]> {
        if (!specifier || !specifier.trim()) {
            throw new ValidationError(`theme must be a non-empty string`);
        }
        const trimmed = specifier.trim();
        const kind = classifyThemeSpecifier(trimmed);

        if (kind === 'builtin') {
            return this.resolveBuiltinChain(trimmed as DocgeniBuiltinTheme, visited);
        }
        if (kind === 'local') {
            return this.resolveLocalChain(trimmed, baseDir, visited);
        }
        return this.resolvePackageChain(trimmed, baseDir, visited);
    }

    private resolveBuiltinChain(name: DocgeniBuiltinTheme, visited: Set<string>): ResolvedDocgeniThemeLayer[] {
        const key = `builtin:${name}`;
        if (visited.has(key)) {
            throw new ValidationError(`Circular theme inheritance detected involving "${name}"`);
        }
        const nextVisited = new Set(visited);
        nextVisited.add(key);

        const meta = BUILTIN_THEME_METADATA[name];
        const baseChain = meta.extends ? this.resolveBuiltinChain(meta.extends, nextVisited) : [];
        return [
            ...baseChain,
            {
                specifier: name,
                kind: 'builtin',
                name,
                themeConfig: meta.themeConfig,
                styles: [],
            },
        ];
    }

    private async resolveLocalChain(specifier: string, baseDir: string, visited: Set<string>): Promise<ResolvedDocgeniThemeLayer[]> {
        const absTarget = toolkit.path.resolve(baseDir, specifier);
        let entryPath: string | undefined;
        let rootDir: string;
        let isDirectory = false;
        let pkgJson: PackageJsonShape | undefined;

        if (await this.pathExists(absTarget, false)) {
            if (await this.isDirectory(absTarget, false)) {
                isDirectory = true;
                rootDir = absTarget;
                const pkgPath = toolkit.path.resolve(absTarget, 'package.json');
                if (await this.pathExists(pkgPath, false)) {
                    pkgJson = await this.readJson<PackageJsonShape>(pkgPath, false);
                    entryPath = await this.resolvePackageEntry(absTarget, pkgJson, '.', false);
                }
                if (!entryPath) {
                    entryPath = await this.findFirstExistingFile(
                        DIRECTORY_ENTRY_FILES.map((file) => toolkit.path.resolve(absTarget, file)),
                        false,
                    );
                }
                if (!entryPath) {
                    throw new ValidationError(
                        `Theme directory "${specifier}" has no entry file (expected index.ts/index.js or package.json entry)`,
                    );
                }
            } else {
                entryPath = absTarget;
                rootDir = dirnameOf(absTarget);
            }
        } else {
            entryPath = await this.findFirstExistingFile(
                ENTRY_EXTENSIONS.map((ext) => `${absTarget}${ext}`),
                false,
            );
            if (!entryPath) {
                throw new ValidationError(`Theme path "${specifier}" does not exist (resolved: ${absTarget})`);
            }
            rootDir = dirnameOf(entryPath);
        }

        const key = `file:${entryPath}`;
        if (visited.has(key)) {
            throw new ValidationError(`Circular theme inheritance detected involving "${specifier}"`);
        }
        const nextVisited = new Set(visited);
        nextVisited.add(key);

        const parsed = await this.parseAndValidateEntry(entryPath, specifier, false, new Set<string>());
        const styles = await this.resolveLayerStyles({
            specifier,
            parsed,
            entryPath,
            rootDir,
            pkgJson,
            isDirectory,
            allowNodeFs: false,
        });

        const baseChain = parsed.extends ? await this.resolveChain(parsed.extends, dirnameOf(entryPath), nextVisited) : [];
        const derivedName = parsed.name || sanitizeThemeName(isDirectory ? systemPath.basename(rootDir) : systemPath.basename(entryPath));

        return [
            ...baseChain,
            {
                specifier,
                kind: 'local',
                name: derivedName,
                entryPath,
                rootDir,
                isSingleFile: !isDirectory,
                themeConfig: parsed.themeConfig,
                styles,
            },
        ];
    }

    private async resolvePackageChain(specifier: string, baseDir: string, visited: Set<string>): Promise<ResolvedDocgeniThemeLayer[]> {
        const { pkgName, subpath } = parsePackageSpecifier(specifier);
        const located = await this.locatePackage(pkgName, baseDir);
        if (!located) {
            throw new ValidationError(`Cannot resolve theme package "${specifier}" from "${baseDir}"`);
        }

        const { pkgDir, pkgJson, allowNodeFs } = located;
        const entryPath = await this.resolvePackageEntry(pkgDir, pkgJson, subpath, allowNodeFs);
        if (!entryPath) {
            throw new ValidationError(`Theme package "${specifier}" has no resolvable entry file in "${pkgDir}"`);
        }

        const key = `file:${entryPath}`;
        if (visited.has(key)) {
            throw new ValidationError(`Circular theme inheritance detected involving "${specifier}"`);
        }
        const nextVisited = new Set(visited);
        nextVisited.add(key);

        const parsed = await this.parseAndValidateEntry(entryPath, specifier, allowNodeFs, new Set<string>());
        const styles = await this.resolveLayerStyles({
            specifier,
            parsed,
            entryPath,
            rootDir: pkgDir,
            pkgJson,
            isDirectory: subpath === '.',
            allowNodeFs,
        });

        const baseChain = parsed.extends ? await this.resolveChain(parsed.extends, pkgDir, nextVisited) : [];
        const derivedName = parsed.name || sanitizeThemeName(pkgJson.name || pkgName);
        const packageImportSpecifier = resolvePackageImportSpecifier(specifier, pkgName, subpath, pkgDir, pkgJson, entryPath);

        return [
            ...baseChain,
            {
                specifier,
                kind: 'package',
                name: derivedName,
                entryPath,
                packageImportSpecifier,
                rootDir: pkgDir,
                themeConfig: parsed.themeConfig,
                styles,
            },
        ];
    }

    private async locatePackage(
        pkgName: string,
        baseDir: string,
    ): Promise<{ pkgDir: string; pkgJson: PackageJsonShape; allowNodeFs: boolean } | null> {
        // First search virtual/project host walking up parent directories
        let currentDir = baseDir;
        while (currentDir) {
            const candidatePkgJson = toolkit.path.resolve(currentDir, `node_modules/${pkgName}/package.json`);
            if (await this.pathExists(candidatePkgJson, false)) {
                const pkgJson = await this.readJson<PackageJsonShape>(candidatePkgJson, false);
                return {
                    pkgDir: dirnameOf(candidatePkgJson),
                    pkgJson,
                    allowNodeFs: false,
                };
            }
            const parentDir = dirnameOf(currentDir);
            if (!parentDir || parentDir === currentDir) {
                break;
            }
            currentDir = parentDir;
        }

        // Fallback to Node resolution for pnpm/hoisted packages outside host root
        const searchDirs = [baseDir, this.cwd];
        for (const dir of searchDirs) {
            try {
                const sysDir = toolkit.path.getSystemPath(dir);
                const req = createRequire(systemPath.join(sysDir, 'package.json'));
                const resolvedPkgJson = req.resolve(`${pkgName}/package.json`);
                const pkgJson = JSON.parse(fs.readFileSync(resolvedPkgJson, 'utf-8')) as PackageJsonShape;
                return {
                    pkgDir: toolkit.path.normalize(systemPath.dirname(resolvedPkgJson)),
                    pkgJson,
                    allowNodeFs: true,
                };
            } catch {
                // continue
            }
        }
        return null;
    }

    private async resolvePackageEntry(
        pkgDir: string,
        pkgJson: PackageJsonShape,
        subpath: string,
        allowNodeFs: boolean,
    ): Promise<string | undefined> {
        const candidates: string[] = [];

        if (subpath !== '.') {
            const exported = resolveExportTarget(pkgJson.exports, subpath);
            if (exported) {
                candidates.push(toolkit.path.resolve(pkgDir, exported));
            }
            const direct = toolkit.path.resolve(pkgDir, subpath);
            candidates.push(direct);
            for (const ext of ENTRY_EXTENSIONS) {
                candidates.push(`${direct}${ext}`);
            }
            for (const indexFile of DIRECTORY_ENTRY_FILES) {
                candidates.push(toolkit.path.resolve(direct, indexFile));
            }
        } else {
            if (pkgJson.docgeni?.theme) {
                candidates.push(toolkit.path.resolve(pkgDir, pkgJson.docgeni.theme));
            }
            const exported = resolveExportTarget(pkgJson.exports, '.');
            if (exported) {
                candidates.push(toolkit.path.resolve(pkgDir, exported));
            }
            for (const field of [pkgJson.fesm2022, pkgJson.esm2022, pkgJson.module, pkgJson.main]) {
                if (typeof field === 'string' && field.trim()) {
                    candidates.push(toolkit.path.resolve(pkgDir, field));
                }
            }
            for (const indexFile of DIRECTORY_ENTRY_FILES) {
                candidates.push(toolkit.path.resolve(pkgDir, indexFile));
            }
        }

        for (const candidate of candidates) {
            if (await this.pathExists(candidate, allowNodeFs)) {
                if (!(await this.isDirectory(candidate, allowNodeFs))) {
                    return candidate;
                }
                const dirEntry = await this.findFirstExistingFile(
                    DIRECTORY_ENTRY_FILES.map((file) => toolkit.path.resolve(candidate, file)),
                    allowNodeFs,
                );
                if (dirEntry) {
                    return dirEntry;
                }
            }
        }
        return undefined;
    }

    private async resolveLayerStyles(params: {
        specifier: string;
        parsed: ParsedThemeMetadata;
        entryPath: string;
        rootDir: string;
        pkgJson?: PackageJsonShape;
        isDirectory: boolean;
        allowNodeFs: boolean;
    }): Promise<string[]> {
        const { specifier, parsed, entryPath, rootDir, pkgJson, isDirectory, allowNodeFs } = params;
        const entryDir = dirnameOf(entryPath);

        let declaredStyles: string[] | undefined;
        if (parsed.hasExplicitStyles) {
            declaredStyles = parsed.styles || [];
        } else if (pkgJson?.docgeni?.styles) {
            declaredStyles = Array.isArray(pkgJson.docgeni.styles) ? pkgJson.docgeni.styles : [pkgJson.docgeni.styles];
        } else if (pkgJson?.style) {
            declaredStyles = [pkgJson.style];
        }

        if (declaredStyles !== undefined) {
            const resolved: string[] = [];
            for (const styleSpec of declaredStyles) {
                const candidate = await this.resolveSingleStyle(styleSpec, entryDir, rootDir, allowNodeFs);
                if (!candidate) {
                    throw new ValidationError(`Theme "${specifier}" style "${styleSpec}" does not exist`);
                }
                resolved.push(candidate);
            }
            return resolved;
        }

        if (isDirectory) {
            const conventionStyle = await this.findFirstExistingFile(
                CONVENTION_STYLE_FILES.map((file) => toolkit.path.resolve(rootDir, file)),
                allowNodeFs,
            );
            if (conventionStyle) {
                return [conventionStyle];
            }
        }
        return [];
    }

    private async resolveSingleStyle(
        styleSpec: string,
        entryDir: string,
        rootDir: string,
        allowNodeFs: boolean,
    ): Promise<string | undefined> {
        const candidates = [toolkit.path.resolve(entryDir, styleSpec)];
        if (rootDir !== entryDir) {
            candidates.push(toolkit.path.resolve(rootDir, styleSpec));
        }
        for (const candidate of candidates) {
            if ((await this.pathExists(candidate, allowNodeFs)) && !(await this.isDirectory(candidate, allowNodeFs))) {
                return candidate;
            }
        }
        return undefined;
    }

    private async parseAndValidateEntry(
        entryPath: string,
        specifier: string,
        allowNodeFs: boolean,
        visitedFiles: Set<string>,
    ): Promise<ParsedThemeMetadata> {
        if (visitedFiles.has(entryPath)) {
            throw new ValidationError(`Circular re-export detected while loading theme "${specifier}" (${entryPath})`);
        }
        visitedFiles.add(entryPath);

        const content = await this.readFile(entryPath, allowNodeFs);
        const sourceFile = ts.createSourceFile(entryPath, content, ts.ScriptTarget.Latest, true);

        const exportInfo = findDefaultExport(sourceFile);
        if (!exportInfo) {
            throw new ValidationError(`Theme "${specifier}" (${entryPath}) must have a default export`);
        }

        if (exportInfo.reexportModule) {
            if (!isLocalThemeSpecifier(exportInfo.reexportModule)) {
                throw new ValidationError(
                    `Theme "${specifier}" (${entryPath}) re-exports default from non-relative module "${exportInfo.reexportModule}"`,
                );
            }
            const targetPath = await this.resolveRelativeModuleFile(dirnameOf(entryPath), exportInfo.reexportModule, allowNodeFs);
            if (!targetPath) {
                throw new ValidationError(
                    `Theme "${specifier}" (${entryPath}) re-exports default from missing module "${exportInfo.reexportModule}"`,
                );
            }
            return this.parseAndValidateEntry(targetPath, specifier, allowNodeFs, visitedFiles);
        }

        const resolvedExpr = resolveThemeObjectExpression(exportInfo.expression!, sourceFile, specifier, entryPath);
        return extractAndValidateThemeObject(resolvedExpr, specifier, entryPath);
    }

    private async resolveRelativeModuleFile(baseDir: string, moduleSpec: string, allowNodeFs: boolean): Promise<string | undefined> {
        const baseTarget = toolkit.path.resolve(baseDir, moduleSpec);
        const candidates: string[] = [
            baseTarget,
            ...ENTRY_EXTENSIONS.map((ext) => `${baseTarget}${ext}`),
            ...DIRECTORY_ENTRY_FILES.map((file) => toolkit.path.resolve(baseTarget, file)),
        ];
        return this.findFirstExistingFile(candidates, allowNodeFs);
    }

    private async findFirstExistingFile(candidates: string[], allowNodeFs: boolean): Promise<string | undefined> {
        for (const candidate of candidates) {
            if ((await this.pathExists(candidate, allowNodeFs)) && !(await this.isDirectory(candidate, allowNodeFs))) {
                return candidate;
            }
        }
        return undefined;
    }

    private async pathExists(filePath: string, allowNodeFs: boolean): Promise<boolean> {
        try {
            if (await this.host.exists(filePath)) {
                return true;
            }
        } catch {
            // path may be outside scoped host root
        }
        if (allowNodeFs) {
            return fs.existsSync(toolkit.path.getSystemPath(filePath));
        }
        return false;
    }

    private async isDirectory(filePath: string, allowNodeFs: boolean): Promise<boolean> {
        try {
            if (await this.host.exists(filePath)) {
                return await this.host.isDirectory(filePath);
            }
        } catch {
            // path may be outside scoped host root
        }
        if (allowNodeFs) {
            const sysPath = toolkit.path.getSystemPath(filePath);
            return fs.existsSync(sysPath) && fs.statSync(sysPath).isDirectory();
        }
        return false;
    }

    private async readFile(filePath: string, allowNodeFs: boolean): Promise<string> {
        try {
            if (await this.host.exists(filePath)) {
                return await this.host.readFile(filePath);
            }
        } catch {
            // fallback to node fs when allowed
        }
        if (allowNodeFs) {
            return fs.readFileSync(toolkit.path.getSystemPath(filePath), 'utf-8');
        }
        throw new ValidationError(`Unable to read theme file "${filePath}"`);
    }

    private async readJson<T>(filePath: string, allowNodeFs: boolean): Promise<T> {
        const text = await this.readFile(filePath, allowNodeFs);
        try {
            return JSON.parse(text) as T;
        } catch {
            throw new ValidationError(`Invalid JSON in "${filePath}"`);
        }
    }
}

function parsePackageSpecifier(specifier: string): { pkgName: string; subpath: string } {
    if (specifier.startsWith('@')) {
        const parts = specifier.split('/');
        if (parts.length < 2 || !parts[0].slice(1) || !parts[1]) {
            throw new ValidationError(`Invalid scoped theme package name "${specifier}"`);
        }
        const pkgName = `${parts[0]}/${parts[1]}`;
        const subpath = parts.length > 2 ? `./${parts.slice(2).join('/')}` : '.';
        return { pkgName, subpath };
    }
    const parts = specifier.split('/');
    const pkgName = parts[0];
    const subpath = parts.length > 1 ? `./${parts.slice(1).join('/')}` : '.';
    return { pkgName, subpath };
}

function resolvePackageImportSpecifier(
    specifier: string,
    pkgName: string,
    subpath: string,
    pkgDir: string,
    pkgJson: PackageJsonShape,
    entryPath: string,
): string {
    if (subpath !== '.' || !pkgJson.docgeni?.theme) {
        return specifier;
    }
    const normalizedEntry = toolkit.path.normalize(entryPath);
    const defaultExport = resolveExportTarget(pkgJson.exports, '.');
    const standardEntries = [defaultExport, pkgJson.fesm2022, pkgJson.esm2022, pkgJson.module, pkgJson.main]
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => toolkit.path.normalize(toolkit.path.resolve(pkgDir, item)));

    if (standardEntries.includes(normalizedEntry)) {
        return specifier;
    }

    if (pkgJson.exports && typeof pkgJson.exports === 'object') {
        const record = pkgJson.exports as Record<string, unknown>;
        for (const [key, value] of Object.entries(record)) {
            if (!key.startsWith('./')) {
                continue;
            }
            const target = pickConditionTarget(value);
            if (target && toolkit.path.normalize(toolkit.path.resolve(pkgDir, target)) === normalizedEntry) {
                return `${pkgName}/${key.slice(2)}`;
            }
        }
    }

    const relEntry = toolkit.path.normalize(toolkit.path.relative(pkgDir, normalizedEntry));
    if (relEntry && !relEntry.startsWith('..')) {
        return `${pkgName}/${relEntry}`;
    }
    return specifier;
}

function resolveExportTarget(exportsField: unknown, subpath: string): string | undefined {
    if (!exportsField) {
        return undefined;
    }
    if (typeof exportsField === 'string') {
        return subpath === '.' ? exportsField : undefined;
    }
    if (typeof exportsField === 'object') {
        const record = exportsField as Record<string, unknown>;
        if (subpath in record) {
            return pickConditionTarget(record[subpath]);
        }
        if (subpath === '.') {
            const hasSubpathKeys = Object.keys(record).some((key) => key.startsWith('.'));
            if (!hasSubpathKeys) {
                return pickConditionTarget(record);
            }
        }
    }
    return undefined;
}

function pickConditionTarget(target: unknown): string | undefined {
    if (typeof target === 'string') {
        return target;
    }
    if (target && typeof target === 'object') {
        const record = target as Record<string, unknown>;
        for (const key of ['default', 'import', 'esm2022', 'fesm2022', 'module', 'require']) {
            if (key in record) {
                const resolved = pickConditionTarget(record[key]);
                if (resolved) {
                    return resolved;
                }
            }
        }
    }
    return undefined;
}

interface DefaultExportInfo {
    expression?: ts.Expression;
    reexportModule?: string;
}

function findDefaultExport(sourceFile: ts.SourceFile): DefaultExportInfo | null {
    for (const stmt of sourceFile.statements) {
        // export default <expr>;
        if (ts.isExportAssignment(stmt) && !stmt.isExportEquals) {
            return { expression: stmt.expression };
        }
        // export { x as default } [from '...'];
        if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
            const defaultSpecifier = stmt.exportClause.elements.find((el) => el.name.text === 'default');
            if (defaultSpecifier) {
                if (stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
                    const localName = defaultSpecifier.propertyName?.text ?? defaultSpecifier.name.text;
                    if (localName === 'default') {
                        return { reexportModule: stmt.moduleSpecifier.text };
                    }
                    // Named-to-default re-export from another module is not statically inspected here
                    return { reexportModule: stmt.moduleSpecifier.text };
                }
                const localId = defaultSpecifier.propertyName ?? defaultSpecifier.name;
                return { expression: localId };
            }
        }
        // CommonJS: module.exports = <expr> or exports.default = <expr>
        if (ts.isExpressionStatement(stmt) && ts.isBinaryExpression(stmt.expression)) {
            const { left, operatorToken, right } = stmt.expression;
            if (operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(left)) {
                const leftText = left.getText(sourceFile);
                if (leftText === 'module.exports' || leftText === 'exports.default') {
                    return { expression: right };
                }
            }
        }
    }
    return null;
}

function unwrapExpression(expr: ts.Expression): ts.Expression {
    let current = expr;
    while (true) {
        if (ts.isParenthesizedExpression(current)) {
            current = current.expression;
        } else if (ts.isAsExpression(current)) {
            current = current.expression;
        } else if (ts.isSatisfiesExpression(current)) {
            current = current.expression;
        } else if (ts.isNonNullExpression(current)) {
            current = current.expression;
        } else if (ts.isTypeAssertionExpression(current)) {
            current = current.expression;
        } else {
            break;
        }
    }
    return current;
}

function resolveThemeObjectExpression(
    expr: ts.Expression,
    sourceFile: ts.SourceFile,
    specifier: string,
    entryPath: string,
): ts.ObjectLiteralExpression {
    const visitedIds = new Set<string>();
    let current = unwrapExpression(expr);

    while (true) {
        current = unwrapExpression(current);

        if (ts.isIdentifier(current)) {
            const name = current.text;
            if (visitedIds.has(name)) {
                throw new ValidationError(`Theme "${specifier}" (${entryPath}) has a circular default export reference "${name}"`);
            }
            visitedIds.add(name);
            const initializer = findVariableInitializer(sourceFile, name);
            if (!initializer) {
                throw new ValidationError(
                    `Theme "${specifier}" (${entryPath}) default export "${name}" must resolve to a theme definition object`,
                );
            }
            current = initializer;
            continue;
        }

        if (ts.isCallExpression(current)) {
            const calleeName = getCalleeName(current.expression);
            if (calleeName === 'defineTheme') {
                if (current.arguments.length !== 1) {
                    throw new ValidationError(
                        `Theme "${specifier}" (${entryPath}) defineTheme() must be called with a theme definition object`,
                    );
                }
                current = current.arguments[0];
                continue;
            }
        }

        break;
    }

    if (!ts.isObjectLiteralExpression(current)) {
        throw new ValidationError(`Theme "${specifier}" (${entryPath}) default export must be a theme definition object`);
    }
    return current;
}

function findVariableInitializer(sourceFile: ts.SourceFile, name: string): ts.Expression | undefined {
    for (const stmt of sourceFile.statements) {
        if (ts.isVariableStatement(stmt)) {
            for (const decl of stmt.declarationList.declarations) {
                if (ts.isIdentifier(decl.name) && decl.name.text === name && decl.initializer) {
                    return decl.initializer;
                }
            }
        }
    }
    return undefined;
}

function getCalleeName(expr: ts.Expression): string | undefined {
    if (ts.isIdentifier(expr)) {
        return expr.text;
    }
    if (ts.isPropertyAccessExpression(expr)) {
        return expr.name.text;
    }
    return undefined;
}

function getPropertyKey(prop: ts.ObjectLiteralElementLike, specifier: string, entryPath: string): string {
    if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) {
        throw new ValidationError(`Theme "${specifier}" (${entryPath}) definition object contains unsupported property syntax`);
    }
    const name = prop.name;
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) {
        return name.text;
    }
    throw new ValidationError(`Theme "${specifier}" (${entryPath}) definition object keys must be static identifiers or strings`);
}

function getPropertyInitializer(prop: ts.ObjectLiteralElementLike): ts.Expression {
    if (ts.isPropertyAssignment(prop)) {
        return unwrapExpression(prop.initializer);
    }
    if (ts.isShorthandPropertyAssignment(prop)) {
        return prop.name;
    }
    throw new ValidationError('Unsupported property element');
}

function readStringLiteral(expr: ts.Expression, fieldName: string, specifier: string): string {
    const unwrapped = unwrapExpression(expr);
    if (ts.isStringLiteral(unwrapped) || ts.isNoSubstitutionTemplateLiteral(unwrapped)) {
        if (!unwrapped.text.trim()) {
            throw new ValidationError(`Theme "${specifier}" property "${fieldName}" must be a non-empty string`);
        }
        return unwrapped.text;
    }
    throw new ValidationError(`Theme "${specifier}" property "${fieldName}" must be a string literal`);
}

function readBooleanLiteral(expr: ts.Expression, fieldName: string, specifier: string): boolean {
    const unwrapped = unwrapExpression(expr);
    if (unwrapped.kind === ts.SyntaxKind.TrueKeyword) {
        return true;
    }
    if (unwrapped.kind === ts.SyntaxKind.FalseKeyword) {
        return false;
    }
    throw new ValidationError(`Theme "${specifier}" property "${fieldName}" must be a boolean`);
}

function isPrimitiveOrNullLiteral(expr: ts.Expression): boolean {
    const unwrapped = unwrapExpression(expr);
    return (
        ts.isStringLiteral(unwrapped) ||
        ts.isNoSubstitutionTemplateLiteral(unwrapped) ||
        ts.isNumericLiteral(unwrapped) ||
        unwrapped.kind === ts.SyntaxKind.TrueKeyword ||
        unwrapped.kind === ts.SyntaxKind.FalseKeyword ||
        unwrapped.kind === ts.SyntaxKind.NullKeyword ||
        (ts.isIdentifier(unwrapped) && unwrapped.text === 'undefined')
    );
}

function extractAndValidateThemeObject(obj: ts.ObjectLiteralExpression, specifier: string, entryPath: string): ParsedThemeMetadata {
    const result: ParsedThemeMetadata = {
        hasExplicitStyles: false,
    };

    for (const prop of obj.properties) {
        const key = getPropertyKey(prop, specifier, entryPath);
        if (!ALLOWED_THEME_KEYS.has(key)) {
            throw new ValidationError(
                `Theme "${specifier}" (${entryPath}) has unknown property "${key}". Allowed properties: ${[...ALLOWED_THEME_KEYS].join(', ')}`,
            );
        }
        const value = getPropertyInitializer(prop);

        switch (key) {
            case 'name':
                result.name = readStringLiteral(value, 'name', specifier);
                break;
            case 'extends':
                result.extends = readStringLiteral(value, 'extends', specifier);
                break;
            case 'styles': {
                result.hasExplicitStyles = true;
                if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
                    result.styles = [readStringLiteral(value, 'styles', specifier)];
                } else if (ts.isArrayLiteralExpression(value)) {
                    result.styles = value.elements.map((el, index) => readStringLiteral(el, `styles[${index}]`, specifier));
                } else {
                    throw new ValidationError(`Theme "${specifier}" property "styles" must be a string or string array`);
                }
                break;
            }
            case 'themeConfig':
                result.themeConfig = parseThemeConfigObject(value, specifier, entryPath);
                break;
            case 'outlets':
                validateOutletsObject(value, specifier, entryPath);
                break;
            case 'layout':
                if (isPrimitiveOrNullLiteral(value)) {
                    throw new ValidationError(`Theme "${specifier}" property "layout" must be an Angular component class`);
                }
                break;
            case 'providers':
                if (isPrimitiveOrNullLiteral(value) || ts.isObjectLiteralExpression(value)) {
                    throw new ValidationError(`Theme "${specifier}" property "providers" must be an array of Angular providers`);
                }
                break;
        }
    }

    return result;
}

function parseThemeConfigObject(expr: ts.Expression, specifier: string, entryPath: string): Partial<DocgeniThemeConfig> {
    if (!ts.isObjectLiteralExpression(expr)) {
        throw new ValidationError(`Theme "${specifier}" property "themeConfig" must be an object literal`);
    }
    const config: Partial<DocgeniThemeConfig> = {};

    for (const prop of expr.properties) {
        const key = getPropertyKey(prop, specifier, entryPath);
        if (!ALLOWED_THEME_CONFIG_KEYS.has(key)) {
            throw new ValidationError(`Theme "${specifier}" themeConfig has unknown property "${key}"`);
        }
        const value = getPropertyInitializer(prop);
        switch (key) {
            case 'layout': {
                const layout = readStringLiteral(value, 'themeConfig.layout', specifier);
                if (!isDocgeniLayout(layout)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.layout must be sidebar or site, current is ${layout}`);
                }
                config.layout = layout;
                break;
            }
            case 'navbar': {
                if (value.kind === ts.SyntaxKind.TrueKeyword) {
                    config.navbar = true;
                    break;
                }
                if (value.kind === ts.SyntaxKind.FalseKeyword) {
                    config.navbar = false;
                    break;
                }
                if (!ts.isObjectLiteralExpression(value)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.navbar must be a boolean or an object literal`);
                }
                const navbar: DocgeniThemeNavbarObjectConfig = {};
                for (const navbarProp of value.properties) {
                    const navbarKey = getPropertyKey(navbarProp, specifier, entryPath);
                    if (!ALLOWED_NAVBAR_KEYS.has(navbarKey)) {
                        throw new ValidationError(`Theme "${specifier}" themeConfig.navbar has unknown property "${navbarKey}"`);
                    }
                    const navbarVal = getPropertyInitializer(navbarProp);
                    if (navbarKey === 'nav') {
                        navbar.nav = readBooleanLiteral(navbarVal, 'themeConfig.navbar.nav', specifier);
                    } else if (navbarKey === 'actions') {
                        navbar.actions = readBooleanLiteral(navbarVal, 'themeConfig.navbar.actions', specifier);
                    }
                }
                config.navbar = navbar;
                break;
            }
            case 'toc': {
                let tocVal: unknown;
                if (value.kind === ts.SyntaxKind.FalseKeyword) {
                    tocVal = false;
                } else if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
                    tocVal = value.text;
                } else {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.toc must be content, menu, hidden or false`);
                }
                if (!isDocItemToc(tocVal)) {
                    throw new ValidationError(
                        `Theme "${specifier}" themeConfig.toc must be content, menu, hidden or false, current is ${String(tocVal)}`,
                    );
                }
                config.toc = tocVal as DocItemToc;
                break;
            }
            case 'tocLevels': {
                if (!ts.isArrayLiteralExpression(value)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.tocLevels must be a [min, max] array literal`);
                }
                const levels: number[] = value.elements.map((element, index) => {
                    const elementValue = unwrapExpression(element);
                    if (!ts.isNumericLiteral(elementValue)) {
                        throw new ValidationError(`Theme "${specifier}" themeConfig.tocLevels[${index}] must be a number literal`);
                    }
                    return Number(elementValue.text);
                });
                if (!isDocgeniTocLevels(levels)) {
                    throw new ValidationError(
                        `Theme "${specifier}" themeConfig.tocLevels must be a [min, max] heading level pair between 1 and 6, current is ${JSON.stringify(levels)}`,
                    );
                }
                config.tocLevels = levels as DocgeniTocLevels;
                break;
            }
            case 'footer': {
                if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
                    config.footer = value.text;
                } else {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.footer must be a string literal`);
                }
                break;
            }
            case 'socialLinks': {
                if (!ts.isArrayLiteralExpression(value)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks must be an array literal`);
                }
                const socialLinks: DocgeniSocialLink[] = value.elements.map((element, index) =>
                    parseSocialLinkLiteral(element, specifier, index),
                );
                if (!isDocgeniSocialLinks(socialLinks)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks is invalid`);
                }
                config.socialLinks = socialLinks;
                break;
            }
            case 'search': {
                if (!ts.isObjectLiteralExpression(value)) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.search must be an object literal`);
                }
                const search: DocgeniSearchConfig = {};
                for (const searchProp of value.properties) {
                    const searchKey = getPropertyKey(searchProp, specifier, entryPath);
                    if (!ALLOWED_SEARCH_KEYS.has(searchKey)) {
                        throw new ValidationError(`Theme "${specifier}" themeConfig.search has unknown property "${searchKey}"`);
                    }
                    const searchVal = getPropertyInitializer(searchProp);
                    if (searchKey === 'disable') {
                        search.disable = readBooleanLiteral(searchVal, 'themeConfig.search.disable', specifier);
                    } else if (searchKey === 'provider') {
                        const provider = readStringLiteral(searchVal, 'themeConfig.search.provider', specifier);
                        if (!isDocgeniSearchProvider(provider)) {
                            throw new ValidationError(
                                `Theme "${specifier}" themeConfig.search.provider must be local or algolia, current is ${provider}`,
                            );
                        }
                        search.provider = provider;
                    }
                }
                config.search = search;
                break;
            }
        }
    }
    return config;
}

function parseSocialLinkLiteral(expr: ts.Expression, specifier: string, index: number): DocgeniSocialLink {
    const value = unwrapExpression(expr);
    if (!ts.isObjectLiteralExpression(value)) {
        throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks[${index}] must be an object literal`);
    }
    const socialLink: Partial<DocgeniSocialLink> = {};
    for (const prop of value.properties) {
        const key = getPropertyKey(prop, specifier, '');
        const propValue = getPropertyInitializer(prop);
        if (key === 'link') {
            socialLink.link = readStringLiteral(propValue, `themeConfig.socialLinks[${index}].link`, specifier);
        } else if (key === 'ariaLabel') {
            socialLink.ariaLabel = readStringLiteral(propValue, `themeConfig.socialLinks[${index}].ariaLabel`, specifier);
        } else if (key === 'icon') {
            if (ts.isStringLiteral(propValue) || ts.isNoSubstitutionTemplateLiteral(propValue)) {
                if (!propValue.text.trim()) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks[${index}].icon must be a non-empty string`);
                }
                socialLink.icon = propValue.text;
            } else if (ts.isObjectLiteralExpression(propValue)) {
                let svg: string | undefined;
                for (const iconProp of propValue.properties) {
                    const iconKey = getPropertyKey(iconProp, specifier, '');
                    if (iconKey !== 'svg') {
                        throw new ValidationError(
                            `Theme "${specifier}" themeConfig.socialLinks[${index}].icon has unknown property "${iconKey}"`,
                        );
                    }
                    svg = readStringLiteral(getPropertyInitializer(iconProp), `themeConfig.socialLinks[${index}].icon.svg`, specifier);
                }
                if (!svg) {
                    throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks[${index}].icon must define svg`);
                }
                socialLink.icon = { svg };
            } else {
                throw new ValidationError(
                    `Theme "${specifier}" themeConfig.socialLinks[${index}].icon must be a string or { svg } object literal`,
                );
            }
        } else {
            throw new ValidationError(`Theme "${specifier}" themeConfig.socialLinks[${index}] has unknown property "${key}"`);
        }
    }
    if (!isDocgeniSocialLink(socialLink)) {
        throw new ValidationError(
            `Theme "${specifier}" themeConfig.socialLinks[${index}] must define icon and link with non-empty strings`,
        );
    }
    return socialLink;
}

function validateOutletsObject(expr: ts.Expression, specifier: string, entryPath: string): void {
    if (!ts.isObjectLiteralExpression(expr)) {
        throw new ValidationError(`Theme "${specifier}" property "outlets" must be an object literal`);
    }
    for (const prop of expr.properties) {
        const key = getPropertyKey(prop, specifier, entryPath);
        if (!ALLOWED_OUTLET_KEYS.has(key)) {
            throw new ValidationError(
                `Theme "${specifier}" outlets has unknown slot "${key}". Allowed slots: ${[...ALLOWED_OUTLET_KEYS].join(', ')}`,
            );
        }
        const value = getPropertyInitializer(prop);
        if (isPrimitiveOrNullLiteral(value)) {
            throw new ValidationError(`Theme "${specifier}" outlets.${key} must be an Angular component class`);
        }
    }
}
