export type SearchIndexEntryKind = 'page' | 'heading' | 'overview' | 'api';

export interface SearchIndexEntry {
    /** Stable id of the entry, used by the template result list */
    id: string;
    /** Result title, e.g. page title, heading text or API declaration name */
    title: string;
    /** Route path with optional heading/declaration anchor */
    path: string;
    /** Where the entry comes from */
    kind: SearchIndexEntryKind;
    /** Plain text searchable content */
    content?: string;
    /** Parent page info, used to render "Page > Heading" and API results */
    pageId?: string;
    pageTitle?: string;
    pagePath?: string;
}

export interface SearchIndex {
    version: number;
    locale: string;
    entries: SearchIndexEntry[];
}
