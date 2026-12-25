import { createServiceFactory, SpectatorService } from '@ngneat/spectator';
import { NEVER, of } from 'rxjs';
import { GlobalContext } from './global-context';
import { SearchService } from './search.service';
import { SearchIndex } from '../interfaces';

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
    const createService = createServiceFactory({
        service: SearchService,
        providers: [
            {
                provide: GlobalContext,
                useValue: {
                    locale: 'zh-cn',
                    config: {},
                    docItems: [
                        { id: 'intro', title: '介绍', path: 'guides/intro' },
                        { id: 'getting-started', title: 'Getting started', path: 'guides/intro/getting-started' },
                    ],
                    loadSearchIndex: () => (localSearchIndex ? of(localSearchIndex) : NEVER),
                },
            },
        ],
    });

    beforeEach(() => {
        localSearchIndex = null;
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
