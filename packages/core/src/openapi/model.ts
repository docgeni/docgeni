import { fs } from '@docgeni/toolkit';
import { DocgeniOpenApiGroupBy } from '../interfaces';
import { isPlainObject, OpenApiError } from './utils';
import { parseYamlDocument, RefResolver } from './resolver';

export const OPENAPI_HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'trace'];
export const OPENAPI_OTHER_GROUP_NAME = '其他';
export const OPENAPI_MODELS_GROUP_TITLE = '模型';

export interface OpenApiInfoModel {
    title: string;
    version: string;
    description?: string;
    termsOfService?: string;
    contact?: Record<string, any>;
    license?: Record<string, any>;
}

export interface OpenApiServerModel {
    url: string;
    description?: string;
    variables?: Record<string, any>;
    filePath: string;
}

export interface OpenApiTagDefinition {
    name: string;
    description?: string;
}

export interface OpenApiTagGroupModel {
    name: string;
    tags: string[];
}

export interface OpenApiParameterModel {
    name: string;
    in: string;
    required: boolean;
    description?: string;
    deprecated?: boolean;
    schema?: Record<string, any> | boolean;
    example?: unknown;
    examples?: Record<string, any>;
    content?: OpenApiMediaModel[];
    filePath: string;
    raw: Record<string, any>;
}

export interface OpenApiHeaderModel {
    name: string;
    description?: string;
    required?: boolean;
    deprecated?: boolean;
    schema?: Record<string, any> | boolean;
    example?: unknown;
    examples?: Record<string, any>;
    filePath: string;
}

export interface OpenApiMediaModel {
    mediaType: string;
    schema?: Record<string, any> | boolean;
    example?: unknown;
    examples?: Record<string, any>;
    encoding?: Record<string, any>;
    filePath: string;
}

export interface OpenApiRequestBodyModel {
    description?: string;
    required: boolean;
    content: OpenApiMediaModel[];
    filePath: string;
    raw: Record<string, any>;
}

export interface OpenApiResponseModel {
    status: string;
    description: string;
    headers: OpenApiHeaderModel[];
    content: OpenApiMediaModel[];
    filePath: string;
    raw: Record<string, any>;
}

export interface OpenApiSecuritySchemeModel {
    name: string;
    scheme: Record<string, any>;
    filePath: string;
}

export type OpenApiOperationKind = 'operation' | 'webhook' | 'callback';

export interface OpenApiCallbackBinding {
    name: string;
    expression: string;
    operations: OpenApiOperationModel[];
}

export interface OpenApiOperationModel {
    key: string;
    index: number;
    kind: OpenApiOperationKind;
    method: string;
    path: string;
    webhookName?: string;
    callbackName?: string;
    callbackExpression?: string;
    parentOperationKey?: string;
    parentOperationTitle?: string;
    parentRoutePath?: string;
    callbacks?: OpenApiCallbackBinding[];
    operationId?: string;
    title: string;
    summary?: string;
    description?: string;
    tags: string[];
    deprecated: boolean;
    parameters: OpenApiParameterModel[];
    requestBody?: OpenApiRequestBodyModel;
    responses: OpenApiResponseModel[];
    security: Array<Record<string, string[]>>;
    servers: OpenApiServerModel[];
    externalDocs?: { url?: string; description?: string };
    filePath: string;
    raw: Record<string, any>;
    pathItem: Record<string, any>;
    routeSegment?: string;
    routePath?: string;
    groupKeys: string[];
}

export interface OpenApiGroupModel {
    key: string;
    name: string;
    description?: string;
    operations: OpenApiOperationModel[];
    routeSegment?: string;
    routePath?: string;
    children?: OpenApiGroupModel[];
}

export interface OpenApiModelEntry {
    name: string;
    schema: Record<string, any> | boolean;
    filePath: string;
    routeSegment?: string;
    routePath?: string;
}

export interface OpenApiDocumentModel {
    filePath: string;
    document: Record<string, any>;
    resolver: RefResolver;
    info: OpenApiInfoModel;
    servers: OpenApiServerModel[];
    tags: OpenApiTagDefinition[];
    tagGroups: OpenApiTagGroupModel[];
    securitySchemes: Map<string, OpenApiSecuritySchemeModel>;
    security: Array<Record<string, string[]>>;
    operations: OpenApiOperationModel[];
    webhooks: OpenApiOperationModel[];
    callbackOperations: OpenApiOperationModel[];
    groups: OpenApiGroupModel[];
    models: OpenApiModelEntry[];
    modelMap: Map<string, OpenApiModelEntry>;
    groupBy: DocgeniOpenApiGroupBy;
}

function parseServers(raw: unknown, filePath: string): OpenApiServerModel[] {
    if (!Array.isArray(raw)) {
        return [];
    }
    return raw.filter(isPlainObject).map((server) => ({
        url: typeof server.url === 'string' ? server.url : '/',
        description: typeof server.description === 'string' ? server.description : undefined,
        variables: isPlainObject(server.variables) ? server.variables : undefined,
        filePath,
    }));
}

function parseSecurity(raw: unknown): Array<Record<string, string[]>> {
    if (!Array.isArray(raw)) {
        return [];
    }
    return raw.filter(isPlainObject).map((item) => {
        const requirement: Record<string, string[]> = {};
        Object.keys(item).forEach((key) => {
            const scopes = item[key];
            requirement[key] = Array.isArray(scopes) ? scopes.map((scope) => String(scope)) : [];
        });
        return requirement;
    });
}

function parseSecurityRequirementOrUndefined(raw: unknown): Array<Record<string, string[]>> | undefined {
    if (raw === undefined) {
        return undefined;
    }
    return parseSecurity(raw);
}

function parseExamples(raw: unknown): Record<string, any> | undefined {
    return isPlainObject(raw) ? raw : undefined;
}

function parseContent(rawContent: unknown, filePath: string, resolver: RefResolver): OpenApiMediaModel[] {
    if (!isPlainObject(rawContent)) {
        return [];
    }
    return Object.keys(rawContent)
        .sort()
        .map((mediaType) => {
            const rawMedia = rawContent[mediaType];
            if (!isPlainObject(rawMedia)) {
                return undefined;
            }
            const content: OpenApiMediaModel = {
                mediaType,
                schema: rawMedia.schema as Record<string, any> | boolean | undefined,
                example: rawMedia.example,
                examples: parseExamples(rawMedia.examples),
                encoding: isPlainObject(rawMedia.encoding) ? rawMedia.encoding : undefined,
                filePath,
            };
            return content;
        })
        .filter((item): item is OpenApiMediaModel => !!item);
}

function parseParameter(raw: unknown, baseFilePath: string, resolver: RefResolver): OpenApiParameterModel | undefined {
    const resolved = resolver.deref<Record<string, any>>(raw, baseFilePath);
    const value = resolved.value;
    if (!isPlainObject(value)) {
        throw new OpenApiError(`Invalid parameter in "${baseFilePath}": expected an object`);
    }
    const name = typeof value.name === 'string' ? value.name : undefined;
    const location = typeof value.in === 'string' ? value.in : undefined;
    if (!name || !location) {
        throw new OpenApiError(`Invalid parameter in "${baseFilePath}": both "name" and "in" are required`);
    }
    const content = parseContent(value.content, resolved.filePath, resolver);
    let schema = value.schema as Record<string, any> | boolean | undefined;
    if (schema === undefined && content.length && content[0].schema !== undefined) {
        schema = content[0].schema;
    }
    return {
        name,
        in: location,
        required: location === 'path' ? true : !!value.required,
        description: typeof value.description === 'string' ? value.description : undefined,
        deprecated: !!value.deprecated,
        schema,
        example: value.example,
        examples: parseExamples(value.examples),
        content: content.length ? content : undefined,
        filePath: resolved.filePath,
        raw: value,
    };
}

function parseParameters(raw: unknown, baseFilePath: string, resolver: RefResolver): OpenApiParameterModel[] {
    if (!Array.isArray(raw)) {
        return [];
    }
    return raw.map((item) => parseParameter(item, baseFilePath, resolver)).filter((item): item is OpenApiParameterModel => !!item);
}

function parseHeaders(raw: unknown, baseFilePath: string, resolver: RefResolver): OpenApiHeaderModel[] {
    if (!isPlainObject(raw)) {
        return [];
    }
    return Object.keys(raw)
        .sort()
        .map((name) => {
            const resolved = resolver.deref<Record<string, any>>(raw[name], baseFilePath);
            const value = resolved.value;
            if (!isPlainObject(value)) {
                return undefined;
            }
            return {
                name,
                description: typeof value.description === 'string' ? value.description : undefined,
                required: !!value.required,
                deprecated: !!value.deprecated,
                schema: value.schema,
                example: value.example,
                examples: parseExamples(value.examples),
                filePath: resolved.filePath,
            } as OpenApiHeaderModel;
        })
        .filter((item): item is OpenApiHeaderModel => !!item);
}

function parseRequestBody(raw: unknown, baseFilePath: string, resolver: RefResolver): OpenApiRequestBodyModel | undefined {
    if (raw === undefined || raw === null) {
        return undefined;
    }
    const resolved = resolver.deref<Record<string, any>>(raw, baseFilePath);
    const value = resolved.value;
    if (!isPlainObject(value)) {
        return undefined;
    }
    return {
        description: typeof value.description === 'string' ? value.description : undefined,
        required: !!value.required,
        content: parseContent(value.content, resolved.filePath, resolver),
        filePath: resolved.filePath,
        raw: value,
    };
}

function sortResponseStatuses(statuses: string[]): string[] {
    const numeric = statuses.filter((status) => /^\d+$/.test(status)).sort((a, b) => Number(a) - Number(b));
    const others = statuses
        .filter((status) => !/^\d+$/.test(status))
        .sort((a, b) => {
            if (a === 'default') {
                return 1;
            }
            if (b === 'default') {
                return -1;
            }
            return a.localeCompare(b);
        });
    return [...numeric, ...others];
}

function parseResponses(raw: unknown, baseFilePath: string, resolver: RefResolver): OpenApiResponseModel[] {
    if (!isPlainObject(raw)) {
        return [];
    }
    return sortResponseStatuses(Object.keys(raw)).map((status) => {
        const resolved = resolver.deref<Record<string, any>>(raw[status], baseFilePath);
        const value = resolved.value;
        const record = isPlainObject(value) ? value : {};
        return {
            status,
            description: typeof record.description === 'string' ? record.description : '',
            headers: parseHeaders(record.headers, resolved.filePath, resolver),
            content: parseContent(record.content, resolved.filePath, resolver),
            filePath: resolved.filePath,
            raw: record,
        };
    });
}

function parseTagGroups(raw: unknown): OpenApiTagGroupModel[] {
    if (!Array.isArray(raw)) {
        return [];
    }
    return raw
        .filter(isPlainObject)
        .map((item) => ({
            name: typeof item.name === 'string' ? item.name : '',
            tags: Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === 'string') : [],
        }))
        .filter((item) => !!item.name);
}

function parseTopLevelTags(raw: unknown): OpenApiTagDefinition[] {
    if (!Array.isArray(raw)) {
        return [];
    }
    return raw
        .filter(isPlainObject)
        .map((item) => ({
            name: typeof item.name === 'string' ? item.name : '',
            description: typeof item.description === 'string' ? item.description : undefined,
        }))
        .filter((item) => !!item.name);
}

function getPathGroupName(operationPath: string): string {
    const segment = operationPath
        .split('/')
        .map((item) => item.trim())
        .filter(Boolean)[0];
    return segment || OPENAPI_OTHER_GROUP_NAME;
}

function sortGroupNames(names: string[], preferredOrder: string[]): string[] {
    const orderMap = new Map(preferredOrder.map((name, index) => [name, index]));
    return names.slice().sort((a, b) => {
        if (a === OPENAPI_OTHER_GROUP_NAME && b !== OPENAPI_OTHER_GROUP_NAME) {
            return 1;
        }
        if (b === OPENAPI_OTHER_GROUP_NAME && a !== OPENAPI_OTHER_GROUP_NAME) {
            return -1;
        }
        const aIndex = orderMap.get(a);
        const bIndex = orderMap.get(b);
        if (aIndex !== undefined && bIndex !== undefined) {
            return aIndex - bIndex;
        }
        if (aIndex !== undefined) {
            return -1;
        }
        if (bIndex !== undefined) {
            return 1;
        }
        return a.localeCompare(b);
    });
}

interface OperationParseContext {
    specFilePath: string;
    resolver: RefResolver;
    servers: OpenApiServerModel[];
    globalSecurity: Array<Record<string, string[]>>;
    operationIdMap: Map<string, { method: string; path: string }>;
    operationIndex: { value: number };
}

function parsePathItemOperations(
    rawPathItem: unknown,
    operationPath: string,
    rootFilePath: string,
    kind: OpenApiOperationKind,
    context: OperationParseContext,
): OpenApiOperationModel[] {
    const resolvedPathItem = context.resolver.deref<Record<string, any>>(rawPathItem, rootFilePath);
    const pathItem = resolvedPathItem.value;
    if (!isPlainObject(pathItem)) {
        return [];
    }
    const pathItemFilePath = resolvedPathItem.filePath;
    const pathParameters = parseParameters(pathItem.parameters, pathItemFilePath, context.resolver);
    const operations: OpenApiOperationModel[] = [];
    for (const method of OPENAPI_HTTP_METHODS) {
        const rawOperation = pathItem[method];
        if (!isPlainObject(rawOperation)) {
            continue;
        }
        const operationFilePath = pathItemFilePath;
        let operationId: string | undefined;
        if (rawOperation.operationId !== undefined && rawOperation.operationId !== null) {
            const candidate = String(rawOperation.operationId).trim();
            if (candidate) {
                operationId = candidate;
                const duplicated = context.operationIdMap.get(operationId);
                if (duplicated) {
                    throw new OpenApiError(
                        `Duplicate operationId "${operationId}" in "${context.specFilePath}": ${duplicated.method.toUpperCase()} ${duplicated.path} and ${method.toUpperCase()} ${operationPath}`,
                    );
                }
                context.operationIdMap.set(operationId, { method, path: operationPath });
            }
        }
        const operationParameters = parseParameters(rawOperation.parameters, operationFilePath, context.resolver);
        const mergedParameters = new Map<string, OpenApiParameterModel>();
        pathParameters.forEach((parameter) => mergedParameters.set(`${parameter.in}:${parameter.name}`, parameter));
        operationParameters.forEach((parameter) => mergedParameters.set(`${parameter.in}:${parameter.name}`, parameter));
        const parameters = Array.from(mergedParameters.values());
        const requestBody = parseRequestBody(rawOperation.requestBody, operationFilePath, context.resolver);
        const responses = parseResponses(rawOperation.responses, operationFilePath, context.resolver);
        const operationSecurity = parseSecurityRequirementOrUndefined(rawOperation.security);
        const operationServersRaw = rawOperation.servers !== undefined ? rawOperation.servers : pathItem.servers;
        const operationServers = operationServersRaw !== undefined ? parseServers(operationServersRaw, operationFilePath) : context.servers;
        const rawTags = Array.isArray(rawOperation.tags)
            ? rawOperation.tags.filter((tag): tag is string => typeof tag === 'string' && !!tag.trim()).map((tag) => tag.trim())
            : [];
        const operationTags = rawTags.length ? Array.from(new Set(rawTags)) : [];
        const summary = typeof rawOperation.summary === 'string' && rawOperation.summary.trim() ? rawOperation.summary.trim() : undefined;
        const description =
            typeof rawOperation.description === 'string' && rawOperation.description.trim() ? rawOperation.description : undefined;
        const operationTitle = summary || operationId || `${method.toUpperCase()} ${operationPath}`;
        operations.push({
            key: `${kind}:${method.toUpperCase()} ${operationPath}`,
            index: context.operationIndex.value++,
            kind,
            method,
            path: operationPath,
            operationId,
            title: operationTitle,
            summary,
            description,
            tags: operationTags,
            deprecated: !!rawOperation.deprecated,
            parameters,
            requestBody,
            responses,
            security: operationSecurity !== undefined ? operationSecurity : context.globalSecurity,
            servers: operationServers,
            externalDocs: isPlainObject(rawOperation.externalDocs)
                ? {
                      url: typeof rawOperation.externalDocs.url === 'string' ? rawOperation.externalDocs.url : undefined,
                      description:
                          typeof rawOperation.externalDocs.description === 'string' ? rawOperation.externalDocs.description : undefined,
                  }
                : undefined,
            filePath: operationFilePath,
            raw: rawOperation,
            pathItem,
            groupKeys: [],
        });
    }
    return operations;
}

function parseOperationCallbacks(operation: OpenApiOperationModel, context: OperationParseContext): OpenApiCallbackBinding[] {
    const rawCallbacks = operation.raw.callbacks;
    if (rawCallbacks === undefined || rawCallbacks === null) {
        return [];
    }
    const resolvedCallbacks = context.resolver.deref<Record<string, any>>(rawCallbacks, operation.filePath);
    if (!isPlainObject(resolvedCallbacks.value)) {
        throw new OpenApiError(`Invalid callbacks on "${operation.key}" in "${context.specFilePath}": expected an object`);
    }
    const bindings: OpenApiCallbackBinding[] = [];
    Object.keys(resolvedCallbacks.value)
        .sort()
        .forEach((callbackName) => {
            const resolvedCallback = context.resolver.deref<Record<string, any>>(
                resolvedCallbacks.value[callbackName],
                resolvedCallbacks.filePath,
            );
            if (!isPlainObject(resolvedCallback.value)) {
                throw new OpenApiError(
                    `Invalid callback "${callbackName}" on "${operation.key}" in "${context.specFilePath}": expected an object`,
                );
            }
            Object.keys(resolvedCallback.value).forEach((expression) => {
                const operations = parsePathItemOperations(
                    resolvedCallback.value[expression],
                    expression,
                    resolvedCallback.filePath,
                    'callback',
                    context,
                );
                operations.forEach((callbackOperation) => {
                    callbackOperation.callbackName = callbackName;
                    callbackOperation.callbackExpression = expression;
                    callbackOperation.parentOperationKey = operation.key;
                    callbackOperation.parentOperationTitle = operation.title;
                });
                if (operations.length) {
                    bindings.push({ name: callbackName, expression, operations });
                }
            });
        });
    return bindings;
}

export async function loadOpenApiDocument(
    host: fs.DocgeniFsHost,
    specFilePath: string,
    groupBy: DocgeniOpenApiGroupBy = 'tag',
): Promise<OpenApiDocumentModel> {
    const specText = await host.readFile(specFilePath).catch((error) => {
        throw new OpenApiError(`Unable to read OpenAPI spec "${specFilePath}": ${error instanceof Error ? error.message : error}`);
    });
    const document = parseYamlDocument(specText, specFilePath);
    if (typeof document.openapi !== 'string') {
        const versionHint = document.swagger ? ` (found Swagger ${document.swagger})` : '';
        throw new OpenApiError(
            `Unsupported OpenAPI document "${specFilePath}"${versionHint}: missing "openapi" version, only OpenAPI 3.x is supported`,
        );
    }
    if (!/^3\.\d+(\.\d+)?/.test(document.openapi.trim())) {
        throw new OpenApiError(`Unsupported OpenAPI version "${document.openapi}" in "${specFilePath}": only OpenAPI 3.x is supported`);
    }
    if (document.paths !== undefined && !isPlainObject(document.paths)) {
        throw new OpenApiError(`Invalid OpenAPI spec "${specFilePath}": "paths" must be an object`);
    }
    if (document.webhooks !== undefined && !isPlainObject(document.webhooks)) {
        throw new OpenApiError(`Invalid OpenAPI spec "${specFilePath}": "webhooks" must be an object`);
    }

    const resolver = new RefResolver(host, specFilePath, document);
    await resolver.loadAllReferences();

    const infoRecord = isPlainObject(document.info) ? document.info : {};
    const info: OpenApiInfoModel = {
        title: typeof infoRecord.title === 'string' && infoRecord.title.trim() ? infoRecord.title.trim() : 'OpenAPI',
        version:
            typeof infoRecord.version === 'string'
                ? infoRecord.version
                : infoRecord.version !== undefined && infoRecord.version !== null
                  ? String(infoRecord.version)
                  : '',
        description: typeof infoRecord.description === 'string' ? infoRecord.description : undefined,
        termsOfService: typeof infoRecord.termsOfService === 'string' ? infoRecord.termsOfService : undefined,
        contact: isPlainObject(infoRecord.contact) ? infoRecord.contact : undefined,
        license: isPlainObject(infoRecord.license) ? infoRecord.license : undefined,
    };

    const rootFilePath = resolver.rootPath;
    const servers = parseServers(document.servers, rootFilePath);
    const globalSecurity = parseSecurity(document.security);
    const tags = parseTopLevelTags(document.tags);
    const tagGroups = parseTagGroups(document['x-tagGroups']);

    const securitySchemes = new Map<string, OpenApiSecuritySchemeModel>();
    const rawSecuritySchemes =
        isPlainObject(document.components) && isPlainObject(document.components.securitySchemes) ? document.components.securitySchemes : {};
    for (const name of Object.keys(rawSecuritySchemes)) {
        const resolved = resolver.deref<Record<string, any>>(rawSecuritySchemes[name], rootFilePath);
        if (isPlainObject(resolved.value)) {
            securitySchemes.set(name, {
                name,
                scheme: resolved.value,
                filePath: resolved.filePath,
            });
        }
    }

    const operations: OpenApiOperationModel[] = [];
    const webhooks: OpenApiOperationModel[] = [];
    const callbackOperations: OpenApiOperationModel[] = [];
    const operationIdMap = new Map<string, { method: string; path: string }>();
    const paths = isPlainObject(document.paths) ? document.paths : {};
    const parseContext: OperationParseContext = {
        specFilePath,
        resolver,
        servers,
        globalSecurity,
        operationIdMap,
        operationIndex: { value: 0 },
    };
    for (const operationPath of Object.keys(paths).sort()) {
        const pathOperations = parsePathItemOperations(paths[operationPath], operationPath, rootFilePath, 'operation', parseContext);
        pathOperations.forEach((operation) => {
            operation.key = `${operation.method.toUpperCase()} ${operation.path}`;
            const callbacks = parseOperationCallbacks(operation, parseContext);
            if (callbacks.length) {
                operation.callbacks = callbacks;
                callbacks.forEach((binding) => callbackOperations.push(...binding.operations));
            }
            operations.push(operation);
        });
    }

    const webhookItems = isPlainObject(document.webhooks) ? document.webhooks : {};
    for (const webhookName of Object.keys(webhookItems).sort()) {
        const resolvedWebhook = resolver.deref<Record<string, any>>(webhookItems[webhookName], rootFilePath);
        if (!isPlainObject(resolvedWebhook.value)) {
            throw new OpenApiError(`Invalid webhook "${webhookName}" in "${specFilePath}": expected a path item object`);
        }
        const webhookOperations = parsePathItemOperations(
            resolvedWebhook.value,
            webhookName,
            resolvedWebhook.filePath,
            'webhook',
            parseContext,
        );
        webhookOperations.forEach((operation) => {
            operation.webhookName = webhookName;
            const callbacks = parseOperationCallbacks(operation, parseContext);
            if (callbacks.length) {
                operation.callbacks = callbacks;
                callbacks.forEach((binding) => callbackOperations.push(...binding.operations));
            }
            webhooks.push(operation);
        });
    }

    const groupMap = new Map<string, OpenApiGroupModel>();
    const ensureGroup = (name: string, description?: string): OpenApiGroupModel => {
        let group = groupMap.get(name);
        if (!group) {
            group = { key: name, name, description, operations: [] };
            groupMap.set(name, group);
        }
        if (!group.description && description) {
            group.description = description;
        }
        return group;
    };

    if (groupBy === 'path') {
        operations.forEach((operation) => {
            const groupName = getPathGroupName(operation.path);
            operation.groupKeys = [groupName];
            ensureGroup(groupName).operations.push(operation);
        });
    } else {
        const tagDescriptionMap = new Map<string, string>();
        tags.forEach((tag) => {
            if (tag.description) {
                tagDescriptionMap.set(tag.name, tag.description);
            }
        });
        operations.forEach((operation) => {
            const tagNames = operation.tags.length ? operation.tags : [OPENAPI_OTHER_GROUP_NAME];
            operation.groupKeys = tagNames;
            tagNames.forEach((tagName) => {
                ensureGroup(tagName, tagDescriptionMap.get(tagName)).operations.push(operation);
            });
        });
    }

    const preferredGroupNames = groupBy === 'path' ? [] : tags.map((tag) => tag.name).filter((name) => groupMap.has(name));
    const sortedGroupNames = sortGroupNames(Array.from(groupMap.keys()), preferredGroupNames);
    const groups = sortedGroupNames.map((groupName) => groupMap.get(groupName)!);

    const models: OpenApiModelEntry[] = [];
    const rawSchemas = isPlainObject(document.components) && isPlainObject(document.components.schemas) ? document.components.schemas : {};
    Object.keys(rawSchemas)
        .sort()
        .forEach((name) => {
            const schema = rawSchemas[name];
            if (isPlainObject(schema) || typeof schema === 'boolean') {
                models.push({
                    name,
                    schema: schema as Record<string, any> | boolean,
                    filePath: rootFilePath,
                });
            }
        });
    const modelMap = new Map(models.map((item) => [item.name, item]));

    return {
        filePath: rootFilePath,
        document,
        resolver,
        info,
        servers,
        tags,
        tagGroups,
        securitySchemes,
        security: globalSecurity,
        operations,
        webhooks,
        callbackOperations,
        groups,
        models,
        modelMap,
        groupBy,
    };
}
