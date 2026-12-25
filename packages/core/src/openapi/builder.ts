import { toolkit } from '@docgeni/toolkit';
import { dirname, normalize } from '@angular-devkit/core';
import { Subscription } from 'rxjs';
import { DocItem, DocgeniNavItem, DocItemToc, NavigationItem } from '../interfaces';
import { DocgeniContext } from '../docgeni.interface';
import {
    loadOpenApiDocument,
    OPENAPI_MODELS_GROUP_TITLE,
    OPENAPI_OTHER_GROUP_NAME,
    OpenApiDocumentModel,
    OpenApiGroupModel,
    OpenApiOperationModel,
} from './model';
import { renderOpenApiPages } from './renderer';
import { OpenApiError } from './utils';

interface LocaleOpenApiArtifact {
    navs: NavigationItem[];
    docs: DocItem[];
    /** Page HTML keyed by doc item id; only generated for SSG builds. */
    contents?: Record<string, string>;
}

function createNavDocItem(docItem: DocItem, overrides?: Partial<NavigationItem>): NavigationItem {
    const { content, searchText, ...rest } = docItem;
    return { ...rest, ...(overrides || {}) } as unknown as NavigationItem;
}

function normalizeBasePath(value?: string): string {
    const cleaned = (value || '')
        .trim()
        .replace(/^\/+|\/+$/g, '')
        .replace(/\/+/g, '/');
    return cleaned || 'openapi';
}

function sanitizeSegment(value: string, fallback: string): string {
    const sanitized = String(value || '')
        .trim()
        .replace(/[^A-Za-z0-9._~-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-.]+|[-.]+$/g, '');
    return sanitized || fallback;
}

function uniqueSegment(baseValue: string, usedSegments: Set<string>): string {
    let candidate = baseValue;
    let index = 2;
    while (usedSegments.has(candidate.toLowerCase())) {
        candidate = `${baseValue}-${index++}`;
    }
    usedSegments.add(candidate.toLowerCase());
    return candidate;
}

function assignRoutes(model: OpenApiDocumentModel, basePath: string): void {
    const usedOperationSegments = new Set<string>();
    model.operations.forEach((operation: OpenApiOperationModel, index: number) => {
        const fallback = `operation-${index + 1}`;
        const baseSegment = operation.operationId
            ? sanitizeSegment(operation.operationId, fallback)
            : sanitizeSegment(`${operation.method}-${operation.path}`, fallback);
        const routeSegment = uniqueSegment(baseSegment, usedOperationSegments);
        operation.routeSegment = routeSegment;
        operation.routePath = `${basePath}/operations/${routeSegment}`;
    });
    const usedGroupSegments = new Set<string>();
    model.groups.forEach((group: OpenApiGroupModel, index: number) => {
        const routeSegment = uniqueSegment(sanitizeSegment(group.name, `group-${index + 1}`), usedGroupSegments);
        group.routeSegment = routeSegment;
        group.routePath = `${basePath}/groups/${routeSegment}`;
    });
    const usedModelSegments = new Set<string>();
    model.models.forEach((entry, index) => {
        const routeSegment = uniqueSegment(sanitizeSegment(entry.name, `model-${index + 1}`), usedModelSegments);
        entry.routeSegment = routeSegment;
        entry.routePath = `${basePath}/models/${routeSegment}`;
    });
}

function createCategory(id: string, title: string, items: NavigationItem[]): NavigationItem {
    return {
        id,
        title,
        path: '',
        items,
    } as unknown as NavigationItem;
}

export class OpenApiBuilder {
    private artifacts: Record<string, LocaleOpenApiArtifact> = {};
    private model?: OpenApiDocumentModel;
    private watchSubscription?: Subscription;
    private watchedDirsKey = '';

    constructor(private docgeni: DocgeniContext) {}

    public getNavs(locale: string): NavigationItem[] {
        return this.artifacts[locale]?.navs || [];
    }

    public getDocs(locale: string): DocItem[] {
        return this.artifacts[locale]?.docs || [];
    }

    public getContents(locale: string): Record<string, string> | undefined {
        return this.artifacts[locale]?.contents;
    }

    public getModel(): OpenApiDocumentModel | undefined {
        return this.model;
    }

    public async run(): Promise<void> {
        this.artifacts = {};
        this.model = undefined;
        const config = this.docgeni.config.openapi;
        if (!config) {
            return;
        }
        if (!config.spec || typeof config.spec !== 'string' || !config.spec.trim()) {
            throw new OpenApiError('OpenAPI configuration requires a non-empty "openapi.spec" path');
        }
        const groupBy = config.groupBy || 'tag';
        if (!['tag', 'path'].includes(groupBy)) {
            throw new OpenApiError(`Unsupported openapi.groupBy "${groupBy}": expected "tag" or "path"`);
        }
        if (config.toc !== undefined && typeof config.toc !== 'boolean') {
            throw new OpenApiError(`Unsupported openapi.toc "${String(config.toc)}": expected a boolean`);
        }
        if (config.servers !== undefined && typeof config.servers !== 'boolean') {
            throw new OpenApiError(`Unsupported openapi.servers "${String(config.servers)}": expected a boolean`);
        }
        const showToc = config.toc === true;
        const showServers = config.servers !== false;
        const pageToc: DocItemToc = showToc
            ? this.docgeni.config.toc === 'menu' || this.docgeni.config.toc === 'content'
                ? this.docgeni.config.toc
                : 'content'
            : false;
        const configuredChannel = (this.docgeni.config.navs || []).find(
            (nav): nav is DocgeniNavItem => !!nav && !nav.isExternal && nav.openapi === true,
        );
        const specPath = this.docgeni.paths.getAbsPath(config.spec);
        const model = await loadOpenApiDocument(this.docgeni.host, specPath, groupBy);
        this.model = model;
        const basePath = normalizeBasePath(configuredChannel?.path || config.path);
        const channelTitle = config.title || configuredChannel?.title || model.info.title;
        assignRoutes(model, basePath);

        const assetsContentPath = this.docgeni.paths.absSiteAssetsContentPath;
        const locales = this.docgeni.config.locales?.length
            ? this.docgeni.config.locales
            : [{ key: this.docgeni.config.defaultLocale || 'en-us', name: this.docgeni.config.defaultLocale || 'en-us' }];
        const defaultLocale = this.docgeni.config.defaultLocale;
        const inlineContent = this.docgeni.config.renderMode === 'ssg';

        for (const locale of locales) {
            const linkPrefix = locale.key === defaultLocale ? '' : `${locale.key}/`;
            const pages = renderOpenApiPages(model, basePath, linkPrefix, { toc: showToc, servers: showServers });
            const docItemByRoute = new Map<string, DocItem>();
            const docs: DocItem[] = [];
            const contents: Record<string, string> = {};

            for (const page of pages) {
                const slug = page.kind === 'overview' ? 'overview' : page.assetName;
                const relativeAssetPath = `openapi/${locale.key}/${page.kind}/${slug}.html`;
                if (assetsContentPath) {
                    const outputPath = toolkit.path.resolve(assetsContentPath, relativeAssetPath);
                    await this.docgeni.host.writeFile(outputPath, page.html);
                }
                const docItem: DocItem = {
                    id: `${basePath}-${page.kind}-${slug}`,
                    title: page.title,
                    subtitle: page.subtitle,
                    path: page.routePath,
                    channelPath: basePath,
                    contentPath: relativeAssetPath,
                    toc: pageToc,
                    headings: page.headings,
                    searchText: page.searchText,
                    ...(page.kind === 'overview' && model.info.version ? { version: `v${model.info.version}` } : {}),
                };
                if (inlineContent) {
                    contents[docItem.id] = page.html;
                }
                docItemByRoute.set(page.routePath, docItem);
                docs.push(docItem);
            }

            const navs = [this.buildChannelNav(model, basePath, channelTitle, docItemByRoute)];
            this.artifacts[locale.key] = { navs, docs, contents: inlineContent ? contents : undefined };
        }
        this.watchSpecFiles(model);
    }

    private watchSpecFiles(model: OpenApiDocumentModel): void {
        if (!this.docgeni.watch) {
            return;
        }
        const loadedFiles = model.resolver.getLoadedFilePaths().map((file) => normalize(file));
        const specDir = dirname(normalize(model.filePath));
        const dirs = Array.from(new Set(loadedFiles.map((file) => dirname(file))));
        const key = dirs.slice().sort().join('|');
        if (this.watchSubscription && key === this.watchedDirsKey) {
            return;
        }
        this.watchSubscription?.unsubscribe();
        this.watchedDirsKey = key;
        const loadedSet = new Set(loadedFiles);
        this.watchSubscription = this.docgeni.host.watchAggregated(dirs, { ignoreInitial: true }).subscribe((events) => {
            const relevant = events.filter((event) => {
                const filePath = normalize(String(event.path));
                if (loadedSet.has(filePath)) {
                    return true;
                }
                return dirname(filePath) === specDir && /\.(?:ya?ml|json)$/i.test(filePath);
            });
            if (relevant.length) {
                this.docgeni.compile({ openapi: true, changes: relevant });
            }
        });
    }

    private buildChannelNav(
        model: OpenApiDocumentModel,
        basePath: string,
        channelTitle: string,
        docItemByRoute: Map<string, DocItem>,
    ): NavigationItem {
        const overviewDoc = docItemByRoute.get(basePath);
        const items: NavigationItem[] = [];
        if (overviewDoc) {
            items.push(createNavDocItem(overviewDoc));
        }

        const groupMap = new Map(model.groups.map((group) => [group.name, group]));
        const buildGroupItem = (group: OpenApiGroupModel): NavigationItem => {
            const children: NavigationItem[] = [];
            group.operations.forEach((operation) => {
                const operationDoc = operation.routePath ? docItemByRoute.get(operation.routePath) : undefined;
                if (operationDoc) {
                    children.push(
                        createNavDocItem(operationDoc, {
                            subtitle: undefined,
                            method: operation.method.toUpperCase(),
                        }),
                    );
                }
            });
            return createCategory(`${basePath}-group-${group.routeSegment || group.key}`, group.name, children);
        };

        if (model.groupBy === 'tag' && model.tagGroups.length) {
            const coveredGroups = new Set<string>();
            let tagGroupIndex = 0;
            model.tagGroups.forEach((tagGroup) => {
                const groupItems: NavigationItem[] = [];
                tagGroup.tags.forEach((tag) => {
                    const group = groupMap.get(tag);
                    if (group) {
                        coveredGroups.add(group.name);
                        groupItems.push(buildGroupItem(group));
                    }
                });
                if (groupItems.length) {
                    items.push(createCategory(`${basePath}-tag-group-${tagGroupIndex++}`, tagGroup.name, groupItems));
                }
            });
            const ungroupedGroups = model.groups.filter((group) => !coveredGroups.has(group.name));
            if (ungroupedGroups.length) {
                if (ungroupedGroups.length === 1 && ungroupedGroups[0].name === OPENAPI_OTHER_GROUP_NAME) {
                    items.push(buildGroupItem(ungroupedGroups[0]));
                } else {
                    items.push(
                        createCategory(
                            `${basePath}-ungrouped-groups`,
                            OPENAPI_OTHER_GROUP_NAME,
                            ungroupedGroups.map((group) => buildGroupItem(group)),
                        ),
                    );
                }
            }
        } else {
            model.groups.forEach((group) => {
                items.push(buildGroupItem(group));
            });
        }

        if (model.models.length) {
            const modelItems: NavigationItem[] = [];
            model.models.forEach((entry) => {
                const modelDoc = entry.routePath ? docItemByRoute.get(entry.routePath) : undefined;
                if (modelDoc) {
                    modelItems.push(createNavDocItem(modelDoc));
                }
            });
            if (modelItems.length) {
                items.push(createCategory(`${basePath}-models`, OPENAPI_MODELS_GROUP_TITLE, modelItems));
            }
        }

        return {
            id: `${basePath}-root`,
            title: channelTitle,
            path: basePath,
            channelPath: basePath,
            items,
        } as unknown as NavigationItem;
    }
}
