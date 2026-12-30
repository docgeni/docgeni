export interface OnlySelector {
    raw: string;
    segments: string[];
}

export function normalizeOnlySelectors(values?: string[] | string): string[] {
    const list = Array.isArray(values) ? values : values === undefined || values === null ? [] : [values];
    const result: string[] = [];
    list.forEach((value) => {
        String(value)
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
            .forEach((item) => {
                if (!result.includes(item)) {
                    result.push(item);
                }
            });
    });
    return result;
}

export function parseOnlySelectors(values?: string[] | string): OnlySelector[] {
    return normalizeOnlySelectors(values).map((raw) => {
        return {
            raw,
            segments: raw.split('/').filter(Boolean),
        };
    });
}

/**
 * Resolve a selector against a library/component. Selector forms:
 * - `component` matches the component in any library
 * - `lib/component` matches the component in the specified library
 * - `lib/component/example` matches one example of the specified component
 * - `component/example` matches one example in any library
 */
export function matchOnlySelector(selector: OnlySelector, libName: string, componentName: string): 'none' | 'component' | 'example' {
    const segments = selector.segments;
    if (segments.length === 1) {
        return segments[0] === componentName ? 'component' : 'none';
    }
    if (segments.length === 2) {
        if (segments[0] === libName) {
            return segments[1] === componentName ? 'component' : 'none';
        }
        return segments[0] === componentName ? 'example' : 'none';
    }
    if (segments.length === 3) {
        if (segments[0] === libName && segments[1] === componentName && segments[2]) {
            return 'example';
        }
    }
    return 'none';
}

export function getOnlySelectorExample(selector: OnlySelector, libName: string, componentName: string): string | undefined {
    const segments = selector.segments;
    if (segments.length === 2 && segments[0] !== libName && segments[0] === componentName) {
        return segments[1];
    }
    if (segments.length === 3 && segments[0] === libName && segments[1] === componentName) {
        return segments[2];
    }
    return undefined;
}
