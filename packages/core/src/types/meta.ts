import { DocContributor, DocItemToc, DocgeniTocLevels, HeadingLink, HomeDocMeta } from '../interfaces';

export interface ComponentDocMeta {
    title?: string;
    name?: string;
    path?: string;
    category?: string;
    subtitle?: string;
    description?: string;
    order?: number;
    hidden?: boolean;
    label?: string;
    lastUpdatedTime?: number;
    contributors?: DocContributor[];
    toc?: DocItemToc;
    tocLevels?: DocgeniTocLevels;
}

export interface CategoryDocMeta {
    title: string;
    order?: number;
    path?: string;
    hidden?: boolean;
}

export interface GeneralDocMeta {
    title: string;
    description?: string;
    path?: string;
    order?: number;
    hidden?: boolean;
    tocLevels?: DocgeniTocLevels;
}

export type DocMeta = ComponentDocMeta & GeneralDocMeta & HomeDocMeta;
