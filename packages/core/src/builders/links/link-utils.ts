const HTML_ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
};

export const DEFAULT_BASE_HREF = '/';

export function normalizeBaseHref(baseHref?: string): string {
    if (!baseHref || !baseHref.trim()) {
        return DEFAULT_BASE_HREF;
    }
    let normalized = baseHref.trim().replace(/\\/g, '/');
    if (!normalized.startsWith('/')) {
        normalized = `/${normalized}`;
    }
    if (!normalized.endsWith('/')) {
        normalized = `${normalized}/`;
    }
    return normalized.replace(/\/{2,}/g, '/');
}

export function normalizeRoutePath(routePath: string): string {
    const segments: string[] = [];
    for (const segment of routePath.replace(/\\/g, '/').split('/')) {
        if (!segment || segment === '.') {
            continue;
        }
        if (segment === '..') {
            segments.pop();
            continue;
        }
        segments.push(segment);
    }
    return segments.join('/');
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

export function encodeHtmlAttr(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function isExternalHref(href: string): boolean {
    return /^(?:[a-zA-Z][a-zA-Z\d+.-]*:|\/\/)/.test(href);
}

export function splitHref(href: string): { path: string; suffix: string } {
    const hashIndex = href.indexOf('#');
    const queryIndex = href.indexOf('?');
    let suffixIndex = -1;
    if (hashIndex > -1 && queryIndex > -1) {
        suffixIndex = Math.min(hashIndex, queryIndex);
    } else if (hashIndex > -1) {
        suffixIndex = hashIndex;
    } else if (queryIndex > -1) {
        suffixIndex = queryIndex;
    }
    if (suffixIndex === -1) {
        return { path: href, suffix: '' };
    }
    return {
        path: href.slice(0, suffixIndex),
        suffix: href.slice(suffixIndex),
    };
}

export function safeDecodeURIComponent(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

export function isAssetPath(path: string): boolean {
    if (!path) {
        return false;
    }
    const normalized = path.replace(/^\/+/, '');
    if (normalized === 'assets' || normalized.startsWith('assets/')) {
        return true;
    }
    const lastSegment = normalized.split('/').pop() || '';
    if (lastSegment.endsWith('.md') || lastSegment.endsWith('.html') || lastSegment.endsWith('.htm')) {
        return false;
    }
    return /\.[a-zA-Z0-9]{1,8}$/.test(lastSegment);
}
