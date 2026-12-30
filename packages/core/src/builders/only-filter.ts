export type OnlySelectorKind = 'component' | 'lib-component' | 'component-example' | 'lib-component-example' | 'invalid';

export interface OnlySelector {
    raw: string;
    segments: string[];
    kind: OnlySelectorKind;
    lib?: string;
    component?: string;
    example?: string;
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

/**
 * Resolve a selector against all configured library names so that `a/b` is always interpreted as
 * `<lib>/<component>` when `a` matches any library name, even if another library has a component
 * named `a` with an example named `b`.
 */
export function parseOnlySelectors(values?: string[] | string, libNames: string[] = []): OnlySelector[] {
    const libNameSet = new Set(libNames);
    return normalizeOnlySelectors(values).map((raw) => {
        const segments = raw.split('/').filter(Boolean);
        const selector: OnlySelector = {
            raw,
            segments,
            kind: 'invalid',
        };
        if (segments.length === 1) {
            selector.kind = 'component';
            selector.component = segments[0];
        } else if (segments.length === 2) {
            if (libNameSet.has(segments[0])) {
                selector.kind = 'lib-component';
                selector.lib = segments[0];
                selector.component = segments[1];
            } else {
                selector.kind = 'component-example';
                selector.component = segments[0];
                selector.example = segments[1];
            }
        } else if (segments.length === 3) {
            selector.kind = 'lib-component-example';
            selector.lib = segments[0];
            selector.component = segments[1];
            selector.example = segments[2];
        }
        return selector;
    });
}

/**
 * Selector forms:
 * - `component` matches the component in any library
 * - `lib/component` matches the component in the specified library
 * - `lib/component/example` matches one example of the specified component
 * - `component/example` matches one example in any library
 */
export function matchOnlySelector(selector: OnlySelector, libName: string, componentName: string): 'none' | 'component' | 'example' {
    switch (selector.kind) {
        case 'component':
            return selector.component === componentName ? 'component' : 'none';
        case 'lib-component':
            return selector.lib === libName && selector.component === componentName ? 'component' : 'none';
        case 'component-example':
            return selector.component === componentName ? 'example' : 'none';
        case 'lib-component-example':
            return selector.lib === libName && selector.component === componentName ? 'example' : 'none';
        default:
            return 'none';
    }
}

export function getOnlySelectorExample(selector: OnlySelector): string | undefined {
    return selector.kind === 'component-example' || selector.kind === 'lib-component-example' ? selector.example : undefined;
}
