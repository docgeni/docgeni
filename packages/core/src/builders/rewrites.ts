import { toolkit } from '@docgeni/toolkit';
import * as path from 'path';
import { ValidationError } from '../errors';
import { ComponentDocItem, DocgeniConfig, NavigationItem } from '../interfaces';
import { DocgeniContext } from '../docgeni.interface';
import { isExternalNavPath } from '../utils';
import { isExternalHref, normalizeRoutePath } from './links/link-utils';
import { LocaleNavigationArtifact } from './navs/navigation-types';

const MARKDOWN_EXT = '.md';
const INVALID_CHARS = /[\\?#\s\u0000-\u001f\u007f]/;
const INVALID_ROUTE_CHARS = /[*()%<>"':]/;

function describe(value: unknown) {
    return typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value));
}

function normalizeRewriteSource(source: string): string {
    const invalid = (reason: string) => new ValidationError(`rewrites key "${source}" is invalid: ${reason}`);
    if (!source) {
        throw invalid('it must be a non-empty path relative to docsDir');
    }
    if (/[\\?#\u0000-\u001f\u007f]/.test(source) || source !== source.trim()) {
        throw invalid('use a POSIX path without backslashes, query, hash or surrounding whitespace');
    }
    if (source.startsWith('/') || /^[a-zA-Z]:\//.test(source)) {
        throw invalid('it must be relative to docsDir');
    }
    const normalized = source.startsWith('./') ? source.slice(2) : source;
    const segments = normalized.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
        throw invalid('empty, "." and ".." path segments are not allowed');
    }
    if (!normalized.endsWith(MARKDOWN_EXT) || segments[segments.length - 1] === MARKDOWN_EXT) {
        throw invalid(`it must point to a ${MARKDOWN_EXT} file`);
    }
    return normalized;
}

function normalizeRewriteTarget(source: string, target: unknown): string {
    const invalid = (reason: string) => new ValidationError(`rewrites["${source}"] target "${describe(target)}" is invalid: ${reason}`);
    if (typeof target !== 'string' || !target.trim()) {
        throw invalid('it must be a non-empty string');
    }
    const value = target.trim();
    if (isExternalHref(value)) {
        throw invalid('external URLs are not supported');
    }
    if (INVALID_CHARS.test(value) || INVALID_ROUTE_CHARS.test(value)) {
        throw invalid('whitespace, backslashes, query, hash and URL special characters are not allowed');
    }
    const trimmed = value.replace(/^\/+/, '').replace(/\/+$/, '');
    if (!trimmed) {
        return '';
    }
    const segments = trimmed.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
        throw invalid('empty, "." and ".." path segments are not allowed');
    }
    const last = segments[segments.length - 1];
    if (last.endsWith(MARKDOWN_EXT)) {
        const name = last.slice(0, -MARKDOWN_EXT.length);
        if (!name) {
            throw invalid('the Markdown file name is empty');
        }
        if (name === 'index') {
            segments.pop();
        } else {
            segments[segments.length - 1] = name;
        }
    }
    return segments.join('/');
}

function getSourceLocale(source: string, config: DocgeniConfig): string {
    const first = source.includes('/') ? source.slice(0, source.indexOf('/')) : '';
    const locale = (config.locales || []).find((item) => item.key === first);
    return locale ? locale.key : config.defaultLocale;
}

/** Validate the `rewrites` option and return a map from source file to normalized route. */
export function resolveRewrites(config: DocgeniConfig): Map<string, string> {
    const result = new Map<string, string>();
    const rewrites = config.rewrites;
    if (rewrites === undefined) {
        return result;
    }
    if (rewrites === null || typeof rewrites !== 'object' || Array.isArray(rewrites)) {
        throw new ValidationError(`rewrites must be an object mapping Markdown files to routes, current is ${describe(rewrites)}`);
    }

    const localeKeys = new Set((config.locales || []).map((locale) => locale.key));
    const owners = new Map<string, string>();
    for (const [rawSource, rawTarget] of Object.entries(rewrites)) {
        const source = normalizeRewriteSource(rawSource);
        const target = normalizeRewriteTarget(rawSource, rawTarget);
        if (result.has(source)) {
            throw new ValidationError(`rewrites has duplicate entries for "${source}"`);
        }
        const locale = getSourceLocale(source, config);
        const firstSegment = target.split('/')[0];
        if (target === '404' || firstSegment === '~examples') {
            throw new ValidationError(`rewrites["${rawSource}"] target "${target}" is a reserved route`);
        }
        if (locale === config.defaultLocale && localeKeys.has(firstSegment)) {
            throw new ValidationError(`rewrites["${rawSource}"] target "${target}" conflicts with the locale prefix "${firstSegment}"`);
        }
        if (locale !== config.defaultLocale && firstSegment === locale) {
            throw new ValidationError(
                `rewrites["${rawSource}"] target "${target}" must not include the locale prefix "${locale}", it is added automatically`,
            );
        }
        const ownerKey = `${locale}:${target}`;
        const owner = owners.get(ownerKey);
        if (owner) {
            throw new ValidationError(`rewrites["${rawSource}"] and rewrites["${owner}"] both target the route "${target || '/'}"`);
        }
        owners.set(ownerKey, rawSource);
        result.set(source, target);
    }
    return result;
}

export function getRewriteSource(docgeni: DocgeniContext, absFilePath: string): string {
    return toolkit.path.relative(docgeni.paths.absDocsPath, absFilePath);
}

export function verifyRewriteSources(docgeni: DocgeniContext, docsBuilder: DocgeniContext['docsBuilder']) {
    const rewrites = resolveRewrites(docgeni.config);
    for (const source of rewrites.keys()) {
        const absPath = toolkit.path.resolve(docgeni.paths.absDocsPath, source);
        if (!docsBuilder.getDoc(absPath)) {
            throw new ValidationError(`rewrites["${source}"] does not match any Markdown file in docsDir`);
        }
    }
}

interface RewriteRouteOwner {
    label: string;
    path: string;
}

/** Detect conflicts between rewritten routes and the other routes generated for a locale. */
export function verifyRewriteRoutes(
    docgeni: DocgeniContext,
    rewrites: Map<string, string>,
    artifact: LocaleNavigationArtifact,
    rewrittenContainers: Map<NavigationItem, string> = new Map(),
) {
    if (!rewrites.size) {
        return;
    }
    const config = docgeni.config;
    const sourceByOrigin = new Map<string, string>();
    for (const doc of docgeni.docsBuilder.getDocs()) {
        const source = getRewriteSource(docgeni, doc.path);
        if (rewrites.has(source)) {
            sourceByOrigin.set(doc.relative, source);
        }
    }
    const sourceOf = (doc: { originPath?: string }) => (doc.originPath ? sourceByOrigin.get(doc.originPath) : undefined);

    const routeOwners = new Map<string, RewriteRouteOwner[]>();
    const addOwner = (route: string, label: string) => {
        const key = normalizeRoutePath(route || '');
        const owners = routeOwners.get(key) || [];
        owners.push({ label, path: key });
        routeOwners.set(key, owners);
    };

    if (artifact.homeMeta) {
        addOwner('', 'the homepage');
    }
    for (const doc of artifact.docs) {
        addOwner(doc.path, doc.originPath || doc.path);
        if ((doc as ComponentDocItem).importSpecifier && doc.path) {
            for (const sub of ['overview', 'api', 'examples', 'empty']) {
                addOwner(`${doc.path}/${sub}`, `${doc.path}/${sub}`);
            }
        }
    }
    if (artifact.locale === config.defaultLocale && Array.isArray(config.htmlPages)) {
        for (const page of config.htmlPages) {
            if (page?.file) {
                const route = page.path === undefined ? path.posix.parse(toolkit.path.normalize(page.file.trim())).name : String(page.path);
                addOwner(route.trim(), `htmlPages entry ${page.file}`);
            }
        }
    }

    const containerOwners = new Map<string, NavigationItem[]>();
    const walk = (items: NavigationItem[] | undefined) => {
        for (const item of items || []) {
            if (!item || item.isExternal || isExternalNavPath(item.path)) {
                continue;
            }
            if (item.items && item.path) {
                const key = normalizeRoutePath(item.path);
                containerOwners.set(key, [...(containerOwners.get(key) || []), item]);
            }
            walk(item.items as NavigationItem[]);
        }
    };
    walk(artifact.navs);

    for (const doc of artifact.docs) {
        const source = sourceOf(doc);
        if (!source) {
            continue;
        }
        const route = normalizeRoutePath(doc.path);
        const conflicts = (routeOwners.get(route) || []).filter((owner) => owner.label !== doc.originPath);
        const seenSelf = (routeOwners.get(route) || []).filter((owner) => owner.label === doc.originPath).length > 1;
        if (conflicts.length || seenSelf) {
            const label = conflicts[0]?.label || doc.originPath;
            throw new ValidationError(`rewrites["${source}"] target "${route || '/'}" conflicts with an existing route (${label})`);
        }
        for (const container of containerOwners.get(route) || []) {
            const isOwnContainer = (container.items || []).some(
                (child) => child && (child as NavigationItem).originPath === doc.originPath,
            );
            if (!isOwnContainer) {
                throw new ValidationError(
                    `rewrites["${source}"] target "${route}" conflicts with the navigation group "${container.title}"`,
                );
            }
        }
    }

    const rendered = new Set(artifact.docs.map(sourceOf));
    for (const [container, source] of rewrittenContainers) {
        if (rendered.has(source)) {
            continue;
        }
        const route = normalizeRoutePath(container.path);
        const owner = routeOwners.get(route)?.[0];
        const groups = containerOwners.get(route) || [];
        if (owner || groups.length > 1) {
            const label = owner ? owner.label : `navigation group "${groups.find((item) => item.id !== container.id)?.title ?? route}"`;
            throw new ValidationError(`rewrites["${source}"] target "${route}" conflicts with an existing route (${label})`);
        }
    }
}
