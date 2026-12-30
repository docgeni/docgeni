import { toolkit } from '@docgeni/toolkit';
import { DocgeniContext } from '../../docgeni.interface';
import { DocItem, NavigationItem } from '../../interfaces/navigation-item';
import { ValidationError } from '../../errors';
import { DocSourceFile } from '../doc-file';
import { isExternalNavPath } from '../../utils';
import { LocaleNavigationArtifact } from '../navs/navigation-types';
import {
    decodeHtmlEntities,
    encodeHtmlAttr,
    isAssetPath,
    isExternalHref,
    normalizeBaseHref,
    normalizeRoutePath,
    safeDecodeURIComponent,
    splitHref,
} from './link-utils';

interface RouteTarget {
    locale: string;
    path: string;
}

interface BuildAssetTarget {
    prefix: string;
    inputPath: string;
}

const GENERATED_ASSET_PREFIXES = ['assets/content/'];
const COMPONENT_SUB_ROUTES = ['overview', 'api', 'examples', 'empty'];

export function resolveDocLinkUrl(target: RouteTarget, baseHref: string, defaultLocale: string, suffix = ''): string {
    const base = normalizeBaseHref(baseHref);
    const route = normalizeRoutePath(target.path || '');
    let localePrefix = '';
    if (target.locale && target.locale !== defaultLocale && !route.startsWith(`${target.locale}/`)) {
        localePrefix = `${target.locale}/`;
    }
    const fullPath = `${localePrefix}${route}`.replace(/^\/+|\/+$/g, '');
    return `${base}${fullPath}${suffix}`;
}

export class DocLinkProcessor {
    private readonly baseHref: string;
    private readonly defaultLocale: string;
    private readonly validRoutes = new Set<string>(['']);
    private readonly routeEntriesByOriginPath = new Map<string, RouteTarget[]>();
    private readonly assets = new Set<string>(['favicon.ico']);
    private readonly buildAssets: BuildAssetTarget[] = [];

    constructor(
        private readonly docgeni: DocgeniContext,
        private readonly artifacts: Record<string, LocaleNavigationArtifact>,
    ) {
        this.baseHref = normalizeBaseHref(docgeni.config.baseHref);
        this.defaultLocale = docgeni.config.defaultLocale || 'en-us';
    }

    public async initialize(): Promise<void> {
        this.collectRoutes();
        await this.collectAssets();
    }

    public async process(files: DocSourceFile[]): Promise<void> {
        const errors: string[] = [];
        const processed = new Set<string>();
        for (const file of files) {
            if (!file || !file.path || processed.has(file.path) || !file.output) {
                continue;
            }
            processed.add(file.path);
            const fileErrors = await this.processFile(file);
            errors.push(...fileErrors);
        }
        if (errors.length > 0) {
            throw new ValidationError(`Dead links detected:\n${errors.join('\n')}`);
        }
    }

    private collectRoutes(): void {
        const localeKeys = new Set<string>([this.defaultLocale]);
        Object.values(this.artifacts || {}).forEach((artifact) => {
            if (artifact?.locale) {
                localeKeys.add(artifact.locale);
            }
        });
        this.docgeni.config.locales?.forEach((locale) => localeKeys.add(locale.key));

        Object.values(this.artifacts || {}).forEach((artifact) => {
            if (!artifact) {
                return;
            }
            const locale = artifact.locale;
            const localePrefix = locale === this.defaultLocale ? '' : locale;

            const addRoute = (routePath: string) => {
                const normalized = normalizeRoutePath(routePath);
                if (locale === this.defaultLocale) {
                    this.validRoutes.add(normalized);
                }
                this.validRoutes.add(normalizeRoutePath(`${localePrefix}/${normalized}`));
            };

            addRoute('');
            (artifact.docs || []).forEach((doc) => {
                if (!doc) {
                    return;
                }
                addRoute(doc.path);
                if (doc.originPath) {
                    this.registerOriginPath(doc.originPath, { locale, path: doc.path });
                }
                if ((doc as DocItem & { importSpecifier?: string }).importSpecifier) {
                    COMPONENT_SUB_ROUTES.forEach((subRoute) => addRoute(`${doc.path}/${subRoute}`));
                }
            });

            this.collectNavRoutes(artifact.navs || [], addRoute);
        });

        localeKeys.forEach((localeKey) => {
            this.validRoutes.add(normalizeRoutePath(localeKey));
        });

        this.collectExcludedComponentRoutes(localeKeys);
    }

    private collectExcludedComponentRoutes(localeKeys: Set<string>) {
        if (!this.docgeni.only?.length || !this.docgeni.librariesBuilder?.getExcludedComponentNamesByLib) {
            return;
        }
        const excludedByLib = this.docgeni.librariesBuilder.getExcludedComponentNamesByLib();
        if (!Object.keys(excludedByLib).length) {
            return;
        }
        const channelPathByLib = new Map<string, string>();
        const findChannel = (navs: NavigationItem[]) => {
            (navs || []).forEach((nav) => {
                if (!nav) {
                    return;
                }
                if (nav.lib && nav.path && !channelPathByLib.has(nav.lib)) {
                    channelPathByLib.set(nav.lib, nav.path);
                }
                if (nav.items?.length) {
                    findChannel(nav.items as NavigationItem[]);
                }
            });
        };
        Object.values(this.artifacts || {}).forEach((artifact) => findChannel(artifact?.navs || []));
        findChannel((this.docgeni.config.navs || []) as NavigationItem[]);

        const addExcludedRoute = (routePath: string) => {
            const normalized = normalizeRoutePath(routePath);
            this.validRoutes.add(normalized);
            localeKeys.forEach((localeKey) => {
                if (localeKey !== this.defaultLocale) {
                    this.validRoutes.add(normalizeRoutePath(`${localeKey}/${normalized}`));
                }
            });
        };

        Object.entries(excludedByLib).forEach(([libName, componentNames]) => {
            const channelPath = normalizeRoutePath(channelPathByLib.get(libName) || libName);
            componentNames.forEach((componentName) => {
                const basePath = normalizeRoutePath(`${channelPath}/${componentName}`);
                addExcludedRoute(basePath);
                COMPONENT_SUB_ROUTES.forEach((subRoute) => addExcludedRoute(`${basePath}/${subRoute}`));
            });
        });
    }

    private registerOriginPath(originPath: string, target: RouteTarget): void {
        const normalized = normalizeRoutePath(originPath);
        const entries = this.routeEntriesByOriginPath.get(normalized) || [];
        entries.push(target);
        this.routeEntriesByOriginPath.set(normalized, entries);
    }

    private collectNavRoutes(navs: NavigationItem[], addRoute: (routePath: string) => void): void {
        navs.forEach((nav) => {
            if (!nav || nav.isExternal || isExternalNavPath(nav.path)) {
                return;
            }
            if (nav.path) {
                addRoute(nav.path);
            }
            if (nav.items?.length) {
                this.collectNavRoutes(nav.items as NavigationItem[], addRoute);
            }
        });
    }

    private async collectAssets(): Promise<void> {
        const publicDir = this.docgeni.config.publicDir ? this.docgeni.paths.getAbsPath(this.docgeni.config.publicDir) : undefined;
        if (publicDir && (await this.docgeni.host.pathExists(publicDir))) {
            const assetsDir = toolkit.path.resolve(publicDir, 'assets');
            if (await this.docgeni.host.pathExists(assetsDir)) {
                const files = await this.docgeni.host.getFiles(assetsDir, { recursively: true, dot: true });
                files.forEach((file) => this.assets.add(normalizeRoutePath(`assets/${file}`)));
            }
            if (await this.docgeni.host.pathExists(toolkit.path.resolve(publicDir, 'favicon.ico'))) {
                this.assets.add('favicon.ico');
            }
        }
        const buildAssets = this.docgeni.config.build?.assets || [];
        buildAssets.forEach((asset) => {
            if (!asset?.input || !asset?.output) {
                return;
            }
            const prefix = normalizeRoutePath(asset.output);
            if (!prefix) {
                return;
            }
            this.buildAssets.push({
                prefix: `${prefix}/`,
                inputPath: this.docgeni.paths.getAbsPath(asset.input),
            });
        });
    }

    private async processFile(doc: DocSourceFile): Promise<string[]> {
        const errors: string[] = [];
        const source = doc.output;
        let output = await this.rewriteTags(source, 'a', 'href', doc, false, errors);
        output = await this.rewriteTags(output, 'img', 'src', doc, true, errors);
        if (output !== source) {
            await doc.rewrite(output);
        }
        return errors;
    }

    private async rewriteTags(
        html: string,
        tagName: string,
        attrName: 'href' | 'src',
        doc: DocSourceFile,
        isImage: boolean,
        errors: string[],
    ): Promise<string> {
        const tagRegex = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
        const matches = Array.from(html.matchAll(tagRegex));
        if (matches.length === 0) {
            return html;
        }
        let result = '';
        let lastIndex = 0;
        for (const match of matches) {
            const index = match.index ?? 0;
            result += html.slice(lastIndex, index);
            result += await this.rewriteTagAttribute(match[0], attrName, doc, isImage, errors);
            lastIndex = index + match[0].length;
        }
        result += html.slice(lastIndex);
        return result;
    }

    private async rewriteTagAttribute(
        tag: string,
        attrName: 'href' | 'src',
        doc: DocSourceFile,
        isImage: boolean,
        errors: string[],
    ): Promise<string> {
        const attrRegex = new RegExp(`(\\s${attrName}\\s*=\\s*)(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\\x60]+))`, 'i');
        const attrMatch = attrRegex.exec(tag);
        if (!attrMatch) {
            return tag;
        }
        const rawValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
        const decodedValue = decodeHtmlEntities(rawValue);
        const resolved = await this.resolveHref(decodedValue, doc, isImage);
        if (resolved.skipped) {
            return tag;
        }
        if (resolved.error) {
            errors.push(`- ${doc.relative}: "${decodedValue}" (${resolved.error})`);
            return tag;
        }
        const replacement = `${attrMatch[1]}"${encodeHtmlAttr(resolved.href!)}"`;
        return `${tag.slice(0, attrMatch.index)}${replacement}${tag.slice(attrMatch.index + attrMatch[0].length)}`;
    }

    private async resolveHref(
        rawHref: string,
        doc: DocSourceFile,
        isImage: boolean,
    ): Promise<{ skipped?: boolean; href?: string; error?: string }> {
        const href = rawHref.trim();
        if (!href || href.startsWith('#') || href.startsWith('?')) {
            return { skipped: true };
        }
        if (isExternalHref(href)) {
            return { skipped: true };
        }
        const { path: rawPath, suffix } = splitHref(href);
        if (!rawPath) {
            return { skipped: true };
        }
        const decodedPath = safeDecodeURIComponent(rawPath).replace(/\\/g, '/');

        if (isImage || isAssetPath(decodedPath)) {
            return await this.resolveAssetHref(decodedPath, suffix);
        }

        if (decodedPath.startsWith('./') || decodedPath.startsWith('../') || /\.md$/i.test(decodedPath)) {
            return this.resolveRelativeDocHref(decodedPath, suffix, doc);
        }

        return this.resolveRootHref(decodedPath, suffix);
    }

    private async resolveAssetHref(decodedPath: string, suffix: string): Promise<{ href?: string; error?: string }> {
        let logicalPath = decodedPath;
        if (logicalPath.startsWith('./')) {
            logicalPath = logicalPath.slice(2);
        }
        logicalPath = this.stripBaseHrefAndLeadingSlash(logicalPath);
        logicalPath = normalizeRoutePath(logicalPath);
        if (!logicalPath) {
            return { error: 'asset path is empty' };
        }
        const exists = await this.assetExists(logicalPath);
        if (!exists) {
            return { error: `asset "${logicalPath}" not found` };
        }
        return { href: `${this.baseHref}${logicalPath}${suffix}` };
    }

    private resolveRelativeDocHref(decodedPath: string, suffix: string, doc: DocSourceFile): { href?: string; error?: string } {
        const sourcePath = normalizeRoutePath(doc.relative);
        const sourceDir = sourcePath.includes('/') ? sourcePath.slice(0, sourcePath.lastIndexOf('/')) : '';
        const resolvedPath = normalizeRoutePath(`${sourceDir}/${decodedPath}`);
        const target = this.findRouteByFile(resolvedPath, doc.locale);
        if (target) {
            return { href: resolveDocLinkUrl(target, this.baseHref, this.defaultLocale, suffix) };
        }
        return { error: `page "${resolvedPath}" not found` };
    }

    private findRouteByFile(filePath: string, sourceLocale: string): RouteTarget | undefined {
        const candidates = /\.md$/i.test(filePath) ? [filePath] : [`${filePath}.md`, `${filePath}/index.md`];
        for (const candidate of candidates) {
            const entries = this.routeEntriesByOriginPath.get(normalizeRoutePath(candidate));
            if (!entries?.length) {
                continue;
            }
            const sameLocale = entries.find((entry) => entry.locale === sourceLocale);
            if (sameLocale) {
                return sameLocale;
            }
            const defaultLocale = entries.find((entry) => entry.locale === this.defaultLocale);
            if (defaultLocale) {
                return defaultLocale;
            }
            return entries[0];
        }
        return undefined;
    }

    private resolveRootHref(decodedPath: string, suffix: string): { href?: string; error?: string } {
        let logicalPath = this.stripBaseHrefAndLeadingSlash(decodedPath);
        let isHtml = false;
        if (/\.html?$/i.test(logicalPath)) {
            logicalPath = logicalPath.replace(/\.html?$/i, '');
            isHtml = true;
        }
        logicalPath = normalizeRoutePath(logicalPath);
        if (logicalPath && (this.validRoutes.has(logicalPath) || this.isExampleRoute(logicalPath))) {
            return { href: `${this.baseHref}${logicalPath}${suffix}` };
        }
        if (logicalPath === '') {
            return { href: `${this.baseHref}${suffix}` };
        }
        return { error: `route "${logicalPath}" not found${isHtml ? ' (from .html link)' : ''}` };
    }

    private isExampleRoute(logicalPath: string): boolean {
        return /^~examples\/[^/]+$/.test(logicalPath);
    }

    private stripBaseHrefAndLeadingSlash(value: string): string {
        let result = value.replace(/^\/+/, '');
        if (this.baseHref !== '/') {
            const basePrefix = this.baseHref.replace(/^\/+/, '');
            if (result.startsWith(basePrefix)) {
                result = result.slice(basePrefix.length);
            }
        }
        return result;
    }

    private async assetExists(logicalPath: string): Promise<boolean> {
        if (this.assets.has(logicalPath)) {
            return true;
        }
        if (GENERATED_ASSET_PREFIXES.some((prefix) => logicalPath.startsWith(prefix))) {
            return true;
        }
        for (const asset of this.buildAssets) {
            if (logicalPath.startsWith(asset.prefix)) {
                const relativePath = logicalPath.slice(asset.prefix.length);
                if (await this.docgeni.host.pathExists(toolkit.path.resolve(asset.inputPath, relativePath))) {
                    return true;
                }
            }
        }
        return false;
    }
}
