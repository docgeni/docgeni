import { computed, Injectable, signal, inject } from '@angular/core';
import { NavigationItem, DocItem, ChannelItem, CategoryItem, ComponentDocItem } from '../interfaces/public-api';
import { GlobalContext } from './global-context';
import { isExternalUrl } from '../utils/is-external-url';
import { isDocNavigationItem } from '../utils/doc-navigation';

@Injectable({
    providedIn: 'root',
})
export class NavigationService {
    private global = inject(GlobalContext);

    readonly channel = signal<ChannelItem | null>(null);

    /** 没有侧栏子菜单的独立页面，例如首页。后续关于、下载等配置页也走这里。 */
    readonly standalonePage = signal(false);

    readonly docItem = signal<NavigationItem | null>(null);

    readonly docPages = signal<{ pre?: NavigationItem; next?: NavigationItem } | null>(null);

    /** Responsive layout, sidebar default is hide */
    readonly showSidebar = signal(false);

    readonly navs = computed(() => this.global.navs ?? []);

    readonly docItems = computed(() => this.global.docItems ?? []);

    readonly channels = computed(() => this.buildChannels(this.navs()));

    readonly sidebarMenus = computed<NavigationItem[]>(() => {
        if (!this.global.channelNav) {
            return this.navs();
        }
        const items = this.channel()?.items;
        return items?.length ? (items as NavigationItem[]) : [];
    });

    readonly componentDocItem = computed<ComponentDocItem | null>(() => {
        const item = this.docItem();
        return item?.importSpecifier ? item : null;
    });

    getChannel(path: string): ChannelItem {
        return this.channels().find((nav) => nav.path === path) as ChannelItem;
    }

    getDocItemByPath(path: string) {
        const docItems = this.docItems().filter((docItem) => isDocNavigationItem(docItem));
        const channel = this.channel();
        let index: number;
        if (channel) {
            index = docItems.findIndex((docItem) => {
                return docItem.path === path && docItem.channelPath === channel.path;
            });
        } else {
            index = docItems.findIndex((docItem) => {
                return docItem.path === path && (this.global.channelNav ? !docItem.channelPath : true);
            });
        }
        if (index > -1) {
            const currentDocItem = docItems[index];
            const preDocItem = index ? docItems[index - 1] : undefined;
            const nextDocItem = docItems.length - 1 === index ? undefined : docItems[index + 1];
            this.docPages.set({
                pre: this.resolveDocPageItem(preDocItem, currentDocItem.prev),
                next: this.resolveDocPageItem(nextDocItem, currentDocItem.next),
            });
        }
        return docItems[index];
    }

    /** Apply the current page Front Matter `prev` / `next` override without affecting neighbor pages */
    private resolveDocPageItem(autoItem: NavigationItem | undefined, override: DocItem['prev']): NavigationItem | undefined {
        if (override === false) {
            return undefined;
        }
        if (override && typeof override === 'object') {
            const link = override.link.trim();
            const external = isExternalUrl(link);
            return {
                id: `custom-page-link:${link}`,
                title: override.text,
                path: external ? link : link.replace(/^\/+/, ''),
                isExternal: external,
            } as NavigationItem;
        }
        return autoItem;
    }

    syncStandalonePage(path: string) {
        this.standalonePage.set(this.isStandalonePage(path));
    }

    isStandalonePage(path: string): boolean {
        const routePath = this.normalizeRoutePath(path);
        if (routePath === '' && this.global.homeMeta) {
            return true;
        }
        if (!routePath || !this.global.channelNav) {
            return false;
        }
        // channel 导航下，不属于任何频道的文档页没有侧栏子菜单
        return this.docItems().some((docItem) => docItem.path === routePath && !docItem.channelPath);
    }

    selectChannelByPath(path: string) {
        const routePath = this.normalizeRoutePath(path);
        const channels = this.channels().filter((item) => !item.isExternal && item.path);
        let channel = channels
            .slice()
            .sort((a, b) => b.path!.length - a.path!.length)
            .find((item) => routePath === item.path || routePath.startsWith(`${item.path}/`));
        // Rewritten routes may live outside their channel's path prefix.
        const matches = routePath ? this.docItems().filter((docItem) => docItem.path === routePath && isDocNavigationItem(docItem)) : [];
        if (matches.length && channel?.path !== routePath && !matches.some((docItem) => docItem.channelPath === channel?.path)) {
            const ownerPath = matches.find((docItem) => docItem.channelPath)?.channelPath;
            const owner = ownerPath ? channels.find((item) => item.path === ownerPath) : undefined;
            if (owner) {
                channel = owner;
            } else if (!ownerPath) {
                channel = undefined;
            }
        }
        this.channel.set(channel ?? null);
        return channel ?? null;
    }

    private normalizeRoutePath(path: string): string {
        const segments = path.split('?')[0].split('#')[0].split('/').filter(Boolean);
        const localeKeys = this.global.config.locales?.map((locale) => locale.key) ?? [];
        if (segments.length && localeKeys.includes(segments[0])) {
            segments.shift();
        }
        return segments.join('/');
    }

    clearChannel() {
        this.channel.set(null);
    }

    selectDocItem(path: string) {
        let docItem = this.getDocItemByPath(path);
        if (!docItem && this.global.channelNav && this.docItems().some((item) => item.path === path && isDocNavigationItem(item))) {
            this.selectChannelByPath(path);
            docItem = this.getDocItemByPath(path);
        }
        this.docItem.set(docItem);
    }

    getChannelFirstDocItem() {
        const channel = this.channel();
        if (channel && channel.items) {
            return this.searchFirstDocItem(channel.items as NavigationItem[]);
        }
        return null;
    }

    searchFirstDocItem(items: NavigationItem[] = this.channels() as NavigationItem[]) {
        let docItem: DocItem;
        for (const nav of items) {
            if (!nav || this.isExternalNavItem(nav)) {
                continue;
            }
            if (this.isDocItem(nav)) {
                docItem = nav;
            } else {
                docItem = this.getNavFirstDocItem(nav as NavigationItem);
            }
            if (docItem) {
                break;
            }
        }
        return docItem!;
    }

    getNavFirstDocItem(nav: NavigationItem) {
        let docItem: DocItem;
        for (const item of nav.items || []) {
            if (!item || this.isExternalNavItem(item)) {
                continue;
            }
            if (this.isCategoryItem(item)) {
                docItem = this.getNavFirstDocItem(item as NavigationItem);
            } else {
                docItem = item as DocItem;
            }
            if (docItem) {
                break;
            }
        }
        return docItem!;
    }

    private isExternalNavItem(item: unknown): boolean {
        if (!item || typeof item !== 'object') {
            return false;
        }
        const nav = item as { isExternal?: boolean; path?: string };
        return !!nav.isExternal || isExternalUrl(nav.path);
    }

    toggleSidebar() {
        this.showSidebar.update((open) => !open);
    }

    resetShowSidebar() {
        this.showSidebar.set(false);
    }

    private buildChannels(navs: NavigationItem[]): ChannelItem[] {
        const channels: ChannelItem[] = [];
        for (const nav of navs) {
            const channel = nav as ChannelItem;
            if (!channel.path && channel.items?.length) {
                // Skip link-group wrappers (no path) used by grouped external dropdowns;
                // keep flattening single-level dropdown children that represent channels.
                channel.items.forEach((child) => {
                    const childChannel = child as ChannelItem;
                    if (childChannel.path) {
                        channels.push(childChannel);
                    }
                });
            } else {
                channels.push(channel);
            }
        }
        return channels;
    }

    private isCategoryItem(category: CategoryItem | DocItem): category is CategoryItem {
        return (category as any).items;
    }

    private isDocItem(item: any): item is DocItem {
        return !item.items;
    }
}
