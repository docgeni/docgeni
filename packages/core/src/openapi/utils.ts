export class OpenApiError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'OpenApiError';
    }
}

export function isPlainObject(value: unknown): value is Record<string, any> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
