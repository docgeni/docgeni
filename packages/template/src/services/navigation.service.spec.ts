import { NavigationService } from './navigation.service';
import { createServiceFactory, createHttpFactory, SpectatorService, HttpMethod } from '@ngneat/spectator';
import { GlobalContext } from './global-context';
import { NavigationItem } from '../interfaces';

const mockGlobalContext = {
    navs: [
        {
            id: 'guides',
            path: 'guides',
            title: 'Guide',
            items: [
                {
                    id: 'guides/intro',
                    path: 'guides/intro',
                    channelPath: 'guides',
                    title: '介绍',
                    items: [
                        {
                            id: 'index',
                            path: 'intro',
                            channelPath: 'guides',
                            title: '介绍',
                            order: 10,
                            contentPath: 'docs/guides/intro/index.html',
                        },
                        {
                            id: 'getting-started',
                            path: 'intro/getting-started',
                            channelPath: 'guides',
                            title: '快速开始',
                            order: 30,
                            contentPath: 'docs/guides/intro/getting-started.html',
                        },
                    ],
                },
            ],
        },
        {
            id: 'configuration',
            path: 'configuration',
            title: 'Configuration',
            items: [
                {
                    id: 'global',
                    path: 'global',
                    channel_path: 'configuration',
                    title: '全局配置',
                    order: 30,
                    contentPath: 'docs/configuration/global.html',
                },
            ],
        },
        {
            id: 'components',
            path: 'components',
            title: 'Components',
            lib: 'alib',
            items: [
                {
                    id: 'general',
                    title: '通用',
                    items: [
                        {
                            id: 'button',
                            title: 'Button',
                            subtitle: '按钮',
                            path: 'components/button',
                            importSpecifier: 'alib/button',
                            examples: ['alib-button-basic-example', 'alib-button-advance-title-example', 'alib-button-advance-example'],
                            overview: true,
                            api: true,
                            order: 1,
                            category: 'general',
                        },
                        {
                            id: 'foo',
                            title: 'Foo',
                            subtitle: '测试',
                            path: 'components/foo',
                            importSpecifier: 'alib/foo',
                            examples: ['alib-foo-advance-example', 'alib-foo-basic-example'],
                            overview: true,
                            api: false,
                            order: 2,
                            category: 'general',
                        },
                    ],
                },
            ],
        },
        {
            id: 'b-components',
            path: 'b-components',
            title: 'B Components',
            lib: 'blib',
            items: [],
        },
    ] as NavigationItem[],
    docItems: [
        {
            id: 'index',
            path: 'intro',
            channelPath: 'guides',
            title: '介绍',
            order: 10,
            contentPath: 'docs/guides/intro/index.html',
        },
        {
            id: 'getting-started',
            path: 'intro/getting-started',
            channelPath: 'guides',
            title: '快速开始',
            order: 30,
            contentPath: 'docs/guides/intro/getting-started.html',
        },
        {
            id: 'global',
            path: 'global',
            channelPath: 'configuration',
            title: '全局配置',
            order: 30,
            contentPath: 'docs/configuration/global.html',
        },
        {
            id: 'button',
            title: 'Button',
            subtitle: '按钮',
            path: 'components/button',
            importSpecifier: 'alib/button',
            channelPath: 'components',
            examples: ['alib-button-basic-example', 'alib-button-advance-title-example', 'alib-button-advance-example'],
            overview: true,
            api: true,
            order: 1,
            category: 'general',
        },
        {
            id: 'foo',
            title: 'Foo',
            subtitle: '测试',
            path: 'components/foo',
            importSpecifier: 'alib/foo',
            channelPath: 'components',
            examples: ['alib-foo-advance-example', 'alib-foo-basic-example'],
            overview: true,
            api: false,
            order: 2,
            category: 'general',
        },
    ],
    config: {
        defaultLocale: 'zh-cn',
    },
};
describe('NavigationService', () => {
    let spectator: SpectatorService<NavigationService>;
    const createService = createServiceFactory({
        service: NavigationService,
        providers: [
            {
                provide: GlobalContext,
                useValue: mockGlobalContext,
            },
        ],
        mocks: [],
    });

    beforeEach(() => {
        spectator = createService();
    });

    it('should create success', () => {
        expect(spectator.service).toBeTruthy();
        expect(spectator.service instanceof NavigationService).toBeTruthy();
    });

    describe('channel', () => {
        it('should get channel success', () => {
            const channel = spectator.service.getChannel('guides');
            expect(channel).toBeTruthy();
            expect(channel.path).toEqual('guides');

            const componentChannel = spectator.service.getChannel('components');
            expect(componentChannel).toBeTruthy();
            expect(componentChannel.path).toEqual('components');
            expect(componentChannel.lib).toEqual('alib');
        });

        it('should get channel fail', () => {
            const channel = spectator.service.getChannel('guide-01');
            expect(channel).toBeFalsy();
        });

        it('should select channel when path starts with channel path', () => {
            spectator.service.selectChannelByPath('guides/intro/getting-started');
            expect(spectator.service.channel()?.path).toEqual('guides');

            spectator.service.selectChannelByPath('components/button/overview');
            expect(spectator.service.channel()?.path).toEqual('components');

            spectator.service.selectChannelByPath('/');
            expect(spectator.service.channel()).toBeNull();
        });

        it('should select the owning channel for rewritten routes', () => {
            const originalDocItems = mockGlobalContext.docItems;
            mockGlobalContext.docItems = [
                ...originalDocItems,
                { id: 'rewritten', path: 'start/new', channelPath: 'guides', title: 'Rewritten', order: 1, contentPath: 'old.html' },
                { id: 'moved', path: 'configuration/moved', channelPath: 'guides', title: 'Moved', order: 1, contentPath: 'moved.html' },
            ];
            expect(spectator.service.selectChannelByPath('start/new')?.path).toEqual('guides');
            expect(spectator.service.getDocItemByPath('start/new')?.id).toEqual('rewritten');
            expect(spectator.service.selectChannelByPath('configuration/moved')?.path).toEqual('guides');

            (mockGlobalContext as { channelNav?: boolean }).channelNav = true;
            spectator.service.clearChannel();
            spectator.service.selectDocItem('start/new');
            expect(spectator.service.docItem()?.id).toEqual('rewritten');
            expect(spectator.service.channel()?.path).toEqual('guides');
            delete (mockGlobalContext as { channelNav?: boolean }).channelNav;
            mockGlobalContext.docItems = originalDocItems;
        });

        it('should get nested channel from nav group', () => {
            const originalNavs = mockGlobalContext.navs;
            mockGlobalContext.navs = [
                {
                    id: 'nav-group-0',
                    title: 'Docs',
                    channelPath: '',
                    path: '',
                    items: [
                        {
                            id: 'guides',
                            path: 'guides',
                            title: 'Guide',
                            items: [],
                            channelPath: '',
                        },
                    ],
                },
            ];
            const nestedSpectator = createService();
            const channel = nestedSpectator.service.getChannel('guides');
            expect(channel).toBeTruthy();
            expect(channel.path).toEqual('guides');
            expect(nestedSpectator.service.channels()).toEqual([
                expect.objectContaining({
                    path: 'guides',
                    title: 'Guide',
                }),
            ]);
            mockGlobalContext.navs = originalNavs;
        });
    });

    it('should get doc item by path [intro/getting-started] success', () => {
        spectator.service.selectChannelByPath('guides');
        const docItem = spectator.service.getDocItemByPath('intro/getting-started');
        expect(docItem).toEqual({
            id: 'getting-started',
            path: 'intro/getting-started',
            channelPath: 'guides',
            title: '快速开始',
            order: 30,
            contentPath: 'docs/guides/intro/getting-started.html',
        });
    });

    it('should get doc item in channel', () => {
        const originalDocItems = mockGlobalContext.docItems;

        mockGlobalContext.docItems = [
            {
                id: 'getting-started',
                path: 'intro/getting-started',
                channelPath: 'configuration',
                title: '快速开始',
                order: 30,
                contentPath: 'docs/guides/intro/getting-started.html',
            },
            ...originalDocItems,
        ];
        spectator.service.selectChannelByPath('guides');
        const docItem = spectator.service.getDocItemByPath('intro/getting-started');
        expect(docItem).toEqual({
            id: 'getting-started',
            path: 'intro/getting-started',
            channelPath: 'guides',
            title: '快速开始',
            order: 30,
            contentPath: 'docs/guides/intro/getting-started.html',
        });

        mockGlobalContext.docItems = originalDocItems;
    });

    it('should get doc item in lib channel', () => {
        const originalDocItems = mockGlobalContext.docItems;

        mockGlobalContext.docItems = [
            {
                id: 'getting-started',
                path: 'button',
                channelPath: 'configuration',
                title: '快速开始',
                order: 30,
                contentPath: 'docs/guides/intro/getting-started.html',
            },
            ...originalDocItems,
        ];
        spectator.service.selectChannelByPath('components');
        const docItem = spectator.service.getDocItemByPath('components/button');
        expect(docItem).toEqual({
            id: 'button',
            title: 'Button',
            subtitle: '按钮',
            path: 'components/button',
            importSpecifier: 'alib/button',
            channelPath: 'components',
            examples: ['alib-button-basic-example', 'alib-button-advance-title-example', 'alib-button-advance-example'],
            overview: true,
            api: true,
            order: 1,
            category: 'general',
        });

        mockGlobalContext.docItems = originalDocItems;
    });

    it('should get doc item when same name in diff lib', () => {
        mockGlobalContext.docItems = [
            {
                id: 'button',
                title: 'Button',
                subtitle: '按钮',
                path: 'b-components/button',
                importSpecifier: 'b-lib/button',
                channelPath: 'b-components',
                examples: [],
                overview: true,
                api: true,
                order: 1,
                category: 'general',
            },
            ...mockGlobalContext.docItems,
        ];
        spectator.service.selectChannelByPath('components');
        const docItem = spectator.service.getDocItemByPath('components/button');

        expect(docItem).toEqual(
            expect.objectContaining({
                id: 'button',
                title: 'Button',
                subtitle: '按钮',
                path: 'components/button',
                importSpecifier: 'alib/button',
                channelPath: 'components',
            }),
        );

        spectator.service.selectChannelByPath('b-components');
        const bDocItem = spectator.service.getDocItemByPath('b-components/button');

        expect(bDocItem).toEqual(
            expect.objectContaining({
                id: 'button',
                title: 'Button',
                subtitle: '按钮',
                path: 'b-components/button',
                importSpecifier: 'b-lib/button',
                channelPath: 'b-components',
            }),
        );
    });

    describe('standalone page', () => {
        const originalDocItems = mockGlobalContext.docItems;
        const originalConfig = mockGlobalContext.config;

        afterEach(() => {
            mockGlobalContext.docItems = originalDocItems;
            mockGlobalContext.config = originalConfig;
            delete (mockGlobalContext as { homeMeta?: unknown }).homeMeta;
            delete (mockGlobalContext as { channelNav?: boolean }).channelNav;
        });

        it('should treat homepage as standalone', () => {
            (mockGlobalContext as { homeMeta?: { hero: { title: string } } }).homeMeta = { hero: { title: 'Home' } };
            (mockGlobalContext as { channelNav?: boolean }).channelNav = true;
            mockGlobalContext.config = {
                ...originalConfig,
                locales: [
                    { key: 'zh-cn', name: 'ZH' },
                    { key: 'en-us', name: 'EN' },
                ],
            } as typeof originalConfig;

            expect(spectator.service.isStandalonePage('/')).toBe(true);
            expect(spectator.service.isStandalonePage('/en-us')).toBe(true);
            spectator.service.syncStandalonePage('/');
            expect(spectator.service.standalonePage()).toBe(true);
        });

        it('should treat channel docs as pages with a sidebar', () => {
            (mockGlobalContext as { homeMeta?: { hero: { title: string } } }).homeMeta = { hero: { title: 'Home' } };
            (mockGlobalContext as { channelNav?: boolean }).channelNav = true;

            expect(spectator.service.isStandalonePage('/guides/intro')).toBe(false);
        });

        it('should treat docs outside any channel as standalone', () => {
            (mockGlobalContext as { channelNav?: boolean }).channelNav = true;
            mockGlobalContext.docItems = [
                ...originalDocItems,
                {
                    id: 'about',
                    path: 'about',
                    channelPath: '',
                    title: 'About',
                },
            ] as typeof originalDocItems;

            expect(spectator.service.isStandalonePage('/about')).toBe(true);
        });

        it('should keep root docs in the sidebar when channel nav is off', () => {
            (mockGlobalContext as { channelNav?: boolean }).channelNav = false;
            mockGlobalContext.docItems = [
                {
                    id: 'about',
                    path: 'about',
                    channelPath: '',
                    title: 'About',
                },
            ] as typeof originalDocItems;

            expect(spectator.service.isStandalonePage('/about')).toBe(false);
        });
    });

    describe('sidebarMenus and componentDocItem', () => {
        afterEach(() => {
            delete (mockGlobalContext as { channelNav?: boolean }).channelNav;
        });

        it('should compute sidebarMenus from active channel when channelNav is enabled', () => {
            (mockGlobalContext as { channelNav?: boolean }).channelNav = true;
            expect(spectator.service.sidebarMenus()).toEqual([]);

            spectator.service.selectChannelByPath('guides/intro');
            expect(spectator.service.sidebarMenus()).toHaveLength(1);
            expect(spectator.service.sidebarMenus()[0].id).toBe('guides/intro');
        });

        it('should compute sidebarMenus from full navs when channelNav is disabled', () => {
            (mockGlobalContext as { channelNav?: boolean }).channelNav = false;
            expect(spectator.service.sidebarMenus()).toEqual(mockGlobalContext.navs);
        });

        it('should derive componentDocItem only when active docItem is a component doc', () => {
            spectator.service.selectChannelByPath('guides');
            spectator.service.selectDocItem('intro');
            expect(spectator.service.componentDocItem()).toBeNull();

            spectator.service.selectChannelByPath('components');
            spectator.service.selectDocItem('components/button');
            expect(spectator.service.componentDocItem()?.id).toBe('button');
            expect(spectator.service.componentDocItem()?.importSpecifier).toBe('alib/button');
        });
    });

    it('should apply prev / next front matter overrides only to the current page', () => {
        const originalDocItems = mockGlobalContext.docItems;
        mockGlobalContext.docItems = [
            { id: 'first', path: 'guides/first', channelPath: 'guides', title: 'First' },
            {
                id: 'second',
                path: 'guides/second',
                channelPath: 'guides',
                title: 'Second',
                prev: false,
                next: { text: 'GitHub Repo', link: 'https://github.com/docgeni/docgeni' },
            },
            {
                id: 'third',
                path: 'guides/third',
                channelPath: 'guides',
                title: 'Third',
                prev: { text: 'Custom First', link: '/guides/first' },
            },
        ] as unknown as typeof mockGlobalContext.docItems;
        spectator.service.selectChannelByPath('guides');

        spectator.service.getDocItemByPath('guides/first');
        expect(spectator.service.docPages()?.pre).toBeUndefined();
        expect(spectator.service.docPages()?.next).toEqual(
            expect.objectContaining({ id: 'second', title: 'Second', path: 'guides/second' }),
        );

        spectator.service.getDocItemByPath('guides/second');
        expect(spectator.service.docPages()?.pre).toBeUndefined();
        expect(spectator.service.docPages()?.next).toEqual(
            expect.objectContaining({
                title: 'GitHub Repo',
                path: 'https://github.com/docgeni/docgeni',
                isExternal: true,
            }),
        );

        spectator.service.getDocItemByPath('guides/first');
        expect(spectator.service.docPages()?.next).toEqual(
            expect.objectContaining({ id: 'second', title: 'Second', path: 'guides/second' }),
        );

        spectator.service.getDocItemByPath('guides/third');
        expect(spectator.service.docPages()?.pre).toEqual(
            expect.objectContaining({ title: 'Custom First', path: 'guides/first', isExternal: false }),
        );
        expect(spectator.service.docPages()?.next).toBeUndefined();

        mockGlobalContext.docItems = originalDocItems;
    });

    it('should not flatten link-group wrappers into channels', () => {
        const originalNavs = mockGlobalContext.navs;
        mockGlobalContext.navs = [
            {
                id: 'docs-group',
                path: '',
                title: 'Docs',
                items: [
                    {
                        id: 'guides',
                        path: 'guides',
                        title: 'Guide',
                        items: [],
                        channelPath: '',
                    },
                    {
                        id: 'community',
                        path: '',
                        title: 'Community',
                        items: [{ id: 'github', path: 'https://github.com/docgeni/docgeni', title: 'GitHub', isExternal: true }],
                    },
                ],
            },
        ] as unknown as NavigationItem[];
        const nestedSpectator = createService();
        expect(nestedSpectator.service.channels()).toEqual([expect.objectContaining({ path: 'guides', title: 'Guide' })]);
        mockGlobalContext.navs = originalNavs;
    });

    it('should ignore external and non-doc navigation leaves when computing docPages', () => {
        const originalDocItems = mockGlobalContext.docItems;
        mockGlobalContext.docItems = [
            { id: 'first', path: 'guides/first', channelPath: 'guides', title: 'First', contentPath: 'docs/guides/first.html' },
            {
                id: 'external',
                path: 'https://github.com/docgeni/docgeni',
                title: 'GitHub',
                isExternal: true,
            },
            { id: 'nav-link', path: 'community', title: 'Community' },
            { id: 'second', path: 'guides/second', channelPath: 'guides', title: 'Second', contentPath: 'docs/guides/second.html' },
        ] as unknown as typeof mockGlobalContext.docItems;
        spectator.service.selectChannelByPath('guides');

        spectator.service.getDocItemByPath('guides/first');
        expect(spectator.service.docPages()?.next).toEqual(
            expect.objectContaining({ id: 'second', title: 'Second', path: 'guides/second' }),
        );

        expect(spectator.service.getDocItemByPath('https://github.com/docgeni/docgeni')).toBeUndefined();

        spectator.service.getDocItemByPath('guides/second');
        expect(spectator.service.docPages()?.pre).toEqual(expect.objectContaining({ id: 'first', title: 'First', path: 'guides/first' }));

        mockGlobalContext.docItems = originalDocItems;
    });
});
