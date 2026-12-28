import { HeadingLink } from './toc';

export type DocItemToc = 'menu' | 'content' | 'hidden' | false;

export interface DocItem {
    id: string;
    title: string;
    subtitle?: string;
    summary?: string;
    /** Page-level description used for meta description and Open Graph tags **/
    description?: string;
    path: string;
    channelPath?: string;
    contentPath?: string;
    originPath?: string;
    content?: string;
    order?: number;
    hidden?: boolean;
    // 多语言
    locales?: {
        [key: string]: {
            title: string;
            summary?: string;
            content?: string;
        };
    };
    toc?: DocItemToc;
    headings?: HeadingLink[];
    /** Optional plain text or HTML text used by the local search index instead of originPath content */
    searchText?: string;
    /** HTTP method rendered as a tag before the menu title (OpenAPI operation items) */
    method?: string;
    /** OpenAPI spec version rendered before the overview page title */
    version?: string;
    ancestors?: CategoryItem[];
}

export interface ComponentDocItem extends DocItem {
    examples?: string[];
    importSpecifier?: string;
    overview?: boolean;
    api?: boolean;
    category?: string;
    label?: { text: string; color: string };
}

export interface CategoryItem {
    id?: string;
    title: string;
    subtitle?: string;
    path?: string;
    items?: Array<DocItem | ComponentDocItem | CategoryItem>;
    locales?: {
        [key: string]: {
            title: string;
            subtitle?: string;
        };
    };
    toc?: DocItemToc;
    ancestors?: CategoryItem[];
}

export interface ChannelItem {
    id: string;
    title: string;
    path?: string;
    fullPath?: string;
    isExternal?: boolean;
    lib?: string;
    locales?: {
        [key: string]: {
            title: string;
        };
    };
    items?: Array<CategoryItem | DocItem | ChannelItem>;
}

export type NavigationItem = ChannelItem & CategoryItem & DocItem & ComponentDocItem;
