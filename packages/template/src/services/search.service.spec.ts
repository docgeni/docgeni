import { createServiceFactory, SpectatorService } from '@ngneat/spectator';
import { NEVER, of } from 'rxjs';
import { GlobalContext } from './global-context';
import { SearchService } from './search.service';
import { SearchIndex } from '../interfaces';

const docsearchMocks = vi.hoisted(() => {
    const instances: any[] = [];
    const docsearch = vi.fn((options: any) => {
        const instance = { destroy: vi.fn(), options };
        instances.push(instance);
        return instance;
    });
    return { docsearch, instances };
});

vi.mock('@docsearch/js/docsearch', () => ({
    default: docsearchMocks.docsearch,
}));

describe('#SearchService', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let spectator: SpectatorService<SearchService>;
    let input: HTMLInputElement;
    let localSearchIndex: SearchIndex | null = null;
    const inputId = 'searchServiceSpecInput';
    const globalContextMock = {
        locale: 'zh-cn',
        config: {} as Record<string, any>,
        docItems: [
            { id: 'intro', title: '介绍', path: 'guides/intro' },
            { id: 'getting-started', title: 'Getting started', path: 'guides/intro/getting-started' },
        ],
        loadSearchIndex: () => (localSearchIndex ? of(localSearchIndex) : NEVER),
    };
    const createService = createServiceFactory({
        service: SearchService,
        providers: [
            {
                provide: GlobalContext,
                useValue: globalContextMock,
            },
        ],
    });

    beforeEach(() => {
        localSearchIndex = null;
        globalContextMock.config = {};
        docsearchMocks.docsearch.mockClear();
        docsearchMocks.instances.length = 0;
        input = document.createElement('input');
        input.id = inputId;
        document.body.appendChild(input);
        spectator = createService();
        spectator.service.initSearch(`#${inputId}`);
    });

    afterEach(() => {
        input.remove();
    });

    it('should search pages by keyword', () => {
        spectator.service.search('Getting');
        expect(spectator.service.result().length).toBe(1);
        expect(spectator.service.result()[0].id).toBe('getting-started');
    });

    it('should drop cached search data on reset and reload the index', () => {
        spectator.service.search('Getting');
        spectator.service.reset();
        expect(spectator.service.result()).toEqual([]);

        localSearchIndex = { version: 1, locale: 'en-us', entries: [{ id: 'x', title: 'Fresh', path: 'fresh', kind: 'page' }] };
        const loadSpy = vi.spyOn(globalContextMock, 'loadSearchIndex');
        spectator.service.search('Fresh');
        expect(loadSpy).toHaveBeenCalledTimes(1);
        expect(spectator.service.result()[0]?.id).toBe('x');
        loadSpy.mockRestore();
    });

    it('should return empty result when keyword is blank', () => {
        spectator.service.search('Getting');
        spectator.service.search('   ');
        expect(spectator.service.result()).toEqual([]);
    });

    it('should stop IME Enter from reaching bubble listeners', async () => {
        const bubbleSpy = vi.fn().mockName('keydown');
        input.addEventListener('keydown', bubbleSpy);

        input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true }));
        expect(bubbleSpy).not.toHaveBeenCalled();

        input.value = '介绍';
        input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '介绍' }));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        expect(bubbleSpy).not.toHaveBeenCalled();
        await vi.runAllTimersAsync();
    });

    it('should bind IME Enter protection to every matching search input', () => {
        const secondInput = document.createElement('input');
        secondInput.id = inputId;
        document.body.appendChild(secondInput);
        try {
            spectator.service.initSearch(`#${inputId}`);
            const bubbleSpy = vi.fn().mockName('keydown');
            secondInput.addEventListener('keydown', bubbleSpy);

            secondInput.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
            secondInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true }));
            expect(bubbleSpy).not.toHaveBeenCalled();
        } finally {
            secondInput.remove();
        }
    });

    it('should default to local search provider when themeConfig.search is omitted', () => {
        expect(spectator.service.provider).toBe('local');
        expect(spectator.service.searchDisabled).toBe(false);
        expect(spectator.service.hasAlgolia).toBe(false);
    });

    it('should use local search when provider is explicitly local even if Algolia is configured', () => {
        globalContextMock.config = {
            algolia: {
                appId: 'test-app-id',
                apiKey: 'test-api-key',
                indexName: 'test-index',
            },
            themeConfig: {
                search: {
                    provider: 'local',
                },
            },
        };
        expect(spectator.service.provider).toBe('local');
        expect(spectator.service.hasAlgolia).toBe(false);
        expect(docsearchMocks.docsearch).not.toHaveBeenCalled();
    });

    it('should fall back to local search when provider is algolia but credentials are missing', () => {
        globalContextMock.config = {
            algolia: {
                appId: 'test-app-id',
                apiKey: 'test-api-key',
            },
            themeConfig: {
                search: {
                    provider: 'algolia',
                },
            },
        };
        expect(spectator.service.provider).toBe('algolia');
        expect(spectator.service.hasAlgolia).toBe(false);
    });

    it('should disable search and skip initialization when themeConfig.search.disable is true', () => {
        globalContextMock.config = {
            algolia: {
                appId: 'test-app-id',
                apiKey: 'test-api-key',
                indexName: 'test-index',
            },
            themeConfig: {
                search: {
                    disable: true,
                },
            },
        };
        expect(spectator.service.searchDisabled).toBe(true);
        expect(spectator.service.hasAlgolia).toBe(false);

        spectator.service.initSearch(`#${inputId}`);
        spectator.service.search('Getting');
        expect(spectator.service.result()).toEqual([]);
        expect(docsearchMocks.docsearch).not.toHaveBeenCalled();
    });

    describe('with Algolia DocSearch', () => {
        const algoliaConfig = {
            appId: 'test-app-id',
            apiKey: 'test-api-key',
            indexName: 'test-index',
        };
        let containers: HTMLElement[];

        beforeEach(() => {
            vi.useRealTimers();
            containers = [document.createElement('div'), document.createElement('div')];
            containers.forEach((container) => {
                container.id = 'docsearch';
                container.className = 'docsearch-container';
                document.body.appendChild(container);
            });
            globalContextMock.config = { algolia: algoliaConfig };
        });

        afterEach(() => {
            containers.forEach((container) => container.remove());
            globalContextMock.config = {};
        });

        async function initAlgolia() {
            spectator.service.initSearch('#docsearch');
            await vi.waitFor(() => {
                expect(docsearchMocks.docsearch).toHaveBeenCalled();
            });
        }

        it('should initialize DocSearch for every container with the configured options', async () => {
            await initAlgolia();

            expect(spectator.service.hasAlgolia).toBe(true);
            expect(docsearchMocks.docsearch).toHaveBeenCalledTimes(2);
            const options = docsearchMocks.docsearch.mock.calls.map(([callOptions]) => callOptions);
            expect(options.map((option) => option.container)).toEqual(containers);
            options.forEach((option) => {
                expect(option.appId).toBe('test-app-id');
                expect(option.apiKey).toBe('test-api-key');
                expect(option.indices).toEqual([
                    {
                        name: 'test-index',
                        searchParameters: {
                            hitsPerPage: 5,
                            facetFilters: ['lang: zh-cn'],
                        },
                    },
                ]);
            });
        });

        it('should use Algolia when provider is explicitly algolia', async () => {
            globalContextMock.config = {
                algolia: algoliaConfig,
                themeConfig: {
                    search: {
                        provider: 'algolia',
                    },
                },
            };
            await initAlgolia();

            expect(spectator.service.provider).toBe('algolia');
            expect(spectator.service.hasAlgolia).toBe(true);
            expect(docsearchMocks.docsearch).toHaveBeenCalledTimes(2);
        });

        it('should support legacy config without appId using the DocSearch default app id', async () => {
            globalContextMock.config = {
                algolia: {
                    apiKey: 'legacy-key',
                    indexName: 'legacy-index',
                },
            };
            expect(spectator.service.hasAlgolia).toBe(true);

            await initAlgolia();

            expect(docsearchMocks.docsearch).toHaveBeenCalledTimes(2);
            const options = docsearchMocks.docsearch.mock.calls[0][0];
            expect(options.appId).toBe('BH4D9OD16A');
            expect(options.apiKey).toBe('legacy-key');
            expect(options.indices[0].name).toBe('legacy-index');
        });

        it('should not use Algolia when apiKey or indexName is missing', () => {
            globalContextMock.config = {
                algolia: {
                    appId: 'test-app-id',
                    apiKey: 'test-api-key',
                },
            };
            expect(spectator.service.hasAlgolia).toBe(false);
            expect(docsearchMocks.docsearch).not.toHaveBeenCalled();
        });

        it('should destroy previous DocSearch instances before initializing again', async () => {
            await initAlgolia();
            expect(docsearchMocks.instances.length).toBe(2);

            spectator.service.initSearch('#docsearch');
            await vi.waitFor(() => {
                expect(docsearchMocks.docsearch).toHaveBeenCalledTimes(4);
            });

            expect(docsearchMocks.instances[0].destroy).toHaveBeenCalledTimes(1);
            expect(docsearchMocks.instances[1].destroy).toHaveBeenCalledTimes(1);
            expect(docsearchMocks.instances[2].destroy).not.toHaveBeenCalled();
            expect(docsearchMocks.instances[3].destroy).not.toHaveBeenCalled();
        });
    });

    describe('with local full-text index', () => {
        const index: SearchIndex = {
            version: 1,
            locale: 'zh-cn',
            entries: [
                {
                    id: 'search-guide',
                    title: '搜索指南',
                    path: 'guides/search',
                    kind: 'page',
                    content: '本地全文索引覆盖指南正文，支持中文检索。',
                },
                {
                    id: 'button-overview',
                    title: '按钮',
                    path: 'components/button/overview',
                    kind: 'overview',
                    content: '这是一个按钮组件，用于触发操作。',
                },
                {
                    id: 'api-alibButton',
                    title: 'alibButton',
                    path: 'components/button/api#alibButton',
                    kind: 'api',
                    content: 'alibButton directive alibType string 类型 alibSize string 大小',
                    pageId: 'button',
                    pageTitle: '按钮',
                    pagePath: 'components/button/api',
                },
                {
                    id: 'heading-install',
                    title: '安装',
                    path: 'guides/search#安装',
                    kind: 'heading',
                    pageId: 'search-guide',
                    pageTitle: '搜索指南',
                    pagePath: 'guides/search',
                },
                {
                    id: 'title-token',
                    title: 'Token 配置',
                    path: 'guides/token',
                    kind: 'page',
                    content: '配置方式说明。',
                },
                {
                    id: 'body-token',
                    title: '常见问题',
                    path: 'guides/faq',
                    kind: 'page',
                    content: '可以在环境变量中设置 token 后重启。',
                },
            ],
        };

        beforeEach(() => {
            localSearchIndex = index;
            (spectator.service as any).searchIndex = null;
            (spectator.service as any).indexRequested = false;
            spectator.service.initSearch(`#${inputId}`);
        });

        it('should search document body content and return an excerpt', () => {
            const service = spectator.service;
            service.search('全文索引');
            const results = service.result();
            expect(results.length).toBe(1);
            expect(results[0].path).toEqual('guides/search');
            expect(results[0].title).toEqual('搜索指南');
            expect(results[0].excerpt).toContain('本地全文索引');
        });

        it('should search component overview and API fields', () => {
            const service = spectator.service;

            service.search('触发操作');
            expect(service.result().map((item) => item.path)).toEqual(['components/button/overview']);

            service.search('类型');
            const apiResult = service.result()[0];
            expect(apiResult.path).toEqual('components/button/api#alibButton');
            expect(apiResult.title).toEqual('alibButton');
            expect(apiResult.parent?.title).toEqual('按钮');
            expect(apiResult.excerpt).toContain('类型');
        });

        it('should search headings and preserve heading anchors', () => {
            const service = spectator.service;
            service.search('安装');
            const result = service.result()[0];
            expect(result.path).toEqual('guides/search#安装');
            expect(result.title).toEqual('安装');
            expect(result.parent?.title).toEqual('搜索指南');
        });

        it('should match multiple terms and rank title matches before body matches', () => {
            const service = spectator.service;

            service.search('token 配置');
            expect(service.result()[0].path).toEqual('guides/token');

            service.search('token');
            expect(service.result().map((item) => item.path)).toEqual(['guides/token', 'guides/faq']);
        });
    });
});
