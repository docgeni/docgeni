import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { GlobalContext } from './global-context';
import { DocgeniSearchProvider, SearchIndex, SearchIndexEntry } from '../interfaces';

/** IME "Process" key reported by some browsers while composing CJK text. */
const IME_PROCESS_KEY_CODE = 229;

/** Keep the local search dropdown usable even when a common term matches many entries. */
const MAX_SEARCH_RESULTS = 30;

/** Default Algolia application id kept for backward compatibility with legacy configs. */
const DEFAULT_ALGOLIA_APP_ID = 'BH4D9OD16A';

function isImeEnterKey(event: KeyboardEvent, composing: boolean, suppressEnter: boolean): boolean {
    return event.key === 'Enter' && (composing || suppressEnter || event.isComposing || event.keyCode === IME_PROCESS_KEY_CODE);
}

export interface SearchPageInfo {
    title: string;
    id: string;
    path: string;
    parent?: SearchPageInfo;
    /** Matched text excerpt for local full-text results */
    excerpt?: string;
    /** Source of a local search result */
    kind?: SearchIndexEntry['kind'];
}

@Injectable({ providedIn: 'root' })
export class SearchService {
    global = inject(GlobalContext);
    private document = inject(DOCUMENT);
    private platformId = inject(PLATFORM_ID);

    private allPages: SearchPageInfo[] = [];

    private searchIndex: SearchIndex | null = null;

    private indexRequested = false;

    private searchGeneration = 0;

    private lastKeywords = '';

    private docsearchInstances: Array<{ destroy?: () => void }> = [];

    private docsearchInitialization = 0;

    readonly result = signal<SearchPageInfo[]>([]);

    private get searchConfig() {
        const resolved = typeof this.global.resolveThemeConfig === 'function' ? this.global.resolveThemeConfig().search : undefined;
        return resolved ?? this.global.config.themeConfig?.search;
    }

    public get searchDisabled() {
        return !!this.searchConfig?.disable;
    }

    private get hasAlgoliaConfig() {
        const algolia = this.global.config.algolia;
        return !!(algolia && algolia.apiKey && algolia.indexName);
    }

    public get provider(): DocgeniSearchProvider {
        const provider = this.searchConfig?.provider;
        if (provider === 'local' || provider === 'algolia') {
            return provider;
        }
        return this.hasAlgoliaConfig ? 'algolia' : 'local';
    }

    public get hasAlgolia() {
        return !this.searchDisabled && this.provider === 'algolia' && this.hasAlgoliaConfig;
    }

    public initSearch(searchSelector: string) {
        if (this.searchDisabled) {
            return;
        }
        if (this.hasAlgolia) {
            void this.initAlgolia(searchSelector);
        } else {
            this.initInnerSearch(searchSelector);
        }
    }

    /** Drop cached search data, for example after switching locales */
    public reset() {
        this.searchGeneration++;
        this.allPages = [];
        this.searchIndex = null;
        this.indexRequested = false;
        this.lastKeywords = '';
        this.result.set([]);
        this.docsearchInitialization++;
        this.destroyAlgoliaInstances();
    }

    public search(keywords: string) {
        this.lastKeywords = keywords || '';
        const searchText = keywords?.trim();
        if (this.searchDisabled || !searchText) {
            this.result.set([]);
            return;
        }
        if (this.searchIndex) {
            this.result.set(this.searchIndexEntries(searchText));
            return;
        }
        if (!this.allPages.length) {
            this.generatePages();
        }
        this.result.set(this.searchPages(searchText));
        this.loadSearchIndex();
    }

    private async initAlgolia(searchSelector: string) {
        if (!isPlatformBrowser(this.platformId)) {
            return;
        }
        const algoliaConfig = this.global.config.algolia!;
        const initialization = ++this.docsearchInitialization;

        (window as any).global = window;

        (window as any).process = {
            env: { DEBUG: undefined },
        };

        // Current DocSearch (@docsearch/js) is keyword-only when imported from the /docsearch subpath.
        const { default: docsearch } = await import('@docsearch/js/docsearch');
        if (initialization !== this.docsearchInitialization) {
            return;
        }

        const containers = Array.from(this.document.querySelectorAll(searchSelector));
        if (!containers.length) {
            return;
        }

        this.destroyAlgoliaInstances();
        const options: any = {
            appId: algoliaConfig.appId || DEFAULT_ALGOLIA_APP_ID,
            apiKey: algoliaConfig.apiKey,
            indices: [
                {
                    name: algoliaConfig.indexName,
                    searchParameters: {
                        hitsPerPage: 5,
                        facetFilters: [`lang: ${this.global.locale}`],
                    },
                },
            ],
            transformItems: (hits: any[]) => {
                if (location.href.indexOf(this.global.locale) < 0) {
                    hits.forEach((hit: any) => {
                        if (hit.url) {
                            hit.url = hit.url.replace(`${this.global.locale}/`, '');
                        }
                    });
                }
                return hits;
            },
        };
        this.docsearchInstances = containers.map((container) => (docsearch as any)({ ...options, container }) as { destroy?: () => void });
    }

    private destroyAlgoliaInstances() {
        this.docsearchInstances.forEach((instance) => instance?.destroy?.());
        this.docsearchInstances = [];
    }

    private initInnerSearch(searchSelector: string) {
        this.generatePages();
        const searchInputs = Array.from(this.document.querySelectorAll(searchSelector)) as HTMLInputElement[];
        if (!searchInputs.length) {
            throw new Error('not find search container');
        }
        searchInputs.forEach((input) => this.bindImeEnterProtection(input));
        this.loadSearchIndex();
    }

    private loadSearchIndex() {
        if (this.indexRequested) {
            return;
        }
        const loadSearchIndex = (this.global as Partial<GlobalContext>).loadSearchIndex;
        if (typeof loadSearchIndex !== 'function') {
            return;
        }
        this.indexRequested = true;
        const generation = this.searchGeneration;
        try {
            const request = loadSearchIndex.call(this.global, this.global.locale);
            if (!request || typeof request.subscribe !== 'function') {
                this.indexRequested = false;
                return;
            }
            request.subscribe({
                next: (index: SearchIndex) => {
                    if (generation !== this.searchGeneration) {
                        return;
                    }
                    if (index && Array.isArray(index.entries)) {
                        this.searchIndex = index;
                        const keywords = this.lastKeywords.trim();
                        if (keywords) {
                            this.result.set(this.searchIndexEntries(keywords));
                        }
                    }
                },
                error: () => {
                    if (generation === this.searchGeneration) {
                        this.indexRequested = false;
                    }
                },
            });
        } catch {
            this.indexRequested = false;
        }
    }

    /**
     * Stop third-party/autocomplete Enter handling while IME is confirming text,
     * and re-emit `input` after composition so Algolia/docsearch can open.
     */
    private bindImeEnterProtection(input: HTMLInputElement) {
        let composing = false;
        let suppressEnter = false;

        input.addEventListener(
            'compositionstart',
            () => {
                composing = true;
            },
            true,
        );

        input.addEventListener(
            'compositionend',
            () => {
                composing = false;
                suppressEnter = true;
                // eslint-disable-next-line no-restricted-globals
                setTimeout(() => {
                    suppressEnter = false;
                }, 0);
                input.dispatchEvent(new Event('input', { bubbles: true }));
            },
            true,
        );

        input.addEventListener(
            'keydown',
            (event: KeyboardEvent) => {
                if (isImeEnterKey(event, composing, suppressEnter)) {
                    event.stopImmediatePropagation();
                }
            },
            true,
        );
    }

    private generatePages() {
        this.allPages = [];
        (this.global.docItems || []).forEach((docItem) => {
            const path = docItem.path;
            const parentPage = {
                title: `${docItem.title} ${docItem.subtitle ? docItem.subtitle : ''}`,
                id: docItem.id,
                path,
            };
            this.allPages.push(parentPage);
            (docItem.headings || []).forEach((heading) => {
                this.allPages.push({
                    title: heading.name,
                    id: heading.id,
                    path: `${path}#${heading.id}`,
                    parent: parentPage,
                });
            });
        });
    }

    private searchPages(keywords: string) {
        const searchText = keywords?.trim().toLowerCase();
        if (searchText) {
            return this.allPages.filter((item) => {
                return item.title.toLowerCase().indexOf(searchText) > -1;
            });
        } else {
            return [];
        }
    }

    private searchIndexEntries(keywords: string): SearchPageInfo[] {
        const query = this.normalizeSearchText(keywords);
        const terms = query.split(/\s+/).filter(Boolean);
        if (!query || !terms.length || !this.searchIndex) {
            return [];
        }
        const scored: Array<{ entry: SearchIndexEntry; score: number; order: number }> = [];
        this.searchIndex.entries.forEach((entry, order) => {
            const score = this.scoreEntry(entry, query, terms);
            if (score > 0) {
                scored.push({ entry, score, order });
            }
        });
        scored.sort((a, b) => b.score - a.score || a.order - b.order);
        return scored.slice(0, MAX_SEARCH_RESULTS).map(({ entry }) => this.toSearchPageInfo(entry, keywords));
    }

    private scoreEntry(entry: SearchIndexEntry, query: string, terms: string[]): number {
        const title = this.normalizeSearchText(entry.title);
        const content = this.normalizeSearchText(entry.content);
        const searchable = `${title} ${content}`;
        if (!terms.every((term) => searchable.includes(term))) {
            return 0;
        }

        let score = 0;
        if (title && title.includes(query)) {
            if (title === query) {
                score = 120;
            } else if (title.startsWith(query)) {
                score = 100;
            } else {
                score = 80;
            }
        } else if (content && content.includes(query)) {
            score = 45;
        } else if (terms.every((term) => title.includes(term))) {
            score = 60;
        } else {
            score = 20;
        }

        switch (entry.kind) {
            case 'heading':
                score += 2;
                break;
            case 'api':
                score += 3;
                break;
            default:
                score += 4;
                break;
        }
        return score;
    }

    private toSearchPageInfo(entry: SearchIndexEntry, keywords: string): SearchPageInfo {
        const parent = entry.pageTitle
            ? {
                  title: entry.pageTitle,
                  id: entry.pageId || entry.pagePath || entry.path,
                  path: entry.pagePath || entry.path,
              }
            : undefined;
        const excerpt = entry.content ? this.createExcerpt(entry.content, keywords) : undefined;
        return {
            id: entry.id,
            title: entry.title,
            path: entry.path,
            parent,
            excerpt,
            kind: entry.kind,
        };
    }

    private createExcerpt(content: string, keywords: string): string | undefined {
        const normalizedContent = this.normalizeSearchText(content);
        const query = this.normalizeSearchText(keywords);
        let matchIndex = normalizedContent.indexOf(query);
        let matchLength = query.length;
        if (matchIndex < 0) {
            for (const term of query.split(/\s+/).filter(Boolean)) {
                const termIndex = normalizedContent.indexOf(term);
                if (termIndex > -1) {
                    matchIndex = termIndex;
                    matchLength = term.length;
                    break;
                }
            }
        }
        if (matchIndex < 0) {
            return undefined;
        }
        const radius = 36;
        const start = Math.max(0, matchIndex - radius);
        const end = Math.min(content.length, matchIndex + matchLength + radius);
        return `${start > 0 ? '…' : ''}${content.slice(start, end).trim()}${end < content.length ? '…' : ''}`;
    }

    private normalizeSearchText(value?: string): string {
        return (value || '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
    }

    public trackByFn(index: number, item: SearchPageInfo) {
        return item.id || index;
    }
}
