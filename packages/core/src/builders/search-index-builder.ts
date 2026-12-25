import { toolkit } from '@docgeni/toolkit';
import { DocgeniContext } from '../docgeni.interface';
import { ApiDeclaration, ComponentDocItem, NavigationItem, PropertyDeclaration, SearchIndex, SearchIndexEntry } from '../interfaces';
import { LibraryComponent } from '../types';
import { LocaleNavigationArtifact } from './navs/navigation-types';

export const SEARCH_INDEX_VERSION = 1;

const HTML_ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
};

function toRawText(value: unknown): string {
    if (value === undefined || value === null) {
        return '';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => toRawText(item)).join('');
    }
    if (typeof value === 'object') {
        const text = (value as { text?: unknown }).text;
        if (text !== undefined) {
            return toRawText(text);
        }
    }
    return `${value}`;
}

/**
 * Convert rendered HTML (markdown output, API descriptions) into plain text for indexing.
 * API descriptions can also be rich text arrays produced by the ngdoc parser.
 */
export function htmlToPlainText(html?: unknown): string {
    const raw = toRawText(html);
    if (!raw) {
        return '';
    }
    return decodeHtmlEntities(
        raw
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<br\s*\/?>/gi, ' ')
            .replace(/<\/(p|div|section|article|li|ul|ol|tr|td|th|h[1-6]|pre|blockquote|table)>/gi, ' ')
            .replace(/<[^>]+>/g, ' '),
    )
        .replace(/\s+/g, ' ')
        .trim();
}

export function decodeHtmlEntities(text: string): string {
    return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
        if (entity.startsWith('#x') || entity.startsWith('#X')) {
            const codePoint = Number.parseInt(entity.slice(2), 16);
            return codePoint < 0 || codePoint > 0x10ffff ? match : String.fromCodePoint(codePoint);
        }
        if (entity.startsWith('#')) {
            const codePoint = Number.parseInt(entity.slice(1), 10);
            return codePoint < 0 || codePoint > 0x10ffff ? match : String.fromCodePoint(codePoint);
        }
        return HTML_ENTITIES[entity] ?? match;
    });
}

function joinRoutePath(basePath: string, segment: string): string {
    if (!basePath) {
        return segment;
    }
    return `${basePath.replace(/\/+$/, '')}/${segment.replace(/^\/+/, '')}`;
}

function getDocSourceFile(docgeni: DocgeniContext, originPath?: string) {
    if (!originPath || !docgeni.docsBuilder) {
        return undefined;
    }
    return docgeni.docsBuilder.getDocs().find((doc) => doc.relative === originPath);
}

function findComponent(docgeni: DocgeniContext, locale: string, docItem: ComponentDocItem): LibraryComponent | undefined {
    const libraries = docgeni.librariesBuilder?.libraries || [];
    for (const library of libraries) {
        for (const component of library.components.values()) {
            const componentDocItem = component.getDocItem(locale) as ComponentDocItem;
            if (componentDocItem === docItem) {
                return component;
            }
        }
    }
    return undefined;
}

function appendHeadingEntries(entries: SearchIndexEntry[], docItem: NavigationItem, basePath: string, pageId: string, pagePath: string) {
    for (const heading of docItem.headings || []) {
        if (!heading?.name) {
            continue;
        }
        const headingId = heading.id || heading.name;
        entries.push({
            id: headingId,
            title: heading.name,
            path: `${basePath}#${headingId}`,
            kind: 'heading',
            pageId,
            pageTitle: docItem.title || '',
            pagePath,
        });
    }
}

function propertyTypeToString(type: PropertyDeclaration['type']): string {
    if (!type) {
        return '';
    }
    if (typeof type === 'string') {
        return type;
    }
    const parts = [type.name, type.kindName, ...(type.options || [])].filter((part) => part !== undefined && part !== null);
    return parts.map((part) => String(part)).join(' ');
}

function apiDeclarationToSearchText(declaration: ApiDeclaration): string {
    const parts: string[] = [];
    const push = (...values: Array<string | number | undefined | null>) => {
        values.forEach((value) => {
            if (value !== undefined && value !== null && `${value}`.trim()) {
                parts.push(`${value}`);
            }
        });
    };

    push(declaration.type, declaration.name, declaration.className, declaration.selector, declaration.exportAs);
    push(htmlToPlainText(declaration.description));

    (declaration.properties || []).forEach((property) => {
        push(
            property.name,
            property.aliasName,
            property.kind,
            propertyTypeToString(property.type),
            property.default,
            htmlToPlainText(property.description),
        );
        if (property.tags) {
            Object.values(property.tags).forEach((tag) => {
                push(tag?.name);
                (tag?.text || []).forEach((item) => push(item?.text));
            });
        }
    });

    (declaration.methods || []).forEach((method) => {
        push(method.name, htmlToPlainText(method.description));
        (method.parameters || []).forEach((parameter) => {
            push(parameter.name, parameter.type, htmlToPlainText(parameter.description), parameter.comment);
        });
        Object.entries(method.params || {}).forEach(([name, parameter]) => {
            push(name, parameter?.type, htmlToPlainText(parameter?.description), parameter?.comment);
        });
        if (method.returnValue) {
            push(method.returnValue.type, htmlToPlainText(method.returnValue.description));
        }
    });

    return parts.join(' ');
}

function buildDocEntries(docgeni: DocgeniContext, docItem: NavigationItem, entries: SearchIndexEntry[]) {
    const pagePath = docItem.path || '';
    const pageId = docItem.id || pagePath || docItem.title || '';
    const docFile = getDocSourceFile(docgeni, docItem.originPath);
    const content = typeof docItem.searchText === 'string' ? docItem.searchText : htmlToPlainText(docFile?.output);

    entries.push({
        id: pageId,
        title: docItem.title || '',
        path: pagePath,
        kind: 'page',
        content,
    });
    appendHeadingEntries(entries, docItem, pagePath, pageId, pagePath);
}

function buildComponentEntries(docgeni: DocgeniContext, locale: string, docItem: NavigationItem, entries: SearchIndexEntry[]) {
    const componentPath = docItem.path || '';
    const component = findComponent(docgeni, locale, docItem);
    const defaultLocale = docgeni.config.defaultLocale;
    const overviewHtml =
        component?.getOverviewContent(locale) ||
        (defaultLocale && locale !== defaultLocale ? component?.getOverviewContent(defaultLocale) : '');
    const hasOverview = !!(docItem.overview || overviewHtml);
    const overviewPath = hasOverview ? joinRoutePath(componentPath, 'overview') : componentPath;
    const pageId = docItem.id || componentPath || docItem.title || '';

    entries.push({
        id: pageId,
        title: docItem.title || '',
        path: overviewPath,
        kind: hasOverview ? 'overview' : 'page',
        content: htmlToPlainText(overviewHtml),
    });
    appendHeadingEntries(entries, docItem, overviewPath, pageId, overviewPath);

    const apiDocs =
        component?.getApiDocs(locale) || (defaultLocale && locale !== defaultLocale ? component?.getApiDocs(defaultLocale) : []) || [];
    const apiPath = joinRoutePath(componentPath, 'api');
    apiDocs.forEach((declaration) => {
        const declarationTitle = declaration.name || declaration.className || docItem.title || '';
        const anchor = declaration.name ? `#${declaration.name}` : '';
        entries.push({
            id: `${pageId}-api-${declaration.name || declaration.className || declaration.type || entries.length}`,
            title: declarationTitle,
            path: `${apiPath}${anchor}`,
            kind: 'api',
            content: apiDeclarationToSearchText(declaration),
            pageId,
            pageTitle: docItem.title || '',
            pagePath: apiPath,
        });
    });
}

export function buildSearchIndex(docgeni: DocgeniContext, locale: string, artifact: LocaleNavigationArtifact): SearchIndex {
    const entries: SearchIndexEntry[] = [];
    (artifact?.docs || []).forEach((docItem) => {
        if (!docItem || docItem.hidden) {
            return;
        }
        if ((docItem as ComponentDocItem).importSpecifier) {
            buildComponentEntries(docgeni, locale, docItem, entries);
        } else {
            buildDocEntries(docgeni, docItem, entries);
        }
    });
    return {
        version: SEARCH_INDEX_VERSION,
        locale,
        entries,
    };
}

export class SearchIndexBuilder {
    constructor(private docgeni: DocgeniContext) {}

    public build(locale: string, artifact: LocaleNavigationArtifact): SearchIndex {
        return buildSearchIndex(this.docgeni, locale, artifact);
    }

    public async emit(artifacts: Record<string, LocaleNavigationArtifact>): Promise<void> {
        const assetsContentPath = this.docgeni.paths.absSiteAssetsContentPath;
        if (!assetsContentPath) {
            return;
        }
        for (const locale of Object.keys(artifacts || {})) {
            const indexPath = toolkit.path.resolve(assetsContentPath, `search-index-${locale}.json`);
            const index = this.build(locale, artifacts[locale]);
            await this.docgeni.host.writeFile(indexPath, JSON.stringify(index));
        }
    }
}
