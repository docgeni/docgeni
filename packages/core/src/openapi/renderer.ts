import * as Prism from 'node-prismjs';
import { marked } from 'marked';
import { HeadingLink } from '../interfaces';
import { htmlToPlainText } from '../builders/search-index-builder';
import {
    OpenApiDocumentModel,
    OpenApiMediaModel,
    OpenApiModelEntry,
    OpenApiOperationModel,
    OpenApiParameterModel,
    OpenApiRequestBodyModel,
    OpenApiResponseModel,
    OpenApiServerModel,
} from './model';
import { isPlainObject } from './utils';
import {
    openApiColon,
    openApiGroupTitle,
    openApiLabel,
    openApiLabelColon,
    openApiListSeparator,
    openApiOperationCount,
    OpenApiLabelKey,
} from './labels';

export type OpenApiPageKind = 'overview' | 'group' | 'operation' | 'webhook' | 'callback' | 'model';

export interface RenderedOpenApiPage {
    kind: OpenApiPageKind;
    title: string;
    subtitle?: string;
    description?: string;
    routePath: string;
    assetName: string;
    html: string;
    searchText: string;
    headings: HeadingLink[];
}

interface RenderContext {
    model: OpenApiDocumentModel;
    linkPrefix: string;
    locale: string;
}

function t(ctx: RenderContext, key: OpenApiLabelKey): string {
    return openApiLabel(ctx.locale, key);
}

function tColon(ctx: RenderContext, key: OpenApiLabelKey): string {
    return openApiLabelColon(ctx.locale, key);
}

function colon(ctx: RenderContext): string {
    return openApiColon(ctx.locale);
}

function requiredStar(ctx: RenderContext): string {
    return `<span class="dg-openapi-required-star" title="${escapeAttr(t(ctx, 'required'))}">*</span>`;
}

const ANGLE_RIGHT_SVG = `<svg width="1em" height="1em" viewBox="0 0 16 16" version="1.1" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path d="M7.97815,11.49765 L7.9728,11.503 L2.2998,5.831 L3.1298,5 L7.97807731,9.84827731 L12.8255,5 L13.6565,5.831 L7.9835,11.503 L7.97815,11.49765 Z" fill="currentColor" transform="translate(7.978150, 8.251500) scale(-1, -1) rotate(-270.000000) translate(-7.978150, -8.251500)"></path></svg>`;

function renderArrow(): string {
    return `<span class="dg-openapi-arrow">${ANGLE_RIGHT_SVG}</span>`;
}

function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeAttr(value: unknown): string {
    return escapeHtml(value);
}

function stringifyValue(value: unknown): string {
    if (value === undefined) {
        return '';
    }
    if (typeof value === 'string') {
        return value;
    }
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
}

function stringifyPretty(value: unknown): string {
    if (typeof value === 'string') {
        return value;
    }
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

function renderMarkdown(text?: string): string {
    if (!text || !text.trim()) {
        return '';
    }
    return (marked.parse(text.trim(), { async: false, gfm: true }) as string).trim();
}

function highlightCode(code: string, language: string): string {
    try {
        const grammar = (Prism.languages as Record<string, any>)[language];
        if (grammar) {
            return Prism.highlight(code, grammar);
        }
    } catch {
        // fallback to escaped plain text
    }
    return escapeHtml(code);
}

function renderCodeBlock(code: string, language: string, title?: string): string {
    const header = title ? `<div class="dg-openapi-code-header"><span class="dg-openapi-code-title">${escapeHtml(title)}</span></div>` : '';
    return `<div class="dg-openapi-code">${header}<pre class="language-${escapeAttr(
        language,
    )}"><span class="code-block-actions"><code-copy></code-copy></span><code class="language-${escapeAttr(
        language,
    )}">${highlightCode(code, language)}</code></pre></div>`;
}

function linkTo(ctx: RenderContext, targetPath: string, text?: string, className = ''): string {
    const href = `${ctx.linkPrefix}${targetPath || ''}`;
    const classAttr = className ? ` class="${escapeAttr(className)}"` : '';
    return `<a${classAttr} href="${escapeAttr(href)}">${text === undefined ? escapeHtml(href) : text}</a>`;
}

function getModelNameByRef(ref: string, filePath: string, model: OpenApiDocumentModel): string | undefined {
    try {
        const target = model.resolver.resolveRefTarget(ref, filePath);
        if (target.filePath !== model.filePath) {
            return undefined;
        }
        let pointer = target.pointer;
        if (pointer.startsWith('#')) {
            pointer = pointer.slice(1);
        }
        const prefix = '/components/schemas/';
        if (!pointer.startsWith(prefix)) {
            return undefined;
        }
        const rest = pointer.slice(prefix.length);
        if (!rest || rest.includes('/')) {
            return undefined;
        }
        let name = rest;
        try {
            name = decodeURIComponent(name);
        } catch {
            // keep raw name
        }
        name = name.replace(/~1/g, '/').replace(/~0/g, '~');
        return model.modelMap.has(name) ? name : undefined;
    } catch {
        return undefined;
    }
}

function getRefLabel(ref: string): string {
    const fragment = ref.includes('#') ? ref.slice(ref.indexOf('#') + 1) : ref;
    const lastSegment = fragment.split('/').filter(Boolean).pop();
    if (!lastSegment) {
        return ref;
    }
    try {
        return decodeURIComponent(lastSegment).replace(/~1/g, '/').replace(/~0/g, '~');
    } catch {
        return lastSegment;
    }
}

function isComplexSchema(schema: unknown): boolean {
    if (!isPlainObject(schema)) {
        return false;
    }
    if (typeof schema.$ref === 'string') {
        return true;
    }
    return !!(
        schema.properties ||
        schema.additionalProperties !== undefined ||
        (Array.isArray(schema.allOf) && schema.allOf.length) ||
        (Array.isArray(schema.oneOf) && schema.oneOf.length) ||
        (Array.isArray(schema.anyOf) && schema.anyOf.length) ||
        schema.not ||
        schema.prefixItems ||
        (schema.items && isComplexSchema(schema.items))
    );
}

export function getSchemaTypeLabel(schema: unknown, filePath: string, model: OpenApiDocumentModel, depth = 0): string {
    if (typeof schema === 'boolean') {
        return schema ? 'any' : 'never';
    }
    if (!isPlainObject(schema)) {
        return 'any';
    }
    if (typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, model);
        if (modelName) {
            return modelName;
        }
        if (depth < 4) {
            try {
                const resolved = model.resolver.deref(schema, filePath);
                if (isPlainObject(resolved.value) && typeof resolved.value.$ref !== 'string') {
                    return getSchemaTypeLabel(resolved.value, resolved.filePath, model, depth + 1);
                }
            } catch {
                // fall through to ref label
            }
        }
        return getRefLabel(schema.$ref);
    }
    if (Array.isArray(schema.allOf) && schema.allOf.length) {
        return schema.allOf.map((item) => getSchemaTypeLabel(item, filePath, model, depth + 1)).join(' & ');
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        return schema.oneOf.map((item) => getSchemaTypeLabel(item, filePath, model, depth + 1)).join(' | ');
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        return schema.anyOf.map((item) => getSchemaTypeLabel(item, filePath, model, depth + 1)).join(' | ');
    }
    let type: unknown = schema.type;
    if (Array.isArray(type)) {
        return type.map((item) => String(item)).join(' | ');
    }
    if (!type) {
        if (schema.properties || schema.additionalProperties !== undefined) {
            type = 'object';
        } else if (schema.items) {
            type = 'array';
        } else if (schema.enum) {
            return 'enum';
        } else {
            return 'any';
        }
    }
    let label = String(type);
    if (type === 'array' && schema.items) {
        label = `array<${getSchemaTypeLabel(schema.items, filePath, model, depth + 1)}>`;
    }
    if (schema.format) {
        label += ` (${schema.format})`;
    }
    if (schema.nullable === true && !label.includes('null')) {
        label += ' | null';
    }
    return label;
}

function resolveSchemaValue(
    schema: unknown,
    filePath: string,
    model: OpenApiDocumentModel,
): { schema: Record<string, any> | boolean | undefined; filePath: string } {
    if (typeof schema === 'boolean') {
        return { schema, filePath };
    }
    if (!isPlainObject(schema)) {
        return { schema: undefined, filePath };
    }
    if (typeof schema.$ref === 'string') {
        try {
            const resolved = model.resolver.deref<Record<string, any> | boolean>(schema, filePath);
            return { schema: resolved.value, filePath: resolved.filePath };
        } catch {
            return { schema, filePath };
        }
    }
    return { schema, filePath };
}

function getSchemaDescription(schema: unknown, filePath: string, model: OpenApiDocumentModel): string {
    if (!isPlainObject(schema)) {
        return '';
    }
    if (typeof schema.description === 'string' && schema.description.trim()) {
        return schema.description;
    }
    if (typeof schema.$ref === 'string') {
        const resolved = resolveSchemaValue(schema, filePath, model);
        if (isPlainObject(resolved.schema) && typeof resolved.schema.description === 'string') {
            return resolved.schema.description;
        }
    }
    return '';
}

function renderSchemaMeta(schema: unknown, filePath: string, ctx: RenderContext): string {
    if (!isPlainObject(schema)) {
        return '';
    }
    const resolved = resolveSchemaValue(schema, filePath, ctx.model);
    const source = isPlainObject(resolved.schema) ? resolved.schema : schema;
    const parts: string[] = [];
    const add = (label: string, value: string) =>
        parts.push(`<span class="dg-openapi-meta-item"><strong>${escapeHtml(label)}${colon(ctx)}</strong>${value}</span>`);
    if (source.default !== undefined) {
        add(t(ctx, 'defaultValue'), `<code>${escapeHtml(stringifyValue(source.default))}</code>`);
    }
    if (source.example !== undefined) {
        add(t(ctx, 'example'), `<code>${escapeHtml(stringifyValue(source.example))}</code>`);
    }
    if (Array.isArray(source.examples) && source.examples.length) {
        add(t(ctx, 'example'), `<code>${escapeHtml(stringifyValue(source.examples[0]))}</code>`);
    }
    if (Array.isArray(source.enum) && source.enum.length) {
        add(
            t(ctx, 'enumValues'),
            source.enum.map((item: unknown) => `<code>${escapeHtml(stringifyValue(item))}</code>`).join(openApiListSeparator(ctx.locale)),
        );
    }
    if (source.const !== undefined) {
        add(t(ctx, 'constant'), `<code>${escapeHtml(stringifyValue(source.const))}</code>`);
    }
    const constraintKeys: Array<[string, string]> = [
        ['pattern', 'pattern'],
        ['minLength', 'minLength'],
        ['maxLength', 'maxLength'],
        ['minimum', 'minimum'],
        ['maximum', 'maximum'],
        ['exclusiveMinimum', 'exclusiveMinimum'],
        ['exclusiveMaximum', 'exclusiveMaximum'],
        ['multipleOf', 'multipleOf'],
        ['minItems', 'minItems'],
        ['maxItems', 'maxItems'],
        ['uniqueItems', 'uniqueItems'],
        ['minProperties', 'minProperties'],
        ['maxProperties', 'maxProperties'],
    ];
    constraintKeys.forEach(([key, label]) => {
        if (source[key] !== undefined) {
            add(label, `<code>${escapeHtml(stringifyValue(source[key]))}</code>`);
        }
    });
    if (source.readOnly) {
        parts.push(`<span class="dg-openapi-badge dg-openapi-badge-readonly">${t(ctx, 'readOnly')}</span>`);
    }
    if (source.writeOnly) {
        parts.push(`<span class="dg-openapi-badge dg-openapi-badge-writeonly">${t(ctx, 'writeOnly')}</span>`);
    }
    if (source.deprecated) {
        parts.push(`<span class="dg-openapi-badge dg-openapi-badge-deprecated">${t(ctx, 'deprecated')}</span>`);
    }
    if (parts.length === 0) {
        return '';
    }
    return `<div class="dg-openapi-schema-meta">${parts.join('<span class="dg-openapi-sep"> · </span>')}</div>`;
}

interface SchemaRenderOptions {
    depth?: number;
    stack?: string[];
    showDescription?: boolean;
    omitModelLink?: boolean;
    root?: boolean;
}

function isNestedSchema(schema: unknown, filePath: string, model: OpenApiDocumentModel): boolean {
    if (typeof schema === 'boolean' || !isPlainObject(schema)) {
        return false;
    }
    if (typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, model);
        if (modelName) {
            return true;
        }
        return true;
    }
    if (schema.properties || schema.additionalProperties !== undefined) {
        return true;
    }
    if (Array.isArray(schema.allOf) && schema.allOf.length) {
        return true;
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        return true;
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        return true;
    }
    if (schema.not) {
        return true;
    }
    if (Array.isArray(schema.prefixItems) && schema.prefixItems.length) {
        return true;
    }
    if (schema.items && isComplexSchema(schema.items)) {
        return true;
    }
    return false;
}

function renderPropertyBadges(property: unknown, ctx: RenderContext): string {
    if (!isPlainObject(property)) {
        return '';
    }
    return `${property.readOnly ? `<span class="dg-openapi-badge dg-openapi-badge-readonly">${t(ctx, 'readOnly')}</span>` : ''}${
        property.writeOnly ? `<span class="dg-openapi-badge dg-openapi-badge-writeonly">${t(ctx, 'writeOnly')}</span>` : ''
    }${property.deprecated ? `<span class="dg-openapi-badge dg-openapi-badge-deprecated">${t(ctx, 'deprecated')}</span>` : ''}`;
}

function renderPropertyType(property: unknown, filePath: string, ctx: RenderContext): string {
    const model = ctx.model;
    if (isPlainObject(property) && typeof property.$ref === 'string') {
        const modelName = getModelNameByRef(property.$ref, filePath, model);
        if (modelName) {
            const entry = model.modelMap.get(modelName)!;
            return `<a class="dg-openapi-model-link dg-openapi-type dg-openapi-type-ref" href="${escapeAttr(
                `${ctx.linkPrefix}${entry.routePath || ''}`,
            )}">${escapeHtml(modelName)}</a>`;
        }
    }
    const typeLabel = getSchemaTypeLabel(property, filePath, model);
    return `<span class="dg-openapi-type">${escapeHtml(typeLabel)}</span>`;
}

function renderSchemaProperty(
    name: string,
    property: unknown,
    filePath: string,
    ctx: RenderContext,
    options: { depth: number; stack: string[]; required: boolean },
): string {
    const model = ctx.model;
    const { depth, stack, required } = options;
    const description = getSchemaDescription(property, filePath, model);
    const descriptionHtml = description ? `<div class="dg-openapi-property-description">${renderMarkdown(description)}</div>` : '';
    const metaHtml = renderSchemaMeta(property, filePath, ctx);
    const typeHtml = renderPropertyType(property, filePath, ctx);
    const badges = renderPropertyBadges(property, ctx);
    const requiredStarHtml = required ? requiredStar(ctx) : '';
    const modelName =
        isPlainObject(property) && typeof property.$ref === 'string' ? getModelNameByRef(property.$ref, filePath, model) : undefined;
    const cycle = !!modelName && stack.includes(`model:${modelName}`);
    const cycleHint = cycle ? `<span class="dg-openapi-cycle-hint">${t(ctx, 'circularRef')}</span>` : '';
    const nested = !cycle && isNestedSchema(property, filePath, model);
    const head = `<span class="dg-openapi-property-name">${escapeHtml(name)}</span>${typeHtml}${badges}${cycleHint}${requiredStarHtml}`;

    if (nested) {
        const nestedContent = renderSchema(property, filePath, ctx, {
            depth: depth + 1,
            stack,
            showDescription: false,
            omitModelLink: true,
        });
        return `<div class="dg-openapi-schema-property dg-openapi-schema-property--nested">
<details>
<summary class="dg-openapi-property-head">${renderArrow()}${head}</summary>
<div class="dg-openapi-property-body">${nestedContent}</div>
</details>
${descriptionHtml}${metaHtml}
</div>`;
    }

    return `<div class="dg-openapi-schema-property">
<div class="dg-openapi-property-head">${head}</div>
${descriptionHtml}${metaHtml}
</div>`;
}

function renderSchemaBody(
    schema: Record<string, any>,
    filePath: string,
    ctx: RenderContext,
    options: { depth: number; stack: string[] },
): string {
    const model = ctx.model;
    const { depth, stack } = options;
    let html = '';

    if (Array.isArray(schema.allOf) && schema.allOf.length) {
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">allOf</div><div class="dg-openapi-composition-items">${schema.allOf
            .map(
                (item: unknown) =>
                    `<div class="dg-openapi-composition-item">${renderSchema(item, filePath, ctx, { depth: depth + 1, stack })}</div>`,
            )
            .join('')}</div></div>`;
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">${t(ctx, 'oneOf')}</div><div class="dg-openapi-composition-items">${schema.oneOf
            .map(
                (item: unknown) =>
                    `<div class="dg-openapi-composition-item">${renderSchema(item, filePath, ctx, { depth: depth + 1, stack })}</div>`,
            )
            .join(`<div class="dg-openapi-composition-or">${t(ctx, 'or')}</div>`)}</div></div>`;
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">${t(ctx, 'anyOf')}</div><div class="dg-openapi-composition-items">${schema.anyOf
            .map(
                (item: unknown) =>
                    `<div class="dg-openapi-composition-item">${renderSchema(item, filePath, ctx, { depth: depth + 1, stack })}</div>`,
            )
            .join(`<div class="dg-openapi-composition-or">${t(ctx, 'or')}</div>`)}</div></div>`;
    }
    if (schema.not) {
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">not</div>${renderSchema(
            schema.not,
            filePath,
            ctx,
            { depth: depth + 1, stack },
        )}</div>`;
    }

    const typeLabel = getSchemaTypeLabel({ ...schema, $ref: undefined }, filePath, model, depth);
    const isObjectLike = !!(
        schema.properties ||
        schema.additionalProperties !== undefined ||
        schema.type === 'object' ||
        (Array.isArray(schema.allOf) && schema.allOf.length)
    );
    const isArrayLike = schema.type === 'array' || schema.items || schema.prefixItems;

    if (isObjectLike && (schema.properties || schema.additionalProperties !== undefined)) {
        const required = new Set(Array.isArray(schema.required) ? schema.required.map(String) : []);
        const propertyEntries = isPlainObject(schema.properties) ? Object.entries(schema.properties) : [];
        const propertiesHtml = propertyEntries
            .map(([name, property]) => renderSchemaProperty(name, property, filePath, ctx, { depth, stack, required: required.has(name) }))
            .join('\n');
        let additionalHtml = '';
        if (schema.additionalProperties === true) {
            additionalHtml = `<div class="dg-openapi-schema-property"><div class="dg-openapi-property-head"><span class="dg-openapi-property-name">[key: string]</span><span class="dg-openapi-type">any</span><span class="dg-openapi-optional">${t(ctx, 'additionalProperties')}</span></div></div>`;
        } else if (isPlainObject(schema.additionalProperties)) {
            const additionalType = renderPropertyType(schema.additionalProperties, filePath, ctx);
            additionalHtml = `<div class="dg-openapi-schema-property dg-openapi-schema-property--nested"><details><summary class="dg-openapi-property-head">${renderArrow()}<span class="dg-openapi-property-name">[key: string]</span>${additionalType}</summary><div class="dg-openapi-property-body">${renderSchema(
                schema.additionalProperties,
                filePath,
                ctx,
                { depth: depth + 1, stack, showDescription: false, omitModelLink: true },
            )}</div></details></div>`;
        }
        html += `<div class="dg-openapi-schema-object">${propertiesHtml || additionalHtml ? `<div class="dg-openapi-schema-properties">${propertiesHtml}${additionalHtml}</div>` : `<div class="dg-openapi-schema-type-line"><span class="dg-openapi-type">${escapeHtml(typeLabel || 'object')}</span>${renderSchemaMeta(schema, filePath, ctx)}</div>`}</div>`;
        return html;
    }

    if (isArrayLike) {
        const itemsSchema = schema.items;
        const itemsComplex = itemsSchema && isComplexSchema(itemsSchema);
        html += `<div class="dg-openapi-schema-array"><div class="dg-openapi-schema-type-line"><span class="dg-openapi-type">${escapeHtml(
            typeLabel,
        )}</span>${renderSchemaMeta(schema, filePath, ctx)}</div>`;
        if (itemsComplex && depth < 8) {
            html += `<details class="dg-openapi-schema-details"><summary>${renderArrow()}<span>${t(ctx, 'itemStructure')}</span></summary>${renderSchema(
                itemsSchema,
                filePath,
                ctx,
                { depth: depth + 1, stack, showDescription: false },
            )}</details>`;
        }
        if (Array.isArray(schema.prefixItems) && schema.prefixItems.length) {
            html += schema.prefixItems
                .map(
                    (item: unknown, index: number) =>
                        `<div class="dg-openapi-schema-prefix"><span class="dg-openapi-type">[${index}]</span>${renderSchema(
                            item,
                            filePath,
                            ctx,
                            { depth: depth + 1, stack },
                        )}</div>`,
                )
                .join('');
        }
        html += `</div>`;
        return html;
    }

    const constraints = renderSchemaMeta(schema, filePath, ctx);
    const typeHtml = `<span class="dg-openapi-type">${escapeHtml(typeLabel)}</span>`;
    html += `<div class="dg-openapi-schema-type-line">${typeHtml}${constraints}</div>`;
    return html;
}

function renderSchema(schema: unknown, filePath: string, ctx: RenderContext, options: SchemaRenderOptions = {}): string {
    const depth = options.depth ?? 0;
    const stack = options.stack ?? [];
    const model = ctx.model;
    if (typeof schema === 'boolean') {
        return `<div class="dg-openapi-schema"><span class="dg-openapi-type">${schema ? 'any' : 'never'}</span></div>`;
    }
    if (!isPlainObject(schema)) {
        return `<div class="dg-openapi-schema"><span class="dg-openapi-type">any</span></div>`;
    }
    const description = options.showDescription === false ? '' : getSchemaDescription(schema, filePath, model);
    const descriptionHtml = description ? `<div class="dg-openapi-schema-description">${renderMarkdown(description)}</div>` : '';

    if (typeof schema.$ref === 'string') {
        const ref = schema.$ref;
        const modelName = getModelNameByRef(ref, filePath, model);
        if (modelName) {
            const entry = model.modelMap.get(modelName)!;
            const cycleKey = `model:${modelName}`;
            const link = `<a class="dg-openapi-model-link" href="${escapeAttr(
                `${ctx.linkPrefix}${entry.routePath || ''}`,
            )}">${escapeHtml(modelName)}</a>`;
            if (stack.includes(cycleKey) || depth > 10) {
                return `<div class="dg-openapi-schema">${descriptionHtml}<div class="dg-openapi-schema-ref"><span class="dg-openapi-cycle">${link}<span class="dg-openapi-cycle-hint">${t(ctx, 'circularRef')}</span></span></div></div>`;
            }
            const resolved = model.resolver.deref(schema, filePath);
            const nested = renderSchema(resolved.value, resolved.filePath, ctx, {
                depth: depth + 1,
                stack: [...stack, cycleKey],
                showDescription: false,
                omitModelLink: true,
            });
            const linkLine = options.omitModelLink
                ? ''
                : `<div class="dg-openapi-schema-ref"><span class="dg-openapi-model-ref-label">${tColon(ctx, 'model')}</span>${link}</div>`;
            return `<div class="dg-openapi-schema">${descriptionHtml}${linkLine}${nested}</div>`;
        }
        let refId = ref;
        try {
            const target = model.resolver.resolveRefTarget(ref, filePath);
            refId = `${target.filePath}#${target.pointer}`;
        } catch {
            // use raw ref as key
        }
        if (stack.includes(refId) || depth > 10) {
            return `<div class="dg-openapi-schema">${descriptionHtml}<span class="dg-openapi-cycle">${escapeHtml(
                getRefLabel(ref),
            )}<span class="dg-openapi-cycle-hint">${t(ctx, 'circularRef')}</span></span></div>`;
        }
        const resolved = model.resolver.deref(schema, filePath);
        return renderSchema(resolved.value, resolved.filePath, ctx, {
            depth: depth + 1,
            stack: [...stack, refId],
            showDescription: options.showDescription,
            omitModelLink: options.omitModelLink,
        });
    }

    return `<div class="dg-openapi-schema">${descriptionHtml}${renderSchemaBody(schema, filePath, ctx, { depth, stack })}</div>`;
}

interface TypeScriptTypeContext {
    ctx: RenderContext;
    definitions: Map<string, string>;
    modelNames: Map<string, string>;
    building: Set<string>;
}

function sanitizeTypeName(value: string): string {
    const words = String(value || 'Schema')
        .replace(/[^A-Za-z0-9_$]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    let name = words.map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))).join('');
    if (!name) {
        name = 'Schema';
    }
    if (/^[0-9]/.test(name)) {
        name = `Type${name}`;
    }
    return name;
}

function formatTsPropertyKey(name: string): string {
    return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}

function ensureModelInterface(modelName: string, typeCtx: TypeScriptTypeContext): string {
    const cached = typeCtx.modelNames.get(modelName);
    if (cached) {
        return cached;
    }
    const tsName = sanitizeTypeName(modelName);
    typeCtx.modelNames.set(modelName, tsName);
    const key = `model:${modelName}`;
    const entry = typeCtx.ctx.model.modelMap.get(modelName);
    if (!entry || typeCtx.building.has(key)) {
        return tsName;
    }
    typeCtx.building.add(key);
    const declaration = renderInterfaceDeclaration(tsName, entry.schema, entry.filePath, typeCtx, [key]);
    typeCtx.definitions.set(tsName, declaration);
    typeCtx.building.delete(key);
    return tsName;
}

function isObjectSchema(schema: unknown): schema is Record<string, any> {
    return (
        isPlainObject(schema) &&
        !!(schema.properties || schema.additionalProperties !== undefined || schema.type === 'object') &&
        !schema.items &&
        !schema.prefixItems
    );
}

function isNullableSchema(schema: Record<string, any>): boolean {
    return schema.nullable === true || (Array.isArray(schema.type) && schema.type.includes('null'));
}

function renderTsType(schema: unknown, filePath: string, typeCtx: TypeScriptTypeContext, stack: string[] = [], indentLevel = 0): string {
    if (typeof schema === 'boolean') {
        return schema ? 'any' : 'never';
    }
    if (!isPlainObject(schema)) {
        return 'any';
    }
    if (typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, typeCtx.ctx.model);
        if (modelName) {
            return ensureModelInterface(modelName, typeCtx);
        }
        let refId = schema.$ref;
        try {
            const target = typeCtx.ctx.model.resolver.resolveRefTarget(schema.$ref, filePath);
            refId = `${target.filePath}#${target.pointer}`;
        } catch {
            // use raw ref
        }
        if (stack.includes(refId)) {
            return 'any';
        }
        try {
            const resolved = typeCtx.ctx.model.resolver.deref(schema, filePath);
            return renderTsType(resolved.value, resolved.filePath, typeCtx, [...stack, refId], indentLevel);
        } catch {
            return 'any';
        }
    }
    if (Array.isArray(schema.allOf) && schema.allOf.length) {
        const parts = schema.allOf.map((item: unknown) => renderTsType(item, filePath, typeCtx, stack, indentLevel));
        if (isPlainObject(schema.properties) || schema.additionalProperties !== undefined) {
            parts.push(renderTsType({ ...schema, allOf: undefined }, filePath, typeCtx, stack, indentLevel));
        }
        return parts.join(' & ');
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        return schema.oneOf.map((item: unknown) => renderTsType(item, filePath, typeCtx, stack, indentLevel)).join(' | ');
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        return schema.anyOf.map((item: unknown) => renderTsType(item, filePath, typeCtx, stack, indentLevel)).join(' | ');
    }
    if (Array.isArray(schema.enum) && schema.enum.length) {
        return schema.enum.map((item: unknown) => JSON.stringify(item)).join(' | ');
    }
    if (schema.const !== undefined) {
        return JSON.stringify(schema.const);
    }
    const rawType = schema.type;
    const types = Array.isArray(rawType) ? rawType.map(String) : rawType ? [String(rawType)] : [];
    const nullable = isNullableSchema(schema);
    const nonNullTypes = types.filter((item) => item !== 'null');
    let type = nonNullTypes[0];
    let result: string;

    if (types.length > 1 && nonNullTypes.length > 1) {
        result = nonNullTypes.map((item) => renderTsType({ ...schema, type: item }, filePath, typeCtx, stack, indentLevel)).join(' | ');
    } else if (type === 'array' || schema.items || schema.prefixItems) {
        if (Array.isArray(schema.prefixItems) && schema.prefixItems.length) {
            result = `[${schema.prefixItems.map((item: unknown) => renderTsType(item, filePath, typeCtx, stack, indentLevel)).join(', ')}]`;
        } else {
            const itemType = schema.items !== undefined ? renderTsType(schema.items, filePath, typeCtx, stack, indentLevel) : 'any';
            result = itemType.includes(' | ') || itemType.includes(' & ') ? `(${itemType})[]` : `${itemType}[]`;
        }
    } else if (type === 'object' || schema.properties || schema.additionalProperties !== undefined) {
        const properties = isPlainObject(schema.properties) ? Object.entries(schema.properties) : [];
        const required = new Set(Array.isArray(schema.required) ? schema.required.map(String) : []);
        if (properties.length) {
            const innerIndent = '  '.repeat(indentLevel + 1);
            const lines = properties.map(([name, property]) => {
                const propertyType = renderTsType(property, filePath, typeCtx, stack, indentLevel + 1);
                return `${innerIndent}${formatTsPropertyKey(name)}${required.has(name) ? '' : '?'}: ${propertyType};`;
            });
            if (schema.additionalProperties !== undefined) {
                const additionalType =
                    schema.additionalProperties === true || schema.additionalProperties === false
                        ? 'any'
                        : renderTsType(schema.additionalProperties, filePath, typeCtx, stack, indentLevel + 1);
                lines.push(`${innerIndent}[key: string]: ${additionalType};`);
            }
            result = `{\n${lines.join('\n')}\n${'  '.repeat(indentLevel)}}`;
        } else if (schema.additionalProperties !== undefined) {
            const additionalType =
                schema.additionalProperties === true || schema.additionalProperties === false
                    ? 'any'
                    : renderTsType(schema.additionalProperties, filePath, typeCtx, stack, indentLevel);
            result = `Record<string, ${additionalType}>`;
        } else {
            result = 'Record<string, any>';
        }
    } else if (type === 'integer' || type === 'number') {
        result = 'number';
    } else if (type === 'boolean') {
        result = 'boolean';
    } else if (type === 'string') {
        result = 'string';
    } else if (type === 'null') {
        result = 'null';
    } else {
        result = 'any';
    }

    if (nullable && !result.includes('null')) {
        result += ' | null';
    }
    return result;
}

function renderInterfaceDeclaration(
    name: string,
    schema: unknown,
    filePath: string,
    typeCtx: TypeScriptTypeContext,
    stack: string[],
): string {
    let resolvedSchema = schema;
    let resolvedFilePath = filePath;
    if (isPlainObject(schema) && typeof schema.$ref === 'string') {
        const resolved = typeCtx.ctx.model.resolver.deref(schema, filePath);
        resolvedSchema = resolved.value;
        resolvedFilePath = resolved.filePath;
    }
    if (!isObjectSchema(resolvedSchema)) {
        return `type ${name} = ${renderTsType(resolvedSchema, resolvedFilePath, typeCtx, stack, 0)};`;
    }
    const required = new Set(Array.isArray(resolvedSchema.required) ? resolvedSchema.required.map(String) : []);
    const entries = isPlainObject(resolvedSchema.properties) ? Object.entries(resolvedSchema.properties) : [];
    const lines = entries.map(([propertyName, property]) => {
        const propertyType = renderTsType(property, resolvedFilePath, typeCtx, stack, 1);
        return `  ${formatTsPropertyKey(propertyName)}${required.has(propertyName) ? '' : '?'}: ${propertyType};`;
    });
    if (resolvedSchema.additionalProperties !== undefined) {
        const additionalType =
            resolvedSchema.additionalProperties === true || resolvedSchema.additionalProperties === false
                ? 'any'
                : renderTsType(resolvedSchema.additionalProperties, resolvedFilePath, typeCtx, stack, 1);
        lines.push(`  [key: string]: ${additionalType};`);
    }
    return `interface ${name} {\n${lines.join('\n')}\n}`;
}

function buildTypeScriptContent(schema: unknown, filePath: string, ctx: RenderContext, preferredName: string): string {
    const typeCtx: TypeScriptTypeContext = {
        ctx,
        definitions: new Map<string, string>(),
        modelNames: new Map<string, string>(),
        building: new Set<string>(),
    };
    if (isPlainObject(schema) && typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, ctx.model);
        if (modelName) {
            ensureModelInterface(modelName, typeCtx);
            return Array.from(typeCtx.definitions.values()).join('\n\n');
        }
        const resolved = ctx.model.resolver.deref(schema, filePath);
        schema = resolved.value;
        filePath = resolved.filePath;
    }
    const rootName = sanitizeTypeName(preferredName);
    if (isObjectSchema(schema)) {
        const rootDeclaration = renderInterfaceDeclaration(rootName, schema, filePath, typeCtx, []);
        const referenced = Array.from(typeCtx.definitions.entries())
            .filter(([name]) => name !== rootName)
            .map(([, declaration]) => declaration);
        return [rootDeclaration, ...referenced].join('\n\n');
    }
    const rootDeclaration = `type ${rootName} = ${renderTsType(schema, filePath, typeCtx, [], 0)};`;
    const referenced = Array.from(typeCtx.definitions.values());
    return [rootDeclaration, ...referenced].join('\n\n');
}

function resolveExampleEntries(
    example: unknown,
    examples: Record<string, any> | undefined,
    filePath: string,
    ctx: RenderContext,
): Array<{ name: string; value?: unknown; externalValue?: string }> {
    const entries: Array<{ name: string; value?: unknown; externalValue?: string }> = [];
    if (example !== undefined) {
        entries.push({ name: t(ctx, 'example'), value: example });
    }
    if (isPlainObject(examples)) {
        Object.keys(examples).forEach((name) => {
            let value = examples[name];
            try {
                const resolved = ctx.model.resolver.deref(value, filePath);
                value = resolved.value;
            } catch {
                // keep raw example
            }
            if (isPlainObject(value) && ('value' in value || 'externalValue' in value || 'summary' in value)) {
                const summary = typeof value.summary === 'string' ? value.summary : '';
                entries.push({
                    name: summary ? `${name} - ${summary}` : name,
                    value: value.value,
                    externalValue: typeof value.externalValue === 'string' ? value.externalValue : undefined,
                });
            } else {
                entries.push({ name, value });
            }
        });
    }
    return entries;
}

interface ExampleEntry {
    name: string;
    value?: unknown;
    externalValue?: string;
}

function renderJsonExampleGroup(media: OpenApiMediaModel, ctx: RenderContext): string {
    const model = ctx.model;
    const entries = resolveExampleEntries(media.example, media.examples, media.filePath, ctx);
    if (!entries.length && media.schema !== undefined) {
        const sample = generateSampleFromSchema(media.schema, media.filePath, model);
        if (sample !== undefined) {
            entries.push({ name: t(ctx, 'example'), value: sample });
        }
    }
    if (!entries.length) {
        return '';
    }
    return `<div class="dg-openapi-examples">${entries
        .map((entry) => {
            const showTitle = entries.length > 1 || entry.name !== t(ctx, 'example');
            const titleHtml = showTitle ? `<div class="dg-openapi-example-title">${escapeHtml(entry.name)}</div>` : '';
            if (entry.externalValue && entry.value === undefined) {
                return `<div class="dg-openapi-example">${titleHtml}<a href="${escapeAttr(
                    entry.externalValue,
                )}" target="_blank" rel="noopener">${escapeHtml(entry.externalValue)}</a></div>`;
            }
            return `<div class="dg-openapi-example">${titleHtml}${renderCodeBlock(stringifyPretty(entry.value), 'json')}</div>`;
        })
        .join('')}</div>`;
}

function renderTypeExample(media: OpenApiMediaModel, model: OpenApiDocumentModel): string {
    if (media.schema === undefined) {
        return '';
    }
    const sample = generateTypeSampleFromSchema(media.schema, media.filePath, model);
    if (sample === undefined) {
        return '';
    }
    const code = JSON.stringify(sample, null, 2);
    if (!code) {
        return '';
    }
    return `<div class="dg-openapi-examples"><div class="dg-openapi-example">${renderCodeBlock(code, 'json')}</div></div>`;
}

function getParameterSchema(parameter: OpenApiParameterModel): { schema?: Record<string, any> | boolean; filePath: string } {
    if (parameter.schema !== undefined) {
        return { schema: parameter.schema, filePath: parameter.filePath };
    }
    if (parameter.content && parameter.content.length && parameter.content[0].schema !== undefined) {
        return { schema: parameter.content[0].schema, filePath: parameter.content[0].filePath };
    }
    return { schema: undefined, filePath: parameter.filePath };
}

function getParameterExplicitExample(parameter: OpenApiParameterModel, ctx: RenderContext): unknown {
    if (parameter.example !== undefined) {
        return parameter.example;
    }
    const entries = resolveExampleEntries(undefined, parameter.examples, parameter.filePath, ctx);
    if (entries.length) {
        return entries[0].value;
    }
    const { schema, filePath } = getParameterSchema(parameter);
    if (isPlainObject(schema) && schema.example !== undefined) {
        return schema.example;
    }
    if (schema !== undefined && schema !== null) {
        const resolved = resolveSchemaValue(schema, filePath, ctx.model);
        if (isPlainObject(resolved.schema) && resolved.schema.example !== undefined) {
            return resolved.schema.example;
        }
    }
    return undefined;
}

function getParameterDefault(parameter: OpenApiParameterModel, model: OpenApiDocumentModel): unknown {
    const { schema, filePath } = getParameterSchema(parameter);
    if (schema === undefined || schema === null) {
        return undefined;
    }
    const resolved = resolveSchemaValue(schema, filePath, model);
    if (isPlainObject(resolved.schema) && resolved.schema.default !== undefined) {
        return resolved.schema.default;
    }
    return undefined;
}

function getParameterCodeValue(parameter: OpenApiParameterModel, ctx: RenderContext): unknown {
    const model = ctx.model;
    const explicit = getParameterExplicitExample(parameter, ctx);
    if (explicit !== undefined) {
        return explicit;
    }
    const defaultValue = getParameterDefault(parameter, model);
    if (defaultValue !== undefined) {
        return defaultValue;
    }
    const { schema, filePath } = getParameterSchema(parameter);
    if (schema !== undefined) {
        const sample = generateSampleFromSchema(schema, filePath, model);
        if (sample !== undefined) {
            return sample;
        }
    }
    return `<${parameter.name}>`;
}

export function generateSampleFromSchema(
    schema: unknown,
    filePath: string,
    model: OpenApiDocumentModel,
    stack: Set<string> = new Set(),
    depth = 0,
): unknown {
    if (depth > 10) {
        return undefined;
    }
    if (typeof schema === 'boolean') {
        return schema ? 'string' : undefined;
    }
    if (!isPlainObject(schema)) {
        return undefined;
    }
    if (schema.example !== undefined) {
        return schema.example;
    }
    if (schema.default !== undefined) {
        return schema.default;
    }
    if (Array.isArray(schema.enum) && schema.enum.length) {
        return schema.enum[0];
    }
    if (typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, model);
        let key = schema.$ref;
        if (modelName) {
            key = `model:${modelName}`;
        } else {
            try {
                const target = model.resolver.resolveRefTarget(schema.$ref, filePath);
                key = `${target.filePath}#${target.pointer}`;
            } catch {
                // keep raw ref key
            }
        }
        if (stack.has(key)) {
            return undefined;
        }
        const nextStack = new Set(stack);
        nextStack.add(key);
        try {
            const resolved = model.resolver.deref(schema, filePath);
            return generateSampleFromSchema(resolved.value, resolved.filePath, model, nextStack, depth + 1);
        } catch {
            return undefined;
        }
    }
    const compositionSamples: unknown[] = [];
    if (Array.isArray(schema.allOf)) {
        schema.allOf.forEach((item: unknown) => {
            const sample = generateSampleFromSchema(item, filePath, model, stack, depth + 1);
            if (sample !== undefined) {
                compositionSamples.push(sample);
            }
        });
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        return generateSampleFromSchema(schema.oneOf[0], filePath, model, stack, depth + 1);
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        return generateSampleFromSchema(schema.anyOf[0], filePath, model, stack, depth + 1);
    }
    const rawType = schema.type;
    const type = Array.isArray(rawType) ? rawType.find((item: string) => item !== 'null') : rawType;
    if (type === 'array' || schema.items) {
        const itemSample =
            schema.items !== undefined ? generateSampleFromSchema(schema.items, filePath, model, stack, depth + 1) : undefined;
        return [itemSample === undefined ? null : itemSample];
    }
    if (type === 'object' || schema.properties || schema.additionalProperties !== undefined || compositionSamples.length > 0) {
        const result: Record<string, any> = {};
        compositionSamples.forEach((sample) => {
            if (isPlainObject(sample)) {
                Object.assign(result, sample);
            }
        });
        if (isPlainObject(schema.properties)) {
            Object.keys(schema.properties).forEach((name) => {
                const sample = generateSampleFromSchema(schema.properties[name], filePath, model, stack, depth + 1);
                if (sample !== undefined) {
                    result[name] = sample;
                }
            });
        }
        if (isPlainObject(schema.additionalProperties)) {
            const sample = generateSampleFromSchema(schema.additionalProperties, filePath, model, stack, depth + 1);
            if (sample !== undefined) {
                result.additionalProp1 = sample;
            }
        }
        return result;
    }
    if (type === 'string') {
        switch (schema.format) {
            case 'date-time':
                return '2024-01-01T00:00:00Z';
            case 'date':
                return '2024-01-01';
            case 'uuid':
                return '00000000-0000-0000-0000-000000000000';
            case 'email':
                return 'user@example.com';
            case 'uri':
            case 'url':
                return 'https://example.com';
            case 'binary':
                return 'binary';
            default:
                return 'string';
        }
    }
    if (type === 'integer' || type === 'number') {
        return 0;
    }
    if (type === 'boolean') {
        return true;
    }
    if (type === 'null') {
        return null;
    }
    if (compositionSamples.length) {
        const first = compositionSamples[0];
        if (isPlainObject(first)) {
            const merged: Record<string, any> = {};
            compositionSamples.forEach((sample) => {
                if (isPlainObject(sample)) {
                    Object.assign(merged, sample);
                }
            });
            return merged;
        }
        return first;
    }
    return undefined;
}

export function generateTypeSampleFromSchema(
    schema: unknown,
    filePath: string,
    model: OpenApiDocumentModel,
    stack: Set<string> = new Set(),
    depth = 0,
): unknown {
    if (depth > 10) {
        return getSchemaTypeLabel(schema, filePath, model);
    }
    if (typeof schema === 'boolean') {
        return schema ? 'any' : 'never';
    }
    if (!isPlainObject(schema)) {
        return 'any';
    }
    if (typeof schema.$ref === 'string') {
        const modelName = getModelNameByRef(schema.$ref, filePath, model);
        let key = schema.$ref;
        if (modelName) {
            key = `model:${modelName}`;
        } else {
            try {
                const target = model.resolver.resolveRefTarget(schema.$ref, filePath);
                key = `${target.filePath}#${target.pointer}`;
            } catch {
                // keep raw ref key
            }
        }
        if (stack.has(key)) {
            return modelName || getSchemaTypeLabel(schema, filePath, model);
        }
        const nextStack = new Set(stack);
        nextStack.add(key);
        try {
            const resolved = model.resolver.deref(schema, filePath);
            return generateTypeSampleFromSchema(resolved.value, resolved.filePath, model, nextStack, depth + 1);
        } catch {
            return modelName || getSchemaTypeLabel(schema, filePath, model);
        }
    }
    const compositionSamples: unknown[] = [];
    if (Array.isArray(schema.allOf)) {
        schema.allOf.forEach((item: unknown) => {
            const sample = generateTypeSampleFromSchema(item, filePath, model, stack, depth + 1);
            if (sample !== undefined) {
                compositionSamples.push(sample);
            }
        });
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length) {
        return generateTypeSampleFromSchema(schema.oneOf[0], filePath, model, stack, depth + 1);
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        return generateTypeSampleFromSchema(schema.anyOf[0], filePath, model, stack, depth + 1);
    }
    const rawType = schema.type;
    const type = Array.isArray(rawType) ? rawType.find((item: string) => item !== 'null') : rawType;
    if (type === 'array' || schema.items) {
        const itemSample =
            schema.items !== undefined
                ? generateTypeSampleFromSchema(schema.items, filePath, model, stack, depth + 1)
                : getSchemaTypeLabel(schema, filePath, model);
        return [itemSample === undefined ? 'any' : itemSample];
    }
    if (type === 'object' || schema.properties || schema.additionalProperties !== undefined || compositionSamples.length > 0) {
        const result: Record<string, any> = {};
        compositionSamples.forEach((sample) => {
            if (isPlainObject(sample)) {
                Object.assign(result, sample);
            }
        });
        if (isPlainObject(schema.properties)) {
            Object.keys(schema.properties).forEach((name) => {
                const sample = generateTypeSampleFromSchema(schema.properties[name], filePath, model, stack, depth + 1);
                result[name] = sample === undefined ? getSchemaTypeLabel(schema.properties[name], filePath, model) : sample;
            });
        }
        if (isPlainObject(schema.additionalProperties)) {
            const sample = generateTypeSampleFromSchema(schema.additionalProperties, filePath, model, stack, depth + 1);
            result.additionalProp1 = sample === undefined ? getSchemaTypeLabel(schema.additionalProperties, filePath, model) : sample;
        } else if (schema.additionalProperties === true) {
            result.additionalProp1 = 'any';
        }
        if (Object.keys(result).length) {
            return result;
        }
        return getSchemaTypeLabel(schema, filePath, model);
    }
    if (compositionSamples.length) {
        const first = compositionSamples[0];
        if (isPlainObject(first)) {
            const merged: Record<string, any> = {};
            compositionSamples.forEach((sample) => {
                if (isPlainObject(sample)) {
                    Object.assign(merged, sample);
                }
            });
            return merged;
        }
        return first;
    }
    return getSchemaTypeLabel(schema, filePath, model);
}

function resolveServerUrl(server: OpenApiServerModel): string {
    let url = server.url || '/';
    if (isPlainObject(server.variables)) {
        Object.keys(server.variables).forEach((name) => {
            const variable = server.variables![name];
            let value = `{${name}}`;
            if (isPlainObject(variable)) {
                if (variable.default !== undefined) {
                    value = String(variable.default);
                } else if (Array.isArray(variable.enum) && variable.enum.length) {
                    value = String(variable.enum[0]);
                }
            }
            url = url.split(`{${name}}`).join(value);
        });
    }
    return url;
}

function joinUrl(serverUrl: string, pathValue: string): string {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(pathValue)) {
        return pathValue;
    }
    if (!serverUrl) {
        return pathValue;
    }
    const base = serverUrl.replace(/\/+$/, '');
    const suffix = pathValue.startsWith('/') ? pathValue : `/${pathValue}`;
    if (!base) {
        return suffix;
    }
    return `${base}${suffix}`;
}

function renderServers(servers: OpenApiServerModel[], ctx: RenderContext): string {
    if (!servers.length) {
        return '';
    }
    const items = servers
        .map((server) => {
            const url = resolveServerUrl(server);
            const variables =
                isPlainObject(server.variables) && Object.keys(server.variables).length
                    ? `<div class="dg-openapi-server-variables">${tColon(ctx, 'variables')}${Object.keys(server.variables)
                          .map((name) => {
                              const variable = server.variables![name];
                              const defaultValue = isPlainObject(variable) ? variable.default : undefined;
                              return `<code>${escapeHtml(name)}</code>${defaultValue !== undefined ? `=${escapeHtml(String(defaultValue))}` : ''}`;
                          })
                          .join(openApiListSeparator(ctx.locale))}</div>`
                    : '';
            const description = server.description
                ? `<span class="dg-openapi-server-description">${escapeHtml(server.description)}</span>`
                : '';
            return `<li class="dg-openapi-server"><div class="dg-openapi-server-line"><span class="dg-openapi-server-url">${escapeHtml(url)}</span>${description}</div>${variables}</li>`;
        })
        .join('');
    return `<div class="dg-openapi-servers"><ul class="dg-openapi-server-list">${items}</ul></div>`;
}

function renderFieldBlock(
    options: {
        name: string;
        required?: boolean;
        deprecated?: boolean;
        description?: string;
        typeLabel: string;
        defaultValue: unknown;
        example: unknown;
        location?: string;
    },
    ctx: RenderContext,
): string {
    const requiredStarHtml = options.required ? requiredStar(ctx) : '';
    const deprecated = options.deprecated
        ? `<span class="dg-openapi-badge dg-openapi-badge-deprecated">${t(ctx, 'deprecated')}</span>`
        : '';
    const location = options.location ? `<span class="dg-openapi-parameter-location">${escapeHtml(options.location)}</span>` : '';
    const descriptionHtml = options.description
        ? `<div class="dg-openapi-parameter-description">${renderMarkdown(options.description)}</div>`
        : '';
    const fields: string[] = [];
    if (options.defaultValue !== undefined) {
        fields.push(
            `<div class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">${t(ctx, 'default')}</span><code class="dg-openapi-value-tag">${escapeHtml(
                stringifyValue(options.defaultValue),
            )}</code></div>`,
        );
    }
    if (options.example !== undefined) {
        fields.push(
            `<div class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">${t(ctx, 'exampleField')}</span><code class="dg-openapi-value-tag">${escapeHtml(
                stringifyValue(options.example),
            )}</code></div>`,
        );
    }
    const metaHtml = fields.length ? `<div class="dg-openapi-parameter-meta">${fields.join('')}</div>` : '';
    return `<div class="dg-openapi-parameter">
<div class="dg-openapi-parameter-name-row"><span class="dg-openapi-parameter-name">${escapeHtml(options.name)}</span><span class="dg-openapi-type">${escapeHtml(
        options.typeLabel,
    )}</span>${requiredStarHtml}${deprecated}${location}</div>
${descriptionHtml}
${metaHtml}
</div>`;
}

function renderMediaTypeNames(content: OpenApiMediaModel[]): string {
    const names = Array.from(new Set(content.map((media) => media.mediaType).filter(Boolean)));
    return names.map((name) => `<code class="dg-openapi-media-type-name">${escapeHtml(name)}</code>`).join('');
}

function renderSegments(parts: Array<{ label: string; html: string }>): string {
    const visible = parts.filter((part) => part.html);
    if (!visible.length) {
        return '';
    }
    return `<div class="dg-openapi-body-groups"><segments>${visible
        .map((part) => `<segment label="${escapeAttr(part.label)}">${part.html}</segment>`)
        .join('')}</segments></div>`;
}

function renderSecuritySchemeDetails(schemeName: string, requirementScopes: string[], ctx: RenderContext): string {
    const model = ctx.model;
    const entry = model.securitySchemes.get(schemeName);
    if (!entry) {
        return `<div class="dg-openapi-security-scheme"><code class="dg-openapi-security-name">${escapeHtml(schemeName)}</code><span class="dg-openapi-security-type">${t(ctx, 'undefined')}</span></div>`;
    }
    const scheme = entry.scheme;
    const type = typeof scheme.type === 'string' ? scheme.type : 'unknown';
    const details: string[] = [];
    if (scheme.description) {
        details.push(`<div class="dg-openapi-security-description">${renderMarkdown(scheme.description)}</div>`);
    }
    if (type === 'apiKey') {
        details.push(
            `<div><strong>${tColon(ctx, 'parameterName')}</strong><code>${escapeHtml(scheme.name || '')}</code> <strong>${tColon(ctx, 'location')}</strong><code>${escapeHtml(scheme.in || '')}</code></div>`,
        );
    } else if (type === 'http') {
        details.push(
            `<div><strong>Scheme${colon(ctx)}</strong><code>${escapeHtml(scheme.scheme || '')}</code>${scheme.bearerFormat ? ` <strong>Bearer Format${colon(ctx)}</strong><code>${escapeHtml(scheme.bearerFormat)}</code>` : ''}</div>`,
        );
    } else if (type === 'oauth2') {
        if (isPlainObject(scheme.flows)) {
            const flowDescriptions: string[] = [];
            Object.keys(scheme.flows).forEach((flowName) => {
                const flow = scheme.flows[flowName];
                if (!isPlainObject(flow)) {
                    return;
                }
                const scopes = isPlainObject(flow.scopes)
                    ? Object.keys(flow.scopes)
                          .map((scope) => `<li><code>${escapeHtml(scope)}</code>${colon(ctx)}${escapeHtml(flow.scopes[scope] || '')}</li>`)
                          .join('')
                    : '';
                flowDescriptions.push(
                    `<div class="dg-openapi-oauth-flow"><strong>${escapeHtml(flowName)}</strong>${flow.authorizationUrl ? ` <span>${tColon(ctx, 'authorizationUrl')}<code>${escapeHtml(flow.authorizationUrl)}</code></span>` : ''}${flow.tokenUrl ? ` <span>${tColon(ctx, 'tokenUrl')}<code>${escapeHtml(flow.tokenUrl)}</code></span>` : ''}${scopes ? `<ul class="dg-openapi-scopes">${scopes}</ul>` : ''}</div>`,
                );
            });
            details.push(flowDescriptions.join(''));
        }
    } else if (type === 'openIdConnect') {
        details.push(
            `<div><strong>OpenID Connect URL${colon(ctx)}</strong><code>${escapeHtml(scheme.openIdConnectUrl || '')}</code></div>`,
        );
    } else if (type === 'mutualTLS') {
        details.push(`<div>${t(ctx, 'mutualTls')}</div>`);
    }
    if (requirementScopes && requirementScopes.length) {
        details.push(
            `<div><strong>${tColon(ctx, 'requiredScopes')}</strong>${requirementScopes.map((scope) => `<code>${escapeHtml(scope)}</code>`).join(openApiListSeparator(ctx.locale))}</div>`,
        );
    }
    return `<div class="dg-openapi-security-scheme"><div class="dg-openapi-security-head"><code class="dg-openapi-security-name">${escapeHtml(
        schemeName,
    )}</code><span class="dg-openapi-security-type">${escapeHtml(type)}</span></div>${details.join('')}</div>`;
}

function renderAllSecuritySchemes(ctx: RenderContext): string {
    const schemes = Array.from(ctx.model.securitySchemes.keys());
    if (!schemes.length) {
        return '';
    }
    return `<div class="dg-openapi-security">${schemes.map((name) => renderSecuritySchemeDetails(name, [], ctx)).join('')}</div>`;
}

function renderParameters(parameters: OpenApiParameterModel[], ctx: RenderContext): string {
    if (!parameters.length) {
        return '';
    }
    const model = ctx.model;
    const renderParameterItem = (parameter: OpenApiParameterModel, showLocation: boolean) => {
        const { schema, filePath } = getParameterSchema(parameter);
        const typeLabel = schema !== undefined ? getSchemaTypeLabel(schema, filePath, model) : '-';
        const defaultValue = getParameterDefault(parameter, model);
        const example = getParameterExplicitExample(parameter, ctx);
        const description = parameter.description || (schema !== undefined ? getSchemaDescription(schema, filePath, model) : '');
        const location = parameter.in ? parameter.in.charAt(0).toUpperCase() + parameter.in.slice(1) : '';
        return renderFieldBlock(
            {
                name: parameter.name,
                required: parameter.required,
                deprecated: parameter.deprecated,
                description,
                typeLabel,
                defaultValue,
                example,
                location: showLocation ? location : undefined,
            },
            ctx,
        );
    };
    const pathAndQuery = parameters.filter((parameter) => parameter.in === 'path' || parameter.in === 'query');
    const otherGroups = ['header', 'cookie']
        .map((location) => {
            const list = parameters.filter((parameter) => parameter.in === location);
            if (!list.length) {
                return '';
            }
            const items = list.map((parameter) => renderParameterItem(parameter, true)).join('');
            const locationTitle = location === 'header' ? t(ctx, 'headerParameters') : t(ctx, 'cookieParameters');
            return `<h3 class="dg-openapi-subheading">${escapeHtml(
                locationTitle,
            )}<span class="dg-openapi-count">${list.length}</span></h3><div class="dg-openapi-parameter-list">${items}</div>`;
        })
        .join('');
    const mergedHtml = pathAndQuery.length
        ? `<div class="dg-openapi-parameter-list">${pathAndQuery.map((parameter) => renderParameterItem(parameter, true)).join('')}</div>`
        : '';
    return `${mergedHtml}${otherGroups}`;
}

function renderMediaContent(
    content: OpenApiMediaModel[],
    ctx: RenderContext,
    options: { typeNamePrefix?: string; showContentType?: boolean } = {},
): string {
    if (!content.length) {
        return '';
    }
    const baseName = options.typeNamePrefix || 'Schema';
    return content
        .map((media, index) => {
            const typeName = content.length > 1 ? `${baseName}${index + 1}` : baseName;
            const schemaHtml =
                media.schema !== undefined
                    ? renderSchema(media.schema, media.filePath, ctx, {
                          depth: 0,
                          stack: [],
                          showDescription: true,
                          root: true,
                      })
                    : '';
            const exampleHtml = renderJsonExampleGroup(media, ctx);
            const jsonHtml = renderTypeExample(media, ctx.model);
            const typeHtml =
                media.schema !== undefined
                    ? renderCodeBlock(buildTypeScriptContent(media.schema, media.filePath, ctx, typeName), 'typescript')
                    : '';
            const contentTypeHtml = options.showContentType
                ? `<div class="dg-openapi-content-type">Content-Type <code>${escapeHtml(media.mediaType)}</code></div>`
                : '';
            const segmentsHtml = renderSegments([
                { label: 'Schema', html: schemaHtml },
                { label: 'Example', html: exampleHtml },
                { label: 'JSON', html: jsonHtml },
                { label: 'Type', html: typeHtml },
            ]);
            if (!contentTypeHtml && !segmentsHtml) {
                return '';
            }
            return `<div class="dg-openapi-media-type">${contentTypeHtml}${segmentsHtml}</div>`;
        })
        .join('');
}

function renderRequestBody(body: OpenApiRequestBodyModel | undefined, ctx: RenderContext): string {
    if (!body) {
        return '';
    }
    const descriptionHtml = body.description ? `<div class="dg-openapi-description">${renderMarkdown(body.description)}</div>` : '';
    const optionalLine = body.required
        ? ''
        : `<div class="dg-openapi-required-line"><span class="dg-openapi-optional">${t(ctx, 'optional')}</span></div>`;
    return `<div class="dg-openapi-request-body">${descriptionHtml}${optionalLine}${renderMediaContent(body.content, ctx, {
        typeNamePrefix: 'RequestBody',
    })}</div>`;
}

function renderResponseHeaders(headers: OpenApiResponseModel['headers'], ctx: RenderContext): string {
    if (!headers.length) {
        return '';
    }
    const model = ctx.model;
    const items = headers
        .map((header) => {
            const schema = header.schema;
            const typeLabel = schema !== undefined ? getSchemaTypeLabel(schema, header.filePath, model) : '-';
            let defaultValue: unknown;
            let exampleValue: unknown = header.example;
            if (schema !== undefined) {
                const resolved = resolveSchemaValue(schema, header.filePath, model);
                if (isPlainObject(resolved.schema)) {
                    defaultValue = resolved.schema.default;
                    if (exampleValue === undefined) {
                        exampleValue = resolved.schema.example;
                    }
                }
            }
            return renderFieldBlock(
                {
                    name: header.name,
                    required: header.required,
                    deprecated: header.deprecated,
                    description: header.description,
                    typeLabel,
                    defaultValue,
                    example: exampleValue,
                },
                ctx,
            );
        })
        .join('');
    return `<div class="dg-openapi-response-headers"><div class="dg-openapi-label">${t(ctx, 'responseHeaders')}</div><div class="dg-openapi-parameter-list">${items}</div></div>`;
}

function renderResponses(responses: OpenApiResponseModel[], ctx: RenderContext): string {
    if (!responses.length) {
        return '';
    }
    return `<div class="dg-openapi-responses">${responses
        .map((response) => {
            const headersHtml = renderResponseHeaders(response.headers, ctx);
            const statusClass = /^2/.test(response.status)
                ? 'success'
                : /^3/.test(response.status)
                  ? 'info'
                  : /^4/.test(response.status)
                    ? 'warning'
                    : /^5/.test(response.status)
                      ? 'danger'
                      : 'default';
            const typePrefix = `Response${String(response.status).replace(/[^A-Za-z0-9]/g, '') || 'Default'}`;
            const descriptionHtml = response.description
                ? `<div class="dg-openapi-response-description">${renderMarkdown(response.description)}</div>`
                : '';
            return `<div class="dg-openapi-response"><div class="dg-openapi-response-header"><span class="dg-openapi-status dg-openapi-status-${statusClass}">${escapeHtml(
                response.status,
            )}</span></div>${descriptionHtml}${headersHtml}${renderMediaContent(response.content, ctx, {
                typeNamePrefix: typePrefix,
                showContentType: true,
            })}</div>`;
        })
        .join('')}</div>`;
}

function shellQuote(value: string): string {
    return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function buildCodeSamples(operation: OpenApiOperationModel, ctx: RenderContext): { curl: string; javascript: string; python: string } {
    const model = ctx.model;
    const server = operation.servers[0] || model.servers[0] || { url: '/', filePath: model.filePath };
    const serverUrl = resolveServerUrl(server);
    const headers: Array<{ name: string; value: string }> = [];
    const queryPairs: Array<{ name: string; value: string }> = [];
    const cookies: Array<{ name: string; value: string }> = [];
    const hasHeader = (name: string) => headers.some((header) => header.name.toLowerCase() === name.toLowerCase());
    const addHeader = (name: string, value: string) => {
        if (!hasHeader(name)) {
            headers.push({ name, value });
        }
    };
    const stringifyCodeValue = (value: unknown): string => {
        if (typeof value === 'string') {
            return value;
        }
        if (value === undefined) {
            return '';
        }
        return stringifyValue(value);
    };

    let pathValue = operation.path;
    operation.parameters.forEach((parameter) => {
        const value = stringifyCodeValue(getParameterCodeValue(parameter, ctx));
        if (parameter.in === 'path') {
            pathValue = pathValue.split(`{${parameter.name}}`).join(encodeURIComponent(value));
        } else if (parameter.in === 'query') {
            queryPairs.push({ name: parameter.name, value });
        } else if (parameter.in === 'header') {
            addHeader(parameter.name, value);
        } else if (parameter.in === 'cookie') {
            cookies.push({ name: parameter.name, value });
        }
    });

    const requirement = (operation.security || []).find((item) => Object.keys(item).length > 0);
    if (requirement) {
        Object.keys(requirement).forEach((schemeName) => {
            const entry = model.securitySchemes.get(schemeName);
            if (!entry) {
                return;
            }
            const scheme = entry.scheme;
            const type = scheme.type;
            if (type === 'apiKey') {
                if (scheme.in === 'query' && scheme.name) {
                    queryPairs.push({ name: String(scheme.name), value: 'YOUR_API_KEY' });
                } else if (scheme.in === 'header' && scheme.name) {
                    addHeader(String(scheme.name), 'YOUR_API_KEY');
                } else if (scheme.in === 'cookie' && scheme.name) {
                    cookies.push({ name: String(scheme.name), value: 'YOUR_API_KEY' });
                }
            } else if (type === 'http') {
                if (String(scheme.scheme || '').toLowerCase() === 'basic') {
                    addHeader('Authorization', 'Basic YOUR_BASE64_CREDENTIALS');
                } else {
                    addHeader('Authorization', 'Bearer YOUR_TOKEN');
                }
            } else if (type === 'oauth2' || type === 'openIdConnect') {
                addHeader('Authorization', 'Bearer YOUR_ACCESS_TOKEN');
            }
        });
    }
    if (cookies.length) {
        addHeader('Cookie', cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; '));
    }

    let url = joinUrl(serverUrl, pathValue);
    if (queryPairs.length) {
        const queryString = queryPairs.map((pair) => `${encodeURIComponent(pair.name)}=${encodeURIComponent(pair.value)}`).join('&');
        url += `${url.includes('?') ? '&' : '?'}${queryString}`;
    }

    let bodySample: unknown;
    let requestContentType: string | undefined;
    if (operation.requestBody && operation.requestBody.content.length) {
        const contents = operation.requestBody.content;
        const media =
            contents.find((item) => item.mediaType.toLowerCase() === 'application/json') ||
            contents.find((item) => item.mediaType.toLowerCase().includes('+json')) ||
            contents[0];
        requestContentType = media.mediaType;
        const entries = resolveExampleEntries(media.example, media.examples, media.filePath, ctx);
        bodySample = entries.length ? entries[0].value : generateSampleFromSchema(media.schema, media.filePath, model);
        if (bodySample === undefined) {
            bodySample = {};
        }
        addHeader('Content-Type', requestContentType);
    }

    const bodyText =
        bodySample === undefined
            ? undefined
            : requestContentType && requestContentType.toLowerCase().includes('json')
              ? JSON.stringify(bodySample, null, 2)
              : typeof bodySample === 'string'
                ? bodySample
                : JSON.stringify(bodySample, null, 2);

    const curlLines = [`curl -X ${operation.method.toUpperCase()} ${shellQuote(url)}`];
    headers.forEach((header) => curlLines.push(`-H ${shellQuote(`${header.name}: ${header.value}`)}`));
    if (bodyText !== undefined) {
        curlLines.push(`-d ${shellQuote(bodyText)}`);
    }
    const curl = curlLines.length > 1 ? `${curlLines[0]} \\\n  ${curlLines.slice(1).join(' \\\n  ')}` : curlLines[0];

    const jsHeaders = headers.map((header) => `    ${JSON.stringify(header.name)}: ${JSON.stringify(header.value)}`).join(',\n');
    const optionLines = [`  method: ${JSON.stringify(operation.method.toUpperCase())}`];
    if (headers.length) {
        optionLines.push(`  headers: {\n${jsHeaders}\n  }`);
    }
    if (bodySample !== undefined) {
        const bodyLiteral = JSON.stringify(bodySample, null, 2)
            .split('\n')
            .map((line, index) => (index === 0 ? line : `  ${line}`))
            .join('\n');
        optionLines.push(
            requestContentType && requestContentType.toLowerCase().includes('json')
                ? `  body: JSON.stringify(${bodyLiteral})`
                : `  body: ${JSON.stringify(bodySample)}`,
        );
    }
    const javascript = `const response = await fetch(${JSON.stringify(url)}, {\n${optionLines.join(',\n')}\n});\nconst data = await response.json();\nconsole.log(data);`;

    const toPythonLiteral = (value: unknown, indent = ''): string => {
        if (value === null || value === undefined) {
            return 'None';
        }
        if (typeof value === 'string') {
            return JSON.stringify(value);
        }
        if (typeof value === 'number' || typeof value === 'boolean') {
            if (typeof value === 'boolean') {
                return value ? 'True' : 'False';
            }
            return String(value);
        }
        if (Array.isArray(value)) {
            return `[${value.map((item) => toPythonLiteral(item, indent)).join(', ')}]`;
        }
        if (isPlainObject(value)) {
            const keys = Object.keys(value);
            if (!keys.length) {
                return '{}';
            }
            const innerIndent = `${indent}    `;
            const lines = keys.map((key) => `${innerIndent}${JSON.stringify(key)}: ${toPythonLiteral(value[key], innerIndent)},`);
            return `{\n${lines.join('\n')}\n${indent}}`;
        }
        return JSON.stringify(value) || 'None';
    };

    const pythonLines = ['import requests', '', `url = ${JSON.stringify(url)}`];
    if (headers.length) {
        const headerLines = headers.map((header, index) => `    ${JSON.stringify(header.name)}: ${JSON.stringify(header.value)},`);
        pythonLines.push(`headers = {\n${headerLines.join('\n')}\n}`);
    }
    const methodLower = operation.method.toLowerCase();
    const callArgs = ['url'];
    if (headers.length) {
        callArgs.push('headers=headers');
    }
    if (bodySample !== undefined) {
        pythonLines.push(`payload = ${toPythonLiteral(bodySample)}`);
        if (requestContentType && requestContentType.toLowerCase().includes('json')) {
            callArgs.push('json=payload');
        } else {
            callArgs.push('data=payload');
        }
    }
    const requestCall = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(methodLower)
        ? `requests.${methodLower}(${callArgs.join(', ')})`
        : `requests.request(${JSON.stringify(operation.method.toUpperCase())}, ${callArgs.join(', ')})`;
    pythonLines.push('', `response = ${requestCall}`, 'print(response.text)');
    const python = pythonLines.join('\n');

    return { curl, javascript, python };
}

function renderCodeSamples(operation: OpenApiOperationModel, ctx: RenderContext): string {
    const samples = buildCodeSamples(operation, ctx);
    return `<div class="dg-openapi-samples"><tabs mode="code-group"><tab label="cURL">${renderCodeBlock(
        samples.curl,
        'bash',
    )}</tab><tab label="JavaScript">${renderCodeBlock(
        samples.javascript,
        'javascript',
    )}</tab><tab label="Python">${renderCodeBlock(samples.python, 'python')}</tab></tabs></div>`;
}

function toPlainDescription(text?: string): string | undefined {
    if (!text || !text.trim()) {
        return undefined;
    }
    const plainText = htmlToPlainText(renderMarkdown(text)).replace(/\s+/g, ' ').trim();
    return plainText || undefined;
}

function createPage(
    kind: OpenApiPageKind,
    routePath: string,
    title: string,
    html: string,
    headings: HeadingLink[],
    extraSearchText: string[] = [],
    subtitle?: string,
    description?: string,
): RenderedOpenApiPage {
    const searchText = [title, ...extraSearchText, htmlToPlainText(html)].filter(Boolean).join(' ');
    const plainDescription = toPlainDescription(description);
    return {
        kind,
        title,
        subtitle,
        ...(plainDescription ? { description: plainDescription } : {}),
        routePath,
        assetName: routePath.split('/').filter(Boolean).pop() || kind,
        html,
        searchText,
        headings,
    };
}

function heading(level: number, id: string, name: string): HeadingLink {
    return { id, name, level, type: `h${level}` };
}

export interface OpenApiRenderOptions {
    toc?: boolean;
    servers?: boolean;
    locale?: string;
}

function renderOverviewPage(
    model: OpenApiDocumentModel,
    basePath: string,
    ctx: RenderContext,
    options: OpenApiRenderOptions,
): RenderedOpenApiPage {
    const headings: HeadingLink[] = [];
    const info = model.info;
    const sections: string[] = [];
    if (info.description) {
        sections.push(`<div class="dg-openapi-hero"><div class="dg-openapi-description">${renderMarkdown(info.description)}</div></div>`);
    }

    if (options.servers !== false && model.servers.length) {
        headings.push(heading(2, 'servers', t(ctx, 'servers')));
        sections.push(`<h2 id="servers" class="dg-openapi-heading">${t(ctx, 'servers')}</h2>${renderServers(model.servers, ctx)}`);
    }

    const securityHtml = renderAllSecuritySchemes(ctx);
    if (securityHtml) {
        headings.push(heading(2, 'authentication', t(ctx, 'authentication')));
        sections.push(`<h2 id="authentication" class="dg-openapi-heading">${t(ctx, 'authentication')}</h2>${securityHtml}`);
    }

    if (model.groups.length) {
        headings.push(heading(2, 'groups', t(ctx, 'groups')));
        const groupCards = model.groups
            .map((group) => {
                const targetPath = group.operations[0]?.routePath || '';
                const card = `<div class="dg-openapi-group-card-title">${escapeHtml(
                    openApiGroupTitle(ctx.locale, group.name),
                )}</div><div class="dg-openapi-group-card-meta">${openApiOperationCount(ctx.locale, group.operations.length)}</div>${
                    group.description ? `<div class="dg-openapi-group-card-description">${renderMarkdown(group.description)}</div>` : ''
                }`;
                return targetPath
                    ? linkTo(ctx, targetPath, card, 'dg-openapi-group-card')
                    : `<div class="dg-openapi-group-card">${card}</div>`;
            })
            .join('');
        sections.push(
            `<h2 id="groups" class="dg-openapi-heading">${t(ctx, 'groups')}</h2><div class="dg-openapi-group-list">${groupCards}</div>`,
        );
    }

    const appendLinkedOperations = (id: string, title: string, operations: typeof model.webhooks) => {
        if (!operations.length) {
            return;
        }
        headings.push(heading(2, id, title));
        const links = operations
            .map((operation) =>
                linkTo(
                    ctx,
                    operation.routePath || '',
                    `${escapeHtml(operation.method.toUpperCase())} ${escapeHtml(operation.title)}`,
                    'dg-openapi-model-card',
                ),
            )
            .join('');
        sections.push(`<h2 id="${id}" class="dg-openapi-heading">${title}</h2><div class="dg-openapi-model-list">${links}</div>`);
    };
    appendLinkedOperations('webhooks', 'Webhook', model.webhooks);
    appendLinkedOperations('callbacks', 'Callback', model.callbackOperations);

    if (model.models.length) {
        headings.push(heading(2, 'dataModels', t(ctx, 'dataModels')));
        const modelLinks = model.models
            .map((entry) => linkTo(ctx, entry.routePath || '', escapeHtml(entry.name), 'dg-openapi-model-card'))
            .join('');
        sections.push(
            `<h2 id="models" class="dg-openapi-heading">${t(ctx, 'dataModels')}</h2><div class="dg-openapi-model-list">${modelLinks}</div>`,
        );
    }

    const html = `<div class="dg-openapi dg-openapi-overview">${sections.join('')}</div>`;
    return createPage(
        'overview',
        basePath,
        info.title,
        html,
        headings,
        [info.title, info.version, info.description || ''],
        undefined,
        info.description,
    );
}

function renderOperationDescription(operation: OpenApiOperationModel): string {
    if (!operation.description) {
        return '';
    }
    return `<div class="dg-openapi-operation-description">${renderMarkdown(operation.description)}</div>`;
}

function renderEndpointBlock(operation: OpenApiOperationModel, ctx: RenderContext): string {
    const pathLabel = operation.kind === 'callback' ? operation.callbackExpression || operation.path : operation.path;
    const parentLink =
        operation.kind === 'callback' && operation.parentRoutePath
            ? `<div class="dg-openapi-callback-parent">${tColon(ctx, 'sourceOperation')}${linkTo(
                  ctx,
                  operation.parentRoutePath,
                  escapeHtml(operation.parentOperationTitle || operation.parentOperationKey || ''),
              )}</div>`
            : '';
    return `${parentLink}<div class="dg-openapi-endpoint"><span class="dg-method dg-method-${operation.method}">${operation.method.toUpperCase()}</span><span class="dg-openapi-path">${escapeHtml(
        pathLabel,
    )}</span>${operation.deprecated ? `<span class="dg-openapi-badge dg-openapi-badge-deprecated">${t(ctx, 'deprecated')}</span>` : ''}</div>`;
}

function renderOperationCallbacks(operation: OpenApiOperationModel, ctx: RenderContext): string {
    if (!operation.callbacks?.length) {
        return '';
    }
    const items = operation.callbacks
        .flatMap((binding) =>
            binding.operations.map((callbackOperation) => {
                const label = `${callbackOperation.method.toUpperCase()} ${callbackOperation.title}`;
                return `<li>${linkTo(ctx, callbackOperation.routePath || '', escapeHtml(label))}<div class="dg-openapi-callback-expression"><code>${escapeHtml(
                    binding.expression,
                )}</code></div></li>`;
            }),
        )
        .join('');
    return `<h2 id="callbacks" class="dg-openapi-heading">Callback</h2><ul class="dg-openapi-callback-list">${items}</ul>`;
}

function renderRequestBodyHeading(operation: OpenApiOperationModel, ctx: RenderContext): string {
    const mediaTypes = operation.requestBody?.content?.length ? renderMediaTypeNames(operation.requestBody.content) : '';
    const requiredStarHtml = operation.requestBody?.required ? requiredStar(ctx) : '';
    return `<h2 id="request-body" class="dg-openapi-heading dg-openapi-heading-with-meta"><span>${t(ctx, 'requestBody')}${requiredStarHtml}</span>${
        mediaTypes ? `<span class="dg-openapi-heading-meta">${mediaTypes}</span>` : ''
    }</h2>`;
}

function renderOperationPage(
    operation: OpenApiOperationModel,
    model: OpenApiDocumentModel,
    ctx: RenderContext,
    options: OpenApiRenderOptions,
): RenderedOpenApiPage {
    const layout = options.toc ? 'default' : 'left-right';
    const inbound = operation.kind === 'webhook' || operation.kind === 'callback';
    const endpointTitle = operation.kind === 'webhook' ? 'Webhook' : operation.kind === 'callback' ? 'Callback' : t(ctx, 'apiPath');
    const parametersHtml = renderParameters(operation.parameters, ctx);
    const responsesHtml = renderResponses(operation.responses, ctx);
    const callbacksHtml = renderOperationCallbacks(operation, ctx);
    const headings: HeadingLink[] = [
        heading(2, 'endpoint', endpointTitle),
        ...(parametersHtml ? [heading(2, 'parameters', t(ctx, 'parameters'))] : []),
        ...(operation.requestBody ? [heading(2, 'request-body', t(ctx, 'requestBody'))] : []),
        ...(responsesHtml ? [heading(2, 'responses', t(ctx, 'responses'))] : []),
        ...(callbacksHtml ? [heading(2, 'callbacks', 'Callback')] : []),
        ...(inbound ? [] : [heading(2, 'code-samples', t(ctx, 'examples'))]),
    ];
    const securitySchemes = Array.from(model.securitySchemes.keys());
    const parameterNames = operation.parameters.map((parameter) => parameter.name);
    const responseStatuses = operation.responses.map((response) => response.status);
    const tagNames = operation.tags || [];
    const serversHtml =
        !inbound && options.servers !== false && operation.servers.length
            ? `<h3 class="dg-openapi-subheading">${t(ctx, 'servers')}</h3>${renderServers(operation.servers, ctx)}`
            : '';

    const descriptionHtml = renderOperationDescription(operation);
    const endpointSection = `<h2 id="endpoint" class="dg-openapi-heading">${endpointTitle}</h2>${renderEndpointBlock(operation, ctx)}${serversHtml}`;
    const parametersSection = parametersHtml
        ? `<h2 id="parameters" class="dg-openapi-heading">${t(ctx, 'parameters')}</h2>${parametersHtml}`
        : '';
    const requestBodySection = operation.requestBody
        ? `${renderRequestBodyHeading(operation, ctx)}${renderRequestBody(operation.requestBody, ctx)}`
        : '';
    const responsesSection = responsesHtml
        ? `<h2 id="responses" class="dg-openapi-heading">${t(ctx, 'responses')}</h2>${responsesHtml}`
        : '';
    const samplesSection = inbound
        ? ''
        : `<h2 id="code-samples" class="dg-openapi-heading">${t(ctx, 'examples')}</h2>${renderCodeSamples(operation, ctx)}`;

    let bodyHtml: string;
    if (layout === 'left-right') {
        bodyHtml = `<div class="dg-openapi-operation-layout">
<div class="dg-openapi-operation-main">
${descriptionHtml}
${parametersSection}
${requestBodySection}
${responsesSection}
${callbacksHtml}
</div>
<aside class="dg-openapi-operation-aside">
${endpointSection}
${samplesSection}
</aside>
</div>`;
    } else {
        bodyHtml = `${descriptionHtml}
${endpointSection}
${parametersSection}
${requestBodySection}
${responsesSection}
${callbacksHtml}
${samplesSection}`;
    }

    const pageKind = operation.kind === 'webhook' || operation.kind === 'callback' ? operation.kind : 'operation';
    const html = `<div class="dg-openapi dg-openapi-operation dg-openapi-${pageKind} dg-openapi-layout-${layout}">${bodyHtml}</div>`;

    const searchFields = [
        operation.operationId || '',
        operation.method.toUpperCase(),
        operation.path,
        operation.webhookName || '',
        operation.callbackName || '',
        operation.callbackExpression || '',
        operation.summary || '',
        operation.description || '',
        ...tagNames,
        ...parameterNames,
        ...responseStatuses,
        ...securitySchemes,
        ...(operation.requestBody?.content.map((item) => item.mediaType) || []),
    ];
    return createPage(
        pageKind,
        operation.routePath || '',
        operation.title,
        html,
        headings,
        searchFields,
        undefined,
        operation.description || operation.summary,
    );
}

function renderModelPage(entry: OpenApiModelEntry, ctx: RenderContext): RenderedOpenApiPage {
    const headings: HeadingLink[] = [heading(2, 'schema', 'Schema')];
    const html = `<div class="dg-openapi dg-openapi-model"><h2 id="schema" class="dg-openapi-heading">Schema</h2>${renderSchema(
        entry.schema,
        entry.filePath,
        ctx,
        {
            root: true,
            showDescription: true,
            stack: [`model:${entry.name}`],
        },
    )}</div>`;
    return createPage(
        'model',
        entry.routePath || '',
        entry.name,
        html,
        headings,
        [entry.name],
        'Schema',
        getSchemaDescription(entry.schema, entry.filePath, ctx.model),
    );
}

export function renderOpenApiPages(
    model: OpenApiDocumentModel,
    basePath: string,
    linkPrefix = '',
    options: OpenApiRenderOptions = {},
): RenderedOpenApiPage[] {
    const ctx: RenderContext = { model, linkPrefix, locale: options.locale || 'zh-cn' };
    const pages: RenderedOpenApiPage[] = [renderOverviewPage(model, basePath, ctx, options)];
    model.operations.forEach((operation) => {
        pages.push(renderOperationPage(operation, model, ctx, options));
    });
    model.webhooks.forEach((operation) => {
        pages.push(renderOperationPage(operation, model, ctx, options));
    });
    model.callbackOperations.forEach((operation) => {
        pages.push(renderOperationPage(operation, model, ctx, options));
    });
    model.models.forEach((entry) => {
        pages.push(renderModelPage(entry, ctx));
    });
    return pages;
}
