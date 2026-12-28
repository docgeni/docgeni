import { toolkit } from '@docgeni/toolkit';
import { dirname, normalize } from '@angular-devkit/core';
import { Subscription } from 'rxjs';
import { DocItem, DocgeniConfig, DocgeniNavItem, DocgeniOpenApiConfig, DocItemToc, NavigationItem } from '../interfaces';
import { DocgeniContext } from '../docgeni.interface';
import { loadOpenApiDocument, OPENAPI_OTHER_GROUP_NAME, OpenApiDocumentModel, OpenApiGroupModel, OpenApiOperationModel } from './model';
import { openApiGroupTitle, openApiLabel } from './labels';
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

function localeSpecPath(specPath: string, locale: string): string {
    const match = specPath.match(/^(.*)(\.[^./\\]+)$/);
    if (!match) {
        return `${specPath}.${locale}`;
    }
    return `${match[1]}.${locale}${match[2]}`;
}

async function resolveLocaleSpecPath(
    host: DocgeniContext['host'],
    defaultSpecPath: string,
    locale: string,
    defaultLocale: string | undefined,
): Promise<string> {
    if (!locale || locale === defaultLocale) {
        return defaultSpecPath;
    }
    const candidate = localeSpecPath(defaultSpecPath, locale);
    if (await host.exists(candidate)) {
        return candidate;
    }
    return defaultSpecPath;
}

function normalizeBasePath(value?: string): string {
    const cleaned = (value || '')
        .trim()
        .replace(/^\/+|\/+$/g, '')
        .replace(/\/+/g, '/');
    return cleaned || 'openapi';
}

interface OpenApiSource {
    config: DocgeniOpenApiConfig;
    legacy: boolean;
    label: string;
    bindingPath: string;
}

function collectOpenApiSources(config: DocgeniConfig): OpenApiSource[] {
    if ((config as DocgeniConfig & { openapis?: unknown }).openapis !== undefined) {
        throw new OpenApiError('OpenAPI configuration "openapis" is not supported; use "openapi" as an object or an array');
    }
    if (!config.openapi) {
        return [];
    }
    const single = !Array.isArray(config.openapi);
    const items = single ? [config.openapi as DocgeniOpenApiConfig] : (config.openapi as DocgeniOpenApiConfig[]);
    return items.map((item, index) => {
        const label = single ? 'openapi' : `openapi[${index}]`;
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            throw new OpenApiError(`OpenAPI configuration "${label}" must be an object`);
        }
        return {
            config: item,
            legacy: single,
            label,
            bindingPath: normalizeBasePath(item.path),
        };
    });
}

function validateOpenApiConfig(source: OpenApiSource): void {
    const { config, label } = source;
    if (!config.spec || typeof config.spec !== 'string' || !config.spec.trim()) {
        throw new OpenApiError(`OpenAPI configuration requires a non-empty "${label}.spec" path`);
    }
    const groupBy = config.groupBy || 'tag';
    if (!['tag', 'path'].includes(groupBy)) {
        throw new OpenApiError(`Unsupported ${label}.groupBy "${groupBy}": expected "tag" or "path"`);
    }
    if (config.toc !== undefined && typeof config.toc !== 'boolean') {
        throw new OpenApiError(`Unsupported ${label}.toc "${String(config.toc)}": expected a boolean`);
    }
    if (config.servers !== undefined && typeof config.servers !== 'boolean') {
        throw new OpenApiError(`Unsupported ${label}.servers "${String(config.servers)}": expected a boolean`);
    }
}

function bindOpenApiNavs(sources: OpenApiSource[], navs: Array<DocgeniNavItem | null> | undefined): Map<string, DocgeniNavItem> {
    const byPath = new Map<string, OpenApiSource>();
    sources.forEach((source) => {
        if (byPath.has(source.bindingPath)) {
            throw new OpenApiError(`Duplicate OpenAPI path "${source.bindingPath}"`);
        }
        byPath.set(source.bindingPath, source);
    });

    const bound = new Map<string, DocgeniNavItem>();
    (navs || []).forEach((nav) => {
        if (!nav || nav.isExternal || nav.openapi === undefined || nav.openapi === false) {
            return;
        }
        let source: OpenApiSource | undefined;
        if (nav.openapi === true) {
            source = sources.find((item) => item.legacy);
            if (!source) {
                throw new OpenApiError('Nav openapi: true requires "openapi" to be a single object');
            }
        } else if (typeof nav.openapi === 'string') {
            if (!nav.openapi.trim()) {
                throw new OpenApiError('Nav openapi path must be a non-empty string');
            }
            const bindingPath = normalizeBasePath(nav.openapi);
            source = byPath.get(bindingPath);
            if (!source) {
                throw new OpenApiError(`Nav openapi "${nav.openapi}" does not match any OpenAPI path`);
            }
        } else {
            throw new OpenApiError(`Unsupported nav openapi "${String(nav.openapi)}": expected true or an OpenAPI path`);
        }
        const existing = bound.get(source.bindingPath);
        if (existing) {
            throw new OpenApiError(`OpenAPI path "${source.bindingPath}" is bound by more than one nav channel`);
        }
        bound.set(source.bindingPath, nav);
    });
    return bound;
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

function assignOperationRoute(
    operation: OpenApiOperationModel,
    basePath: string,
    folder: string,
    fallback: string,
    usedSegments: Set<string>,
): void {
    const baseSegment = operation.operationId
        ? sanitizeSegment(operation.operationId, fallback)
        : sanitizeSegment(
              operation.kind === 'callback'
                  ? `${operation.parentOperationKey || 'callback'}-${operation.callbackName || 'callback'}-${operation.method}-${operation.path}`
                  : `${operation.method}-${operation.path}`,
              fallback,
          );
    const routeSegment = uniqueSegment(baseSegment, usedSegments);
    operation.routeSegment = routeSegment;
    operation.routePath = `${basePath}/${folder}/${routeSegment}`;
}

function assignRoutes(model: OpenApiDocumentModel, basePath: string): void {
    const usedOperationSegments = new Set<string>();
    model.operations.forEach((operation: OpenApiOperationModel, index: number) => {
        assignOperationRoute(operation, basePath, 'operations', `operation-${index + 1}`, usedOperationSegments);
    });
    const usedWebhookSegments = new Set<string>();
    model.webhooks.forEach((operation: OpenApiOperationModel, index: number) => {
        assignOperationRoute(operation, basePath, 'webhooks', `webhook-${index + 1}`, usedWebhookSegments);
    });
    const usedCallbackSegments = new Set<string>();
    model.callbackOperations.forEach((operation: OpenApiOperationModel, index: number) => {
        assignOperationRoute(operation, basePath, 'callbacks', `callback-${index + 1}`, usedCallbackSegments);
    });
    const routeByKey = new Map(model.operations.map((operation) => [operation.key, operation.routePath]));
    model.callbackOperations.forEach((operation) => {
        operation.parentRoutePath = operation.parentOperationKey ? routeByKey.get(operation.parentOperationKey) : undefined;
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
    private models: OpenApiDocumentModel[] = [];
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
        return this.models[0];
    }

    public async run(): Promise<void> {
        this.artifacts = {};
        this.models = [];
        const sources = collectOpenApiSources(this.docgeni.config);
        if (!sources.length) {
            return;
        }
        sources.forEach((source) => validateOpenApiConfig(source));
        const boundNavs = bindOpenApiNavs(sources, this.docgeni.config.navs);

        const assetsContentPath = this.docgeni.paths.absSiteAssetsContentPath;
        const locales = this.docgeni.config.locales?.length
            ? this.docgeni.config.locales
            : [{ key: this.docgeni.config.defaultLocale || 'en-us', name: this.docgeni.config.defaultLocale || 'en-us' }];
        const defaultLocale = this.docgeni.config.defaultLocale;
        const inlineContent = this.docgeni.config.renderMode === 'ssg';
        const usedChannelPaths = new Set<string>();
        const built: Array<{
            source: OpenApiSource;
            basePath: string;
            configuredTitle?: string;
            showToc: boolean;
            showServers: boolean;
            pageToc: DocItemToc;
            groupBy: 'tag' | 'path';
            defaultSpecPath: string;
        }> = [];

        for (const source of sources) {
            const config = source.config;
            const groupBy = config.groupBy || 'tag';
            const showToc = config.toc === true;
            const showServers = config.servers !== false;
            const pageToc: DocItemToc = showToc
                ? this.docgeni.config.toc === 'menu' || this.docgeni.config.toc === 'content'
                    ? this.docgeni.config.toc
                    : 'content'
                : false;
            const configuredChannel = boundNavs.get(source.bindingPath);
            const defaultSpecPath = this.docgeni.paths.getAbsPath(config.spec);
            const basePath = normalizeBasePath(configuredChannel?.path || config.path);
            if (usedChannelPaths.has(basePath)) {
                throw new OpenApiError(`Duplicate OpenAPI channel path "${basePath}"`);
            }
            usedChannelPaths.add(basePath);
            built.push({
                source,
                basePath,
                configuredTitle: config.title || configuredChannel?.title,
                showToc,
                showServers,
                pageToc,
                groupBy,
                defaultSpecPath,
            });
        }

        for (const locale of locales) {
            const linkPrefix = locale.key === defaultLocale ? '' : `${locale.key}/`;
            const navs: NavigationItem[] = [];
            const docs: DocItem[] = [];
            const contents: Record<string, string> = {};

            for (const item of built) {
                const specPath = await resolveLocaleSpecPath(this.docgeni.host, item.defaultSpecPath, locale.key, defaultLocale);
                const model = await loadOpenApiDocument(this.docgeni.host, specPath, item.groupBy);
                this.models.push(model);
                assignRoutes(model, item.basePath);
                const channelTitle = item.configuredTitle || model.info.title;
                const pages = renderOpenApiPages(model, item.basePath, linkPrefix, {
                    toc: item.showToc,
                    servers: item.showServers,
                    locale: locale.key,
                });
                const docItemByRoute = new Map<string, DocItem>();

                for (const page of pages) {
                    const slug = page.kind === 'overview' ? 'overview' : page.assetName;
                    const relativeAssetPath = `openapi/${locale.key}/${item.basePath}/${page.kind}/${slug}.html`;
                    if (assetsContentPath) {
                        const outputPath = toolkit.path.resolve(assetsContentPath, relativeAssetPath);
                        await this.docgeni.host.writeFile(outputPath, page.html);
                    }
                    const docItem: DocItem = {
                        id: `${item.basePath}-${page.kind}-${slug}`,
                        title: page.title,
                        subtitle: page.subtitle,
                        ...(page.description ? { description: page.description } : {}),
                        path: page.routePath,
                        channelPath: item.basePath,
                        contentPath: relativeAssetPath,
                        toc: item.pageToc,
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

                navs.push(this.buildChannelNav(model, item.basePath, channelTitle, docItemByRoute, locale.key));
            }

            this.artifacts[locale.key] = { navs, docs, contents: inlineContent ? contents : undefined };
        }
        this.watchSpecFiles(this.models);
    }

    private watchSpecFiles(models: OpenApiDocumentModel[]): void {
        if (!this.docgeni.watch) {
            return;
        }
        const loadedFiles = models.flatMap((model) => model.resolver.getLoadedFilePaths().map((file) => normalize(file)));
        const specDirs = new Set(models.map((model) => dirname(normalize(model.filePath))));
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
                return specDirs.has(dirname(filePath)) && /\.(?:ya?ml|json)$/i.test(filePath);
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
        locale: string,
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
            return createCategory(`${basePath}-group-${group.routeSegment || group.key}`, openApiGroupTitle(locale, group.name), children);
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
                            openApiLabel(locale, 'other'),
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

        const appendOperationGroup = (id: string, title: string, operations: OpenApiOperationModel[]) => {
            const groupItems: NavigationItem[] = [];
            operations.forEach((operation) => {
                const operationDoc = operation.routePath ? docItemByRoute.get(operation.routePath) : undefined;
                if (operationDoc) {
                    groupItems.push(
                        createNavDocItem(operationDoc, {
                            subtitle: undefined,
                            method: operation.method.toUpperCase(),
                        }),
                    );
                }
            });
            if (groupItems.length) {
                items.push(createCategory(id, title, groupItems));
            }
        };
        appendOperationGroup(`${basePath}-webhooks`, 'Webhook', model.webhooks);
        appendOperationGroup(`${basePath}-callbacks`, 'Callback', model.callbackOperations);

        if (model.models.length) {
            const modelItems: NavigationItem[] = [];
            model.models.forEach((entry) => {
                const modelDoc = entry.routePath ? docItemByRoute.get(entry.routePath) : undefined;
                if (modelDoc) {
                    modelItems.push(createNavDocItem(modelDoc));
                }
            });
            if (modelItems.length) {
                items.push(createCategory(`${basePath}-models`, openApiLabel(locale, 'models'), modelItems));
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
