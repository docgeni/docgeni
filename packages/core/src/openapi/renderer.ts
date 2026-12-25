import * as Prism from 'node-prismjs';
import { DocgeniOpenApiLayout, HeadingLink } from '../interfaces';
import { htmlToPlainText } from '../builders/search-index-builder';
import {
    OpenApiDocumentModel,
    OpenApiGroupModel,
    OpenApiMediaModel,
    OpenApiModelEntry,
    OpenApiOperationModel,
    OpenApiParameterModel,
    OpenApiRequestBodyModel,
    OpenApiResponseModel,
    OpenApiServerModel,
} from './model';
import { isPlainObject } from './utils';

export type OpenApiPageKind = 'overview' | 'group' | 'operation' | 'model';

export interface RenderedOpenApiPage {
    kind: OpenApiPageKind;
    title: string;
    subtitle?: string;
    routePath: string;
    assetName: string;
    html: string;
    searchText: string;
    headings: HeadingLink[];
}

interface RenderContext {
    model: OpenApiDocumentModel;
    linkPrefix: string;
}

const PARAMETER_LOCATION_LABELS: Record<string, string> = {
    path: 'Path 参数',
    query: 'Query 参数',
    header: 'Header 参数',
    cookie: 'Cookie 参数',
};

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

function renderInlineMarkdown(text: string): string {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    return html;
}

function renderMarkdown(text?: string): string {
    if (!text || !text.trim()) {
        return '';
    }
    if (/^\s*<[a-zA-Z]/.test(text)) {
        return text;
    }
    return text
        .trim()
        .split(/\n{2,}/)
        .map((paragraph) => `<p>${renderInlineMarkdown(paragraph).replace(/\n/g, '<br />')}</p>`)
        .join('\n');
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

function renderSchemaMeta(schema: unknown, filePath: string, model: OpenApiDocumentModel): string {
    if (!isPlainObject(schema)) {
        return '';
    }
    const resolved = resolveSchemaValue(schema, filePath, model);
    const source = isPlainObject(resolved.schema) ? resolved.schema : schema;
    const parts: string[] = [];
    const add = (label: string, value: string) =>
        parts.push(`<span class="dg-openapi-meta-item"><strong>${escapeHtml(label)}：</strong>${value}</span>`);
    if (source.default !== undefined) {
        add('默认值', `<code>${escapeHtml(stringifyValue(source.default))}</code>`);
    }
    if (source.example !== undefined) {
        add('示例', `<code>${escapeHtml(stringifyValue(source.example))}</code>`);
    }
    if (Array.isArray(source.examples) && source.examples.length) {
        add('示例', `<code>${escapeHtml(stringifyValue(source.examples[0]))}</code>`);
    }
    if (Array.isArray(source.enum) && source.enum.length) {
        add('可选值', source.enum.map((item: unknown) => `<code>${escapeHtml(stringifyValue(item))}</code>`).join('、'));
    }
    if (source.const !== undefined) {
        add('常量', `<code>${escapeHtml(stringifyValue(source.const))}</code>`);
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
        parts.push('<span class="dg-openapi-badge dg-openapi-badge-readonly">只读</span>');
    }
    if (source.writeOnly) {
        parts.push('<span class="dg-openapi-badge dg-openapi-badge-writeonly">只写</span>');
    }
    if (source.deprecated) {
        parts.push('<span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span>');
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

function renderPropertyBadges(property: unknown): string {
    if (!isPlainObject(property)) {
        return '';
    }
    return `${property.readOnly ? '<span class="dg-openapi-badge dg-openapi-badge-readonly">只读</span>' : ''}${
        property.writeOnly ? '<span class="dg-openapi-badge dg-openapi-badge-writeonly">只写</span>' : ''
    }${property.deprecated ? '<span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span>' : ''}`;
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
    const metaHtml = renderSchemaMeta(property, filePath, model);
    const typeHtml = renderPropertyType(property, filePath, ctx);
    const badges = renderPropertyBadges(property);
    const requiredStar = required ? '<span class="dg-openapi-required-star" title="必填">*</span>' : '';
    const modelName =
        isPlainObject(property) && typeof property.$ref === 'string' ? getModelNameByRef(property.$ref, filePath, model) : undefined;
    const cycle = !!modelName && stack.includes(`model:${modelName}`);
    const cycleHint = cycle ? '<span class="dg-openapi-cycle-hint">（循环引用）</span>' : '';
    const nested = !cycle && isNestedSchema(property, filePath, model);
    const head = `<code class="dg-openapi-property-name">${escapeHtml(name)}</code>${requiredStar}${typeHtml}${badges}${cycleHint}`;

    if (nested) {
        const nestedContent = renderSchema(property, filePath, ctx, {
            depth: depth + 1,
            stack,
            showDescription: false,
            omitModelLink: true,
        });
        return `<details class="dg-openapi-schema-property dg-openapi-schema-property--nested">
<summary class="dg-openapi-property-head">${renderArrow()}${head}</summary>
<div class="dg-openapi-property-body">${descriptionHtml}${metaHtml}${nestedContent}</div>
</details>`;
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
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">oneOf（任一）</div><div class="dg-openapi-composition-items">${schema.oneOf
            .map(
                (item: unknown) =>
                    `<div class="dg-openapi-composition-item">${renderSchema(item, filePath, ctx, { depth: depth + 1, stack })}</div>`,
            )
            .join('<div class="dg-openapi-composition-or">或</div>')}</div></div>`;
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length) {
        html += `<div class="dg-openapi-composition"><div class="dg-openapi-composition-title">anyOf（任意）</div><div class="dg-openapi-composition-items">${schema.anyOf
            .map(
                (item: unknown) =>
                    `<div class="dg-openapi-composition-item">${renderSchema(item, filePath, ctx, { depth: depth + 1, stack })}</div>`,
            )
            .join('<div class="dg-openapi-composition-or">或</div>')}</div></div>`;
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
            additionalHtml = `<div class="dg-openapi-schema-property"><div class="dg-openapi-property-head"><code class="dg-openapi-property-name">[key: string]</code><span class="dg-openapi-type">any</span><span class="dg-openapi-optional">额外属性</span></div></div>`;
        } else if (isPlainObject(schema.additionalProperties)) {
            const additionalType = renderPropertyType(schema.additionalProperties, filePath, ctx);
            additionalHtml = `<details class="dg-openapi-schema-property dg-openapi-schema-property--nested"><summary class="dg-openapi-property-head">${renderArrow()}<code class="dg-openapi-property-name">[key: string]</code>${additionalType}</summary><div class="dg-openapi-property-body">${renderSchema(
                schema.additionalProperties,
                filePath,
                ctx,
                { depth: depth + 1, stack, showDescription: false, omitModelLink: true },
            )}</div></details>`;
        }
        html += `<div class="dg-openapi-schema-object">${propertiesHtml || additionalHtml ? `<div class="dg-openapi-schema-properties">${propertiesHtml}${additionalHtml}</div>` : `<div class="dg-openapi-schema-type-line"><span class="dg-openapi-type">${escapeHtml(typeLabel || 'object')}</span>${renderSchemaMeta(schema, filePath, model)}</div>`}</div>`;
        return html;
    }

    if (isArrayLike) {
        const itemsSchema = schema.items;
        const itemsComplex = itemsSchema && isComplexSchema(itemsSchema);
        html += `<div class="dg-openapi-schema-array"><div class="dg-openapi-schema-type-line"><span class="dg-openapi-type">${escapeHtml(
            typeLabel,
        )}</span>${renderSchemaMeta(schema, filePath, model)}</div>`;
        if (itemsComplex && depth < 8) {
            html += `<details class="dg-openapi-schema-details"><summary>${renderArrow()}<span>元素结构</span></summary>${renderSchema(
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

    const constraints = renderSchemaMeta(schema, filePath, model);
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
                return `<div class="dg-openapi-schema">${descriptionHtml}<div class="dg-openapi-schema-ref"><span class="dg-openapi-cycle">${link}<span class="dg-openapi-cycle-hint">（循环引用）</span></span></div></div>`;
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
                : `<div class="dg-openapi-schema-ref"><span class="dg-openapi-model-ref-label">模型：</span>${link}</div>`;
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
            )}<span class="dg-openapi-cycle-hint">（循环引用）</span></span></div>`;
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
    model: OpenApiDocumentModel,
): Array<{ name: string; value?: unknown; externalValue?: string }> {
    const entries: Array<{ name: string; value?: unknown; externalValue?: string }> = [];
    if (example !== undefined) {
        entries.push({ name: '示例', value: example });
    }
    if (isPlainObject(examples)) {
        Object.keys(examples).forEach((name) => {
            let value = examples[name];
            try {
                const resolved = model.resolver.deref(value, filePath);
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

function renderExampleGroup(media: OpenApiMediaModel, model: OpenApiDocumentModel): string {
    const entries = resolveExampleEntries(media.example, media.examples, media.filePath, model);
    if (!entries.length && media.schema !== undefined) {
        const sample = generateSampleFromSchema(media.schema, media.filePath, model);
        if (sample !== undefined) {
            entries.push({ name: '示例（根据 Schema 生成）', value: sample });
        }
    }
    if (!entries.length) {
        return `<p class="dg-openapi-empty">暂无示例</p>`;
    }
    return `<div class="dg-openapi-examples">${entries
        .map((entry) => {
            const showTitle = entries.length > 1 || entry.name !== '示例';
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

function getParameterSchema(parameter: OpenApiParameterModel): { schema?: Record<string, any> | boolean; filePath: string } {
    if (parameter.schema !== undefined) {
        return { schema: parameter.schema, filePath: parameter.filePath };
    }
    if (parameter.content && parameter.content.length && parameter.content[0].schema !== undefined) {
        return { schema: parameter.content[0].schema, filePath: parameter.content[0].filePath };
    }
    return { schema: undefined, filePath: parameter.filePath };
}

function getParameterExplicitExample(parameter: OpenApiParameterModel, model: OpenApiDocumentModel): unknown {
    if (parameter.example !== undefined) {
        return parameter.example;
    }
    const entries = resolveExampleEntries(undefined, parameter.examples, parameter.filePath, model);
    if (entries.length) {
        return entries[0].value;
    }
    const { schema, filePath } = getParameterSchema(parameter);
    if (isPlainObject(schema) && schema.example !== undefined) {
        return schema.example;
    }
    if (schema !== undefined && schema !== null) {
        const resolved = resolveSchemaValue(schema, filePath, model);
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

function getParameterCodeValue(parameter: OpenApiParameterModel, model: OpenApiDocumentModel): unknown {
    const explicit = getParameterExplicitExample(parameter, model);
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

function renderServers(servers: OpenApiServerModel[]): string {
    if (!servers.length) {
        return '';
    }
    const rows = servers
        .map((server) => {
            const url = resolveServerUrl(server);
            const variables =
                isPlainObject(server.variables) && Object.keys(server.variables).length
                    ? `<div class="dg-openapi-server-variables">变量：${Object.keys(server.variables)
                          .map((name) => {
                              const variable = server.variables![name];
                              const defaultValue = isPlainObject(variable) ? variable.default : undefined;
                              return `<code>${escapeHtml(name)}</code>${defaultValue !== undefined ? `=${escapeHtml(String(defaultValue))}` : ''}`;
                          })
                          .join('、')}</div>`
                    : '';
            return `<tr><td><code>${escapeHtml(url)}</code>${variables}</td><td>${escapeHtml(server.description || '-')}</td></tr>`;
        })
        .join('');
    return `<table class="dg-openapi-table dg-openapi-servers"><thead><tr><th>URL</th><th>说明</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderSecuritySchemeDetails(schemeName: string, requirementScopes: string[], ctx: RenderContext): string {
    const model = ctx.model;
    const entry = model.securitySchemes.get(schemeName);
    if (!entry) {
        return `<div class="dg-openapi-security-scheme"><code class="dg-openapi-security-name">${escapeHtml(schemeName)}</code><span class="dg-openapi-security-type">未定义</span></div>`;
    }
    const scheme = entry.scheme;
    const type = typeof scheme.type === 'string' ? scheme.type : 'unknown';
    const details: string[] = [];
    if (scheme.description) {
        details.push(`<div class="dg-openapi-security-description">${renderMarkdown(scheme.description)}</div>`);
    }
    if (type === 'apiKey') {
        details.push(
            `<div><strong>参数名：</strong><code>${escapeHtml(scheme.name || '')}</code> <strong>位置：</strong><code>${escapeHtml(scheme.in || '')}</code></div>`,
        );
    } else if (type === 'http') {
        details.push(
            `<div><strong>Scheme：</strong><code>${escapeHtml(scheme.scheme || '')}</code>${scheme.bearerFormat ? ` <strong>Bearer Format：</strong><code>${escapeHtml(scheme.bearerFormat)}</code>` : ''}</div>`,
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
                          .map((scope) => `<li><code>${escapeHtml(scope)}</code>：${escapeHtml(flow.scopes[scope] || '')}</li>`)
                          .join('')
                    : '';
                flowDescriptions.push(
                    `<div class="dg-openapi-oauth-flow"><strong>${escapeHtml(flowName)}</strong>${flow.authorizationUrl ? ` <span>授权地址：<code>${escapeHtml(flow.authorizationUrl)}</code></span>` : ''}${flow.tokenUrl ? ` <span>Token 地址：<code>${escapeHtml(flow.tokenUrl)}</code></span>` : ''}${scopes ? `<ul class="dg-openapi-scopes">${scopes}</ul>` : ''}</div>`,
                );
            });
            details.push(flowDescriptions.join(''));
        }
    } else if (type === 'openIdConnect') {
        details.push(`<div><strong>OpenID Connect URL：</strong><code>${escapeHtml(scheme.openIdConnectUrl || '')}</code></div>`);
    } else if (type === 'mutualTLS') {
        details.push(`<div>Mutual TLS 双向认证</div>`);
    }
    if (requirementScopes && requirementScopes.length) {
        details.push(
            `<div><strong>所需 Scopes：</strong>${requirementScopes.map((scope) => `<code>${escapeHtml(scope)}</code>`).join('、')}</div>`,
        );
    }
    return `<div class="dg-openapi-security-scheme"><div class="dg-openapi-security-head"><code class="dg-openapi-security-name">${escapeHtml(
        schemeName,
    )}</code><span class="dg-openapi-security-type">${escapeHtml(type)}</span></div>${details.join('')}</div>`;
}

function renderSecurityRequirements(security: Array<Record<string, string[]>>, ctx: RenderContext): string {
    if (!security || security.length === 0 || security.every((requirement) => Object.keys(requirement).length === 0)) {
        return `<p class="dg-openapi-empty">无需认证</p>`;
    }
    const requirements = security.filter((requirement) => Object.keys(requirement).length > 0);
    return `<div class="dg-openapi-security">${requirements
        .map((requirement, index) => {
            const schemes = Object.entries(requirement).map(([name, scopes]) => renderSecuritySchemeDetails(name, scopes || [], ctx));
            return `<div class="dg-openapi-security-requirement"><div class="dg-openapi-security-requirement-label">${
                requirements.length > 1 ? `认证方案 ${index + 1}` : '认证要求'
            }</div>${schemes.join('<div class="dg-openapi-security-and">且</div>')}</div>`;
        })
        .join('<div class="dg-openapi-security-or">或</div>')}</div>`;
}

function renderAllSecuritySchemes(ctx: RenderContext): string {
    const schemes = Array.from(ctx.model.securitySchemes.keys());
    if (!schemes.length) {
        return `<p class="dg-openapi-empty">未定义认证方式（无需认证）</p>`;
    }
    return `<div class="dg-openapi-security">${schemes.map((name) => renderSecuritySchemeDetails(name, [], ctx)).join('')}</div>`;
}

function renderParameters(parameters: OpenApiParameterModel[], ctx: RenderContext): string {
    if (!parameters.length) {
        return `<p class="dg-openapi-empty">无请求参数</p>`;
    }
    const model = ctx.model;
    const groups = ['path', 'query', 'header', 'cookie'];
    const html = groups
        .map((location) => {
            const list = parameters.filter((parameter) => parameter.in === location);
            if (!list.length) {
                return '';
            }
            const items = list
                .map((parameter) => {
                    const { schema, filePath } = getParameterSchema(parameter);
                    const typeLabel = schema !== undefined ? getSchemaTypeLabel(schema, filePath, model) : '-';
                    const defaultValue = getParameterDefault(parameter, model);
                    const example = getParameterExplicitExample(parameter, model);
                    const description =
                        parameter.description || (schema !== undefined ? getSchemaDescription(schema, filePath, model) : '');
                    const requiredStar = parameter.required ? '<span class="dg-openapi-required-star" title="必填">*</span>' : '';
                    return `<div class="dg-openapi-parameter">
<div class="dg-openapi-parameter-head">
<code class="dg-openapi-parameter-name">${escapeHtml(parameter.name)}</code>${requiredStar}
<span class="dg-openapi-parameter-type"><span class="dg-openapi-field-label">类型</span><span class="dg-openapi-type">${escapeHtml(
                        typeLabel,
                    )}</span></span>
<span class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">默认值</span><code>${
                        defaultValue !== undefined ? escapeHtml(stringifyValue(defaultValue)) : '-'
                    }</code></span>
<span class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">示例</span><code>${
                        example !== undefined ? escapeHtml(stringifyValue(example)) : '-'
                    }</code></span>
${parameter.deprecated ? '<span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span>' : ''}
</div>
<div class="dg-openapi-parameter-description">${description ? renderMarkdown(description) : '-'}</div>
</div>`;
                })
                .join('');
            return `<h3 class="dg-openapi-subheading">${escapeHtml(
                PARAMETER_LOCATION_LABELS[location] || location,
            )}<span class="dg-openapi-count">${list.length}</span></h3><div class="dg-openapi-parameter-list">${items}</div>`;
        })
        .join('');
    return html || `<p class="dg-openapi-empty">无请求参数</p>`;
}

function renderMediaContent(content: OpenApiMediaModel[], ctx: RenderContext, options: { typeNamePrefix?: string } = {}): string {
    if (!content.length) {
        return `<p class="dg-openapi-empty">无内容定义</p>`;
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
                    : `<p class="dg-openapi-empty">无 Schema</p>`;
            const exampleHtml = renderExampleGroup(media, ctx.model);
            const typeHtml =
                media.schema !== undefined
                    ? renderCodeBlock(buildTypeScriptContent(media.schema, media.filePath, ctx, typeName), 'typescript')
                    : `<p class="dg-openapi-empty">无 Schema</p>`;
            return `<div class="dg-openapi-media-type">
<div class="dg-openapi-media-header"><span class="dg-openapi-label">Content-Type</span><code>${escapeHtml(media.mediaType)}</code></div>
<div class="dg-openapi-body-groups"><tabs mode="code-group"><tab label="Schema">${schemaHtml}</tab><tab label="Example">${exampleHtml}</tab><tab label="Type">${typeHtml}</tab></tabs></div>
</div>`;
        })
        .join('');
}

function renderRequestBody(body: OpenApiRequestBodyModel | undefined, ctx: RenderContext): string {
    if (!body) {
        return `<p class="dg-openapi-empty">无请求体</p>`;
    }
    const descriptionHtml = body.description ? `<div class="dg-openapi-description">${renderMarkdown(body.description)}</div>` : '';
    const requiredBadge = body.required ? '<span class="dg-openapi-required">必填</span>' : '<span class="dg-openapi-optional">可选</span>';
    return `<div class="dg-openapi-request-body">${descriptionHtml}<div class="dg-openapi-required-line">请求体${requiredBadge}</div>${renderMediaContent(
        body.content,
        ctx,
        { typeNamePrefix: 'RequestBody' },
    )}</div>`;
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
            return `<div class="dg-openapi-parameter">
<div class="dg-openapi-parameter-head">
<code class="dg-openapi-parameter-name">${escapeHtml(header.name)}</code>${
                header.required ? '<span class="dg-openapi-required-star" title="必填">*</span>' : ''
            }
<span class="dg-openapi-parameter-type"><span class="dg-openapi-field-label">类型</span><span class="dg-openapi-type">${escapeHtml(
                typeLabel,
            )}</span></span>
<span class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">默认值</span><code>${
                defaultValue !== undefined ? escapeHtml(stringifyValue(defaultValue)) : '-'
            }</code></span>
<span class="dg-openapi-parameter-field"><span class="dg-openapi-field-label">示例</span><code>${
                exampleValue !== undefined ? escapeHtml(stringifyValue(exampleValue)) : '-'
            }</code></span>
${header.deprecated ? '<span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span>' : ''}
</div>
<div class="dg-openapi-parameter-description">${header.description ? renderMarkdown(header.description) : '-'}</div>
</div>`;
        })
        .join('');
    return `<div class="dg-openapi-response-headers"><div class="dg-openapi-label">响应头</div><div class="dg-openapi-parameter-list">${items}</div></div>`;
}

function renderResponses(responses: OpenApiResponseModel[], ctx: RenderContext): string {
    if (!responses.length) {
        return `<p class="dg-openapi-empty">无响应定义</p>`;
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
            return `<div class="dg-openapi-response"><div class="dg-openapi-response-header"><span class="dg-openapi-status dg-openapi-status-${statusClass}">${escapeHtml(
                response.status,
            )}</span><span class="dg-openapi-response-description">${escapeHtml(response.description || '')}</span></div>${headersHtml}${renderMediaContent(
                response.content,
                ctx,
                { typeNamePrefix: typePrefix },
            )}</div>`;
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
        const value = stringifyCodeValue(getParameterCodeValue(parameter, model));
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
        const entries = resolveExampleEntries(media.example, media.examples, media.filePath, model);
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

function createPage(
    kind: OpenApiPageKind,
    routePath: string,
    title: string,
    html: string,
    headings: HeadingLink[],
    extraSearchText: string[] = [],
    subtitle?: string,
): RenderedOpenApiPage {
    const searchText = [title, ...extraSearchText, htmlToPlainText(html)].filter(Boolean).join(' ');
    return {
        kind,
        title,
        subtitle,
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

function renderBreadcrumb(ctx: RenderContext, items: Array<{ title: string; path?: string }>): string {
    return `<div class="dg-openapi-breadcrumb">${items
        .map((item) =>
            item.path
                ? linkTo(ctx, item.path, escapeHtml(item.title), 'dg-openapi-breadcrumb-link')
                : `<span class="dg-openapi-breadcrumb-current">${escapeHtml(item.title)}</span>`,
        )
        .join('<span class="dg-openapi-breadcrumb-sep">/</span>')}</div>`;
}

function renderOverviewPage(model: OpenApiDocumentModel, basePath: string, ctx: RenderContext): RenderedOpenApiPage {
    const headings: HeadingLink[] = [];
    const info = model.info;
    const sections: string[] = [];
    sections.push(
        `<div class="dg-openapi-hero"><div class="dg-openapi-hero-title">${escapeHtml(
            info.title,
        )}${info.version ? ` <span class="dg-openapi-version">v${escapeHtml(info.version)}</span>` : ''}</div>${
            info.description ? `<div class="dg-openapi-description">${renderMarkdown(info.description)}</div>` : ''
        }${
            info.license?.name
                ? `<div class="dg-openapi-hero-meta">License：${info.license.url ? `<a href="${escapeAttr(info.license.url)}" target="_blank" rel="noopener">${escapeHtml(info.license.name)}</a>` : escapeHtml(info.license.name)}</div>`
                : ''
        }</div>`,
    );

    if (model.servers.length) {
        headings.push(heading(2, 'servers', '服务器'));
        sections.push(`<h2 id="servers" class="dg-openapi-heading">服务器</h2>${renderServers(model.servers)}`);
    }

    headings.push(heading(2, 'authentication', '认证方式'));
    sections.push(`<h2 id="authentication" class="dg-openapi-heading">认证方式</h2>${renderAllSecuritySchemes(ctx)}`);

    if (model.groups.length) {
        headings.push(heading(2, 'groups', '接口分组'));
        const groupCards = model.groups
            .map((group) =>
                linkTo(
                    ctx,
                    group.routePath || '',
                    `<div class="dg-openapi-group-card-title">${escapeHtml(
                        group.name,
                    )}</div><div class="dg-openapi-group-card-meta">${group.operations.length} 个接口</div>${
                        group.description ? `<div class="dg-openapi-group-card-description">${renderMarkdown(group.description)}</div>` : ''
                    }`,
                    'dg-openapi-group-card',
                ),
            )
            .join('');
        sections.push(`<h2 id="groups" class="dg-openapi-heading">接口分组</h2><div class="dg-openapi-group-list">${groupCards}</div>`);
    }

    if (model.models.length) {
        headings.push(heading(2, 'models', '数据模型'));
        const modelLinks = model.models
            .map((entry) => linkTo(ctx, entry.routePath || '', escapeHtml(entry.name), 'dg-openapi-model-card'))
            .join('');
        sections.push(`<h2 id="models" class="dg-openapi-heading">数据模型</h2><div class="dg-openapi-model-list">${modelLinks}</div>`);
    }

    const html = `<div class="dg-openapi dg-openapi-overview">${sections.join('')}</div>`;
    return createPage('overview', basePath, info.title, html, headings, [info.title, info.version, info.description || '']);
}

function renderGroupPage(group: OpenApiGroupModel, model: OpenApiDocumentModel, basePath: string, ctx: RenderContext): RenderedOpenApiPage {
    const headings: HeadingLink[] = [heading(2, 'operations', '接口列表')];
    const operationsHtml = group.operations
        .map((operation) => {
            return linkTo(
                ctx,
                operation.routePath || '',
                `<div class="dg-openapi-operation-card-head"><span class="dg-method dg-method-${operation.method}">${operation.method.toUpperCase()}</span><code class="dg-openapi-operation-path">${escapeHtml(
                    operation.path,
                )}</code></div><div class="dg-openapi-operation-card-title">${escapeHtml(operation.title)}</div>${
                    operation.operationId
                        ? `<div class="dg-openapi-operation-card-id"><code>${escapeHtml(operation.operationId)}</code></div>`
                        : ''
                }${operation.summary ? `<div class="dg-openapi-operation-card-summary">${escapeHtml(operation.summary)}</div>` : ''}`,
                'dg-openapi-operation-card',
            );
        })
        .join('');
    const html = `<div class="dg-openapi dg-openapi-group">${renderBreadcrumb(ctx, [
        { title: model.info.title, path: basePath },
        { title: group.name },
    ])}${
        group.description ? `<div class="dg-openapi-description">${renderMarkdown(group.description)}</div>` : ''
    }<h2 id="operations" class="dg-openapi-heading">接口列表<span class="dg-openapi-count">${group.operations.length}</span></h2><div class="dg-openapi-operation-list">${operationsHtml}</div></div>`;
    const tags = group.operations.flatMap((operation) => operation.tags);
    return createPage('group', group.routePath || '', group.name, html, headings, [group.name, group.description || '', ...tags]);
}

function renderOperationHead(operation: OpenApiOperationModel, ctx: RenderContext, options: { showEndpointLine: boolean }): string {
    const tagLinks = operation.tags
        .map((tag) => {
            const group = ctx.model.groups.find((item) => item.name === tag);
            return group
                ? linkTo(ctx, group.routePath || '', escapeHtml(tag), 'dg-openapi-tag')
                : `<span class="dg-openapi-tag">${escapeHtml(tag)}</span>`;
        })
        .join('');
    const endpointLine = options.showEndpointLine
        ? `<div class="dg-openapi-operation-line"><span class="dg-method dg-method-${operation.method}">${operation.method.toUpperCase()}</span><code class="dg-openapi-path">${escapeHtml(
              operation.path,
          )}</code>${operation.deprecated ? '<span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span>' : ''}</div>`
        : operation.deprecated
          ? `<div class="dg-openapi-operation-line"><span class="dg-openapi-badge dg-openapi-badge-deprecated">已废弃</span></div>`
          : '';
    const descriptionHtml = operation.description
        ? `<div class="dg-openapi-description">${renderMarkdown(operation.description)}</div>`
        : operation.summary
          ? `<div class="dg-openapi-description">${renderMarkdown(operation.summary)}</div>`
          : '';
    return `<div class="dg-openapi-operation-head">
  ${endpointLine}
  ${operation.operationId ? `<div class="dg-openapi-operation-id">operationId：<code>${escapeHtml(operation.operationId)}</code></div>` : ''}
  ${tagLinks ? `<div class="dg-openapi-operation-tags">标签：${tagLinks}</div>` : ''}
  ${descriptionHtml}
  ${operation.externalDocs?.url ? `<div class="dg-openapi-operation-external">外部文档：<a href="${escapeAttr(operation.externalDocs.url)}" target="_blank" rel="noopener">${escapeHtml(operation.externalDocs.description || operation.externalDocs.url)}</a></div>` : ''}
</div>`;
}

function renderEndpointBlock(operation: OpenApiOperationModel, fullUrl: string): string {
    return `<div class="dg-openapi-endpoint"><span class="dg-method dg-method-${operation.method}">${operation.method.toUpperCase()}</span><code class="dg-openapi-full-url">${escapeHtml(
        fullUrl,
    )}</code></div>`;
}

function renderOperationPage(
    operation: OpenApiOperationModel,
    groupForBreadcrumb: OpenApiGroupModel | undefined,
    model: OpenApiDocumentModel,
    basePath: string,
    ctx: RenderContext,
    layout: DocgeniOpenApiLayout = 'default',
): RenderedOpenApiPage {
    const headings: HeadingLink[] = [
        ...(layout === 'left-right' ? [heading(2, 'description', '说明')] : []),
        heading(2, 'endpoint', 'API 地址'),
        heading(2, 'authentication', '认证'),
        heading(2, 'parameters', '请求参数'),
        heading(2, 'request-body', '请求体'),
        heading(2, 'responses', '响应'),
        heading(2, 'code-samples', '示例'),
    ];
    const server = operation.servers[0] || model.servers[0];
    const fullUrl = joinUrl(resolveServerUrl(server || { url: '/', filePath: model.filePath }), operation.path);
    const breadcrumbs: Array<{ title: string; path?: string }> = [{ title: model.info.title, path: basePath }];
    if (groupForBreadcrumb) {
        breadcrumbs.push({ title: groupForBreadcrumb.name, path: groupForBreadcrumb.routePath });
    }
    breadcrumbs.push({ title: operation.title });

    const securitySchemes = Array.from(model.securitySchemes.keys());
    const parameterNames = operation.parameters.map((parameter) => parameter.name);
    const responseStatuses = operation.responses.map((response) => response.status);
    const tagNames = operation.tags || [];

    const endpointSection = `<h2 id="endpoint" class="dg-openapi-heading">API 地址</h2>${renderEndpointBlock(
        operation,
        fullUrl,
    )}${operation.servers.length ? `<h3 class="dg-openapi-subheading">服务器</h3>${renderServers(operation.servers)}` : ''}`;
    const authSection = `<h2 id="authentication" class="dg-openapi-heading">认证</h2>${renderSecurityRequirements(
        operation.security,
        ctx,
    )}`;
    const parametersSection = `<h2 id="parameters" class="dg-openapi-heading">请求参数</h2>${renderParameters(operation.parameters, ctx)}`;
    const requestBodySection = `<h2 id="request-body" class="dg-openapi-heading">请求体</h2>${renderRequestBody(
        operation.requestBody,
        ctx,
    )}`;
    const responsesSection = `<h2 id="responses" class="dg-openapi-heading">响应</h2>${renderResponses(operation.responses, ctx)}`;
    const samplesSection = `<h2 id="code-samples" class="dg-openapi-heading">示例</h2>${renderCodeSamples(operation, ctx)}`;

    let bodyHtml: string;
    if (layout === 'left-right') {
        bodyHtml = `<div class="dg-openapi-operation-layout">
<div class="dg-openapi-operation-main">
<h2 id="description" class="dg-openapi-heading">说明</h2>
${renderOperationHead(operation, ctx, { showEndpointLine: false })}
${authSection}
${parametersSection}
${requestBodySection}
${responsesSection}
</div>
<aside class="dg-openapi-operation-aside">
${endpointSection}
${samplesSection}
</aside>
</div>`;
    } else {
        bodyHtml = `${renderOperationHead(operation, ctx, { showEndpointLine: true })}
${endpointSection}
${authSection}
${parametersSection}
${requestBodySection}
${responsesSection}
${samplesSection}`;
    }

    const html = `<div class="dg-openapi dg-openapi-operation dg-openapi-layout-${layout}">${renderBreadcrumb(
        ctx,
        breadcrumbs,
    )}${bodyHtml}</div>`;

    const searchFields = [
        operation.operationId || '',
        operation.method.toUpperCase(),
        operation.path,
        operation.summary || '',
        operation.description || '',
        ...tagNames,
        ...parameterNames,
        ...responseStatuses,
        ...securitySchemes,
        ...(operation.requestBody?.content.map((item) => item.mediaType) || []),
    ];
    return createPage('operation', operation.routePath || '', operation.title, html, headings, searchFields);
}

function renderModelPage(entry: OpenApiModelEntry, model: OpenApiDocumentModel, basePath: string, ctx: RenderContext): RenderedOpenApiPage {
    const headings: HeadingLink[] = [heading(2, 'schema', 'Schema')];
    const html = `<div class="dg-openapi dg-openapi-model">${renderBreadcrumb(ctx, [
        { title: model.info.title, path: basePath },
        { title: entry.name },
    ])}<h2 id="schema" class="dg-openapi-heading">Schema</h2>${renderSchema(entry.schema, entry.filePath, ctx, {
        root: true,
        showDescription: true,
        stack: [`model:${entry.name}`],
    })}</div>`;
    return createPage('model', entry.routePath || '', entry.name, html, headings, [entry.name], 'Schema');
}

export function renderOpenApiPages(
    model: OpenApiDocumentModel,
    basePath: string,
    linkPrefix = '',
    layout: DocgeniOpenApiLayout = 'default',
): RenderedOpenApiPage[] {
    const ctx: RenderContext = { model, linkPrefix };
    const pages: RenderedOpenApiPage[] = [renderOverviewPage(model, basePath, ctx)];
    model.groups.forEach((group) => {
        pages.push(renderGroupPage(group, model, basePath, ctx));
    });
    model.operations.forEach((operation) => {
        const groupForBreadcrumb = model.groups.find((group) => operation.groupKeys.includes(group.name));
        pages.push(renderOperationPage(operation, groupForBreadcrumb, model, basePath, ctx, layout));
    });
    model.models.forEach((entry) => {
        pages.push(renderModelPage(entry, model, basePath, ctx));
    });
    return pages;
}
