import { NavigationItem } from '../interfaces/navigation-item';
import { isExternalUrl } from './is-external-url';

/**
 * Whether a navigation leaf represents a rendered documentation page.
 * Group containers, external links, navigation-only link leaves and hidden items are excluded.
 */
export function isDocNavigationItem(item: NavigationItem | null | undefined): item is NavigationItem {
    if (!item || item.hidden || item.isExternal || isExternalUrl(item.path)) {
        return false;
    }
    if (item.items) {
        return false;
    }
    return typeof item.channelPath === 'string' || !!item.contentPath || !!item.importSpecifier;
}
