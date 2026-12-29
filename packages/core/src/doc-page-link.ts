import { DocPageLinkConfig } from './interfaces';

/**
 * Validate Front Matter `prev` / `next` page link configuration.
 * Accepts `false` to hide the link, or `{ text, link }` with non-empty strings.
 */
export function isDocPageLinkConfig(value: unknown): value is DocPageLinkConfig {
    if (value === false) {
        return true;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const config = value as { text?: unknown; link?: unknown };
    return (
        typeof config.text === 'string' && config.text.trim().length > 0 && typeof config.link === 'string' && config.link.trim().length > 0
    );
}
