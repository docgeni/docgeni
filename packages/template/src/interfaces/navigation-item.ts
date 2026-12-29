import { DocgeniTocLevels, HeadingLink } from './toc';

export type DocItemToc = 'menu' | 'content' | 'hidden' | false;

export interface DocContributor {
    name: string;
    /** GitHub avatar URL, present when the repository is on GitHub and a login can be resolved */
    avatarUrl?: string;
}

export interface DocPageLinkOverride {
    /** Overridden link text **/
    text: string;
    /** Site path or http(s) external URL **/
    link: string;
}

export type DocPageLinkConfig = false | DocPageLinkOverride;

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
    /** Last commit timestamp (milliseconds) of the source file, resolved from local Git history at build time */
    lastUpdatedTime?: number;
    /** Contributors of the source file, resolved from local Git history at build time */
    contributors?: DocContributor[];
    /** Edit link of the source file, generated from repoUrl and originPath */
    editLink?: string;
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
    /** Resolved toc heading level range for this page **/
    tocLevels?: DocgeniTocLevels;
    /** Front matter override for the previous page link; false hides it **/
    prev?: DocPageLinkConfig;
    /** Front matter override for the next page link; false hides it **/
    next?: DocPageLinkConfig;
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
    items?: Array<DocItem | ComponentDocItem>;
    locales?: {
        [key: string]: {
            title: string;
            subtitle?: string;
        };
    };
    toc?: DocItemToc;
    ancestors?: CategoryItem[];
    order?: number;
}

export interface ChannelItem {
    id: string;
    title: string;
    path: string;
    fullPath?: string;
    isExternal?: boolean;
    lib?: string;
    locales?: {
        [key: string]: {
            title: string;
        };
    };
    items?: Array<CategoryItem | DocItem>;
}

export type NavigationItem = ChannelItem & CategoryItem & DocItem & ComponentDocItem;
