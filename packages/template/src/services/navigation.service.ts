import { computed, Injectable, signal, inject } from '@angular/core';
import { NavigationItem, DocItem, ChannelItem, CategoryItem, ComponentDocItem } from '../interfaces/public-api';
import { GlobalContext } from './global-context';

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
        const docItems = this.docItems();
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
            const preDocItem = index ? docItems[index - 1] : undefined;
            const nextDocItem = docItems.length - 1 === index ? undefined : docItems[index + 1];
            this.docPages.set({
                pre: preDocItem!,
                next: nextDocItem!,
            });
        }
        return docItems[index];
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
        const channel = this.channels()
            .filter((item) => !item.isExternal && item.path)
            .sort((a, b) => b.path!.length - a.path!.length)
            .find((item) => routePath === item.path || routePath.startsWith(`${item.path}/`));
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
        const docItem = this.getDocItemByPath(path);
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
        for (const item of nav.items!) {
            if (item && this.isCategoryItem(item)) {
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
                channels.push(...(channel.items as ChannelItem[]));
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
