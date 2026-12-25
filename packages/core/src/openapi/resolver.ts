import { dirname, normalize, resolve } from '@angular-devkit/core';
import { fs } from '@docgeni/toolkit';
import { parse } from 'yaml';
import { isPlainObject, OpenApiError } from './utils';

export interface ResolvedRefTarget {
    filePath: string;
    pointer: string;
}

export function parseYamlDocument(text: string, filePath: string): Record<string, any> {
    let parsed: unknown;
    try {
        parsed = parse(text, { uniqueKeys: true });
    } catch (error) {
        throw new OpenApiError(`Failed to parse OpenAPI spec "${filePath}": ${error instanceof Error ? error.message : error}`);
    }
    if (!isPlainObject(parsed)) {
        throw new OpenApiError(`OpenAPI spec "${filePath}" must be a YAML or JSON object`);
    }
    return parsed;
}

function splitRef(ref: string, baseFilePath: string): ResolvedRefTarget {
    const normalizedBaseFilePath = normalize(baseFilePath);
    if (!ref || typeof ref !== 'string') {
        throw new OpenApiError(`Invalid $ref "${ref}" in "${normalizedBaseFilePath}"`);
    }
    const hashIndex = ref.indexOf('#');
    const filePart = hashIndex >= 0 ? ref.slice(0, hashIndex) : ref;
    const pointer = hashIndex >= 0 ? ref.slice(hashIndex) : '';
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(filePart) && !filePart.startsWith('file:')) {
        throw new OpenApiError(`Unable to resolve $ref "${ref}" in "${normalizedBaseFilePath}": remote references are not supported`);
    }
    let filePath = normalizedBaseFilePath;
    if (filePart) {
        let decodedFilePart = filePart;
        if (filePart.startsWith('file:')) {
            decodedFilePart = filePart.slice('file:'.length);
        }
        try {
            decodedFilePart = decodeURIComponent(decodedFilePart);
        } catch {
            // keep the raw file part when it is not URI encoded
        }
        filePath = resolve(dirname(normalizedBaseFilePath), normalize(decodedFilePart));
    }
    return { filePath, pointer };
}

export function resolveRefTarget(ref: string, baseFilePath: string): ResolvedRefTarget {
    return splitRef(ref, baseFilePath);
}

export function collectRefs(node: unknown, refs: string[] = [], seen = new Set<unknown>()): string[] {
    if (!node || typeof node !== 'object') {
        return refs;
    }
    if (seen.has(node)) {
        return refs;
    }
    seen.add(node);
    if (Array.isArray(node)) {
        node.forEach((item) => collectRefs(item, refs, seen));
        return refs;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.$ref === 'string') {
        refs.push(record.$ref);
    }
    Object.keys(record).forEach((key) => {
        // Examples, defaults and enums contain arbitrary payload data where "$ref" may be a literal value.
        if (key === '$ref' || key === 'example' || key === 'value' || key === 'default' || key === 'enum') {
            return;
        }
        collectRefs(record[key], refs, seen);
    });
    return refs;
}

function decodePointerSegment(segment: string): string {
    let decoded = segment;
    try {
        decoded = decodeURIComponent(segment);
    } catch {
        // ignore invalid percent encoding
    }
    return decoded.replace(/~1/g, '/').replace(/~0/g, '~');
}

function resolvePointer(document: Record<string, any>, pointer: string): unknown {
    if (!pointer || pointer === '#') {
        return document;
    }
    const fragment = pointer.startsWith('#') ? pointer.slice(1) : pointer;
    if (!fragment.startsWith('/')) {
        throw new Error(`unsupported JSON pointer "${pointer}"`);
    }
    let current: unknown = document;
    for (const rawSegment of fragment.slice(1).split('/')) {
        const segment = decodePointerSegment(rawSegment);
        if (current === null || current === undefined || typeof current !== 'object' || !(segment in (current as object))) {
            return undefined;
        }
        current = (current as Record<string, unknown>)[segment];
    }
    return current;
}

export class RefResolver {
    private documents = new Map<string, Record<string, any>>();

    constructor(
        private host: fs.DocgeniFsHost,
        private rootFilePath: string,
        rootDocument: Record<string, any>,
    ) {
        this.rootFilePath = normalize(rootFilePath);
        this.documents.set(this.rootFilePath, rootDocument);
    }

    public get rootPath(): string {
        return this.rootFilePath;
    }

    public getLoadedFilePaths(): string[] {
        return Array.from(this.documents.keys());
    }

    public async loadAllReferences(): Promise<void> {
        const queue = [this.rootFilePath];
        const visited = new Set<string>();
        while (queue.length) {
            const filePath = queue.shift()!;
            if (visited.has(filePath)) {
                continue;
            }
            visited.add(filePath);
            const document = this.documents.get(filePath);
            const refs = collectRefs(document);
            for (const ref of refs) {
                const target = splitRef(ref, filePath);
                if (!this.documents.has(target.filePath)) {
                    let text: string;
                    try {
                        text = await this.host.readFile(target.filePath);
                    } catch (error) {
                        throw new OpenApiError(`Unable to resolve $ref "${ref}" in "${filePath}": cannot read "${target.filePath}"`);
                    }
                    const parsedDocument = parseYamlDocument(text, target.filePath);
                    this.documents.set(target.filePath, parsedDocument);
                    queue.push(target.filePath);
                }
            }
        }

        for (const [filePath, document] of this.documents) {
            const refs = collectRefs(document);
            for (const ref of refs) {
                this.resolveRef(ref, filePath);
            }
        }
    }

    public resolveRefTarget(ref: string, baseFilePath: string): ResolvedRefTarget {
        return splitRef(ref, baseFilePath);
    }

    public resolveRef(ref: string, baseFilePath: string): { value: unknown; filePath: string; pointer: string } {
        const target = splitRef(ref, baseFilePath);
        const document = this.documents.get(target.filePath);
        if (!document) {
            throw new OpenApiError(`Unable to resolve $ref "${ref}" in "${baseFilePath}": "${target.filePath}" was not loaded`);
        }
        let value: unknown;
        try {
            value = resolvePointer(document, target.pointer);
        } catch (error) {
            throw new OpenApiError(
                `Unable to resolve $ref "${ref}" in "${baseFilePath}": ${error instanceof Error ? error.message : error}`,
            );
        }
        if (value === undefined) {
            throw new OpenApiError(
                `Unable to resolve $ref "${ref}" in "${baseFilePath}": pointer "${target.pointer || '#'}" does not exist in "${target.filePath}"`,
            );
        }
        return { value, filePath: target.filePath, pointer: target.pointer };
    }

    public deref<T = Record<string, any>>(value: unknown, baseFilePath: string): { value: T; filePath: string } {
        let current = value;
        let filePath = baseFilePath;
        const seen = new Set<string>();
        while (isPlainObject(current) && typeof current.$ref === 'string') {
            const resolved = this.resolveRef(current.$ref, filePath);
            const refId = `${resolved.filePath}#${resolved.pointer}`;
            if (seen.has(refId)) {
                throw new OpenApiError(`Unable to resolve circular $ref "${current.$ref}" in "${filePath}"`);
            }
            seen.add(refId);
            current = resolved.value;
            filePath = resolved.filePath;
        }
        return { value: current as T, filePath };
    }
}
