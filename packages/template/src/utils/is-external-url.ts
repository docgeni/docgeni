/** Detect http(s) and protocol-relative external URLs */
export function isExternalUrl(path?: string): boolean {
    return typeof path === 'string' && /^(?:https?:\/\/|\/\/)/i.test(path.trim());
}
