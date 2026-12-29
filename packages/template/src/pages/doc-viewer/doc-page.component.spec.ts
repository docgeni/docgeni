import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { createComponentFactory } from '@ngneat/spectator';
import { ComponentDocItem, NavigationItem } from '../../interfaces/public-api';
import { CONFIG_TOKEN, GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { TocService } from '../../services/toc.service';
import { Navbar } from '../../shared/navbar/navbar.component';
import { Sidebar } from '../../shared/sidebar/sidebar.component';
import { DocHeader } from '../../shared/doc-header/doc-header.component';
import { DocMeta } from '../../shared/doc-meta/doc-meta.component';
import { DocPagesLinks } from '../../shared/doc-pages-links/doc-pages-links.component';
import { Footer } from '../../shared/footer/footer.component';
import { THEME_OUTLETS } from '../../theme/theme';
import { ThemeTemplateDef } from '../../theme/theme-template-def';
import { ComponentPage } from '../component-page/component-page.component';
import { Home } from '../home/home.component';
import { Layout } from '../root/root.component';
import { DocPage } from './doc-page.component';

@Component({
    selector: 'test-doc-page-host',
    imports: [DocPage, ThemeTemplateDef],
    template: `
        <dg-doc-page>
            <ng-template dgName="doc-header-before"><div class="slot-top">top banner</div></ng-template>
            <ng-template dgName="doc-content-before"><div class="slot-before">before content</div></ng-template>
            <ng-template dgName="doc-content-after"><div class="slot-after">after content</div></ng-template>
            <ng-template dgName="doc-after"><div class="slot-bottom">comments</div></ng-template>
            <ng-template dgName="toc-before"><div class="slot-toc-before">toc top</div></ng-template>
            <ng-template dgName="toc-after"><div class="slot-toc-after">toc bottom</div></ng-template>
        </dg-doc-page>
    `,
})
class TestDocPageHost {}

@Component({
    selector: 'test-home-host',
    imports: [Home, ThemeTemplateDef],
    template: `
        <dg-home>
            <ng-template dgName="home-hero-before"><div class="slot-hero-before">hero before</div></ng-template>
            <ng-template dgName="home-hero-actions-before"><span class="slot-hero-actions-before">before action</span></ng-template>
            <ng-template dgName="home-hero-actions-after"><span class="slot-hero-actions-after">extra action</span></ng-template>
            <ng-template dgName="home-hero-after"><div class="slot-hero-after">hero after</div></ng-template>
            <ng-template dgName="home-features-before"><div class="slot-features-before">features before</div></ng-template>
            <ng-template dgName="home-features-after"><div class="slot-features-after">features after</div></ng-template>
            <ng-template dgName="home-content-before"><div class="slot-content-before">content before</div></ng-template>
            <ng-template dgName="home-content-after"><div class="slot-content-after">content after</div></ng-template>
        </dg-home>
    `,
})
class TestHomeHost {}

@Component({
    selector: 'test-sidebar-host',
    imports: [Sidebar, ThemeTemplateDef],
    template: `
        <dg-sidebar>
            <ng-template dgName="sidebar-header-before"><span class="slot-sidebar-header-before">hdr before</span></ng-template>
            <ng-template dgName="sidebar-header-after"><span class="slot-sidebar-header-after">hdr after</span></ng-template>
            <ng-template dgName="sidebar-menu-before"><div class="slot-sidebar-before">sidebar top</div></ng-template>
            <ng-template dgName="sidebar-menu-after"><div class="slot-sidebar-after">sidebar bottom</div></ng-template>
            <ng-template dgName="sidebar-actions-before"><div class="slot-sidebar-actions-before">actions before</div></ng-template>
            <ng-template dgName="sidebar-actions-after"><div class="slot-sidebar-actions-after">actions after</div></ng-template>
        </dg-sidebar>
    `,
})
class TestSidebarHost {}

@Component({
    selector: 'test-zero-input-building-blocks',
    imports: [DocHeader, DocPagesLinks, DocMeta],
    template: `
        <dg-doc-header />
        <dg-doc-pages-links />
        <dg-doc-meta />
    `,
})
class TestZeroInputBuildingBlocks {}

@Component({
    selector: 'test-component-page-host',
    imports: [ComponentPage, ThemeTemplateDef],
    template: `
        <dg-component-page>
            <ng-template dgName="component-header-before"><div class="slot-comp-before">header before</div></ng-template>
            <ng-template dgName="component-header-after"><div class="slot-comp-after">header after</div></ng-template>
            <ng-template dgName="component-content-before"><div class="slot-comp-content-before">content before</div></ng-template>
            <ng-template dgName="component-content-after"><div class="slot-comp-content-after">content after</div></ng-template>
            <ng-template dgName="component-after"><div class="slot-comp-bottom">comp bottom</div></ng-template>
        </dg-component-page>
    `,
})
class TestComponentPageHost {}

@Component({
    selector: 'test-local-override-navbar',
    imports: [Navbar, ThemeTemplateDef],
    template: `
        <dg-navbar>
            <ng-template dgName="navbar-actions-after">
                <span class="local-navbar-action">local action</span>
            </ng-template>
        </dg-navbar>
    `,
})
class TestLocalOverrideNavbar {}

@Component({
    selector: 'test-layout-host',
    imports: [Layout, ThemeTemplateDef],
    template: `
        <ng-template name="user-unrelated-template">ignored</ng-template>
        <dg-layout>
            <ng-template dgName="layout-before"><div class="slot-layout-top">announcement</div></ng-template>
            <ng-template dgName="layout-after"><div class="slot-layout-bottom">global footer bar</div></ng-template>
            <ng-template dgName="navbar-brand-after"><span class="global-brand-after">v3</span></ng-template>
            <ng-template dgName="navbar-actions-after"><span class="global-navbar-action">global action</span></ng-template>
            <ng-template dgName="sidebar-menu-before"><div class="global-sidebar-before">sidebar banner</div></ng-template>
            <ng-template dgName="doc-content-after"><div class="global-doc-after">global feedback</div></ng-template>
            <ng-template dgName="footer-after"><div class="global-footer-after">global footer note</div></ng-template>
        </dg-layout>
    `,
})
class TestLayoutHost {}

describe('#theme-template-defs-and-zero-input-outlets', () => {
    const commonProviders = [
        {
            provide: CONFIG_TOKEN,
            useValue: {
                title: 'Docgeni',
                mode: 'full',
                defaultLocale: 'zh-cn',
                themeConfig: {
                    layout: 'site',
                    navbar: { nav: true, actions: true },
                    toc: 'content',
                    search: { disable: true, provider: 'local' },
                },
            },
        },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
        provideRouter([]),
    ];

    const createDocPageHost = createComponentFactory({
        component: TestDocPageHost,
        providers: commonProviders,
    });

    const createHomeHost = createComponentFactory({
        component: TestHomeHost,
        providers: commonProviders,
    });

    const createSidebarHost = createComponentFactory({
        component: TestSidebarHost,
        providers: commonProviders,
    });

    const createComponentPageHost = createComponentFactory({
        component: TestComponentPageHost,
        providers: commonProviders,
    });

    it('should render DocPage from view context and project doc and inherited toc templates', () => {
        const spectator = createDocPageHost();
        const navigation = spectator.inject(NavigationService);
        const tocService = spectator.inject(TocService);
        const httpTestingController = spectator.inject(HttpTestingController);

        navigation.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Introduction',
            content: '<h2 id="overview">Overview</h2><p>Hello Docgeni</p>',
            toc: 'content',
        } as NavigationItem);
        spectator.detectChanges();
        tocService.generateToc(spectator.query('.dg-doc-content')!);
        spectator.detectChanges();
        httpTestingController.verify();

        expect(spectator.query('.dg-doc-content')?.textContent).toContain('Hello Docgeni');
        expect(spectator.query('.slot-top')?.textContent).toBe('top banner');
        expect(spectator.query('.slot-before')?.textContent).toBe('before content');
        expect(spectator.query('.slot-after')?.textContent).toBe('after content');
        expect(spectator.query('.slot-bottom')?.textContent).toBe('comments');
        expect(spectator.query('.slot-toc-before')?.textContent).toBe('toc top');
        expect(spectator.query('.slot-toc-after')?.textContent).toBe('toc bottom');
    });

    it('should render Home with dg-home host class and project home templates', () => {
        const spectator = createHomeHost();
        const global = spectator.inject(GlobalContext);

        global.homeMeta = {
            title: 'Docgeni',
            hero: {
                title: 'Docgeni Hero',
                description: 'Docs generator',
                banner: '',
                actions: [],
            },
            features: [],
            contentPath: '',
        };
        spectator.detectChanges();

        expect(spectator.query('dg-home')?.classList.contains('dg-home')).toBe(true);
        expect(spectator.query('.dg-launch-title')?.textContent).toBe('Docgeni Hero');
        expect(spectator.query('.slot-hero-before')?.textContent).toBe('hero before');
        expect(spectator.query('.slot-hero-actions-before')?.textContent).toBe('before action');
        expect(spectator.query('.slot-hero-actions-after')?.textContent).toBe('extra action');
        expect(spectator.query('.slot-hero-after')?.textContent).toBe('hero after');
        expect(spectator.query('.slot-features-before')?.textContent).toBe('features before');
        expect(spectator.query('.slot-features-after')?.textContent).toBe('features after');
        expect(spectator.query('.slot-content-before')?.textContent).toBe('content before');
        expect(spectator.query('.slot-content-after')?.textContent).toBe('content after');
    });

    it('should render custom footer outlet inside default Home', () => {
        @Component({
            selector: 'test-home-custom-footer',
            template: '<footer class="home-custom-footer">Home Custom Footer</footer>',
        })
        class TestHomeCustomFooter {}

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestHomeHost],
            providers: [
                ...commonProviders,
                {
                    provide: THEME_OUTLETS,
                    useValue: {
                        footer: TestHomeCustomFooter,
                    },
                },
            ],
        });

        const global = TestBed.inject(GlobalContext);
        global.homeMeta = {
            title: 'Docgeni',
            hero: { title: 'Docgeni Hero', description: 'Docs', banner: '', actions: [] },
            features: [],
            contentPath: '',
        };

        const fixture = TestBed.createComponent(TestHomeHost);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.home-custom-footer')?.textContent).toBe('Home Custom Footer');
    });

    it('should render Sidebar without menus input using NavigationService.sidebarMenus and project templates', () => {
        const spectator = createSidebarHost();
        const global = spectator.inject(GlobalContext);
        const navigation = spectator.inject(NavigationService);

        global.navs = [
            {
                id: 'guides',
                path: 'guides',
                title: 'Guides',
                items: [
                    {
                        id: 'intro',
                        path: 'intro',
                        channelPath: 'guides',
                        title: 'Quick Start',
                    },
                ],
            } as NavigationItem,
        ];
        global.docItems = global.sortDocItems(global.navs);
        navigation.selectChannelByPath('guides/intro');
        spectator.detectChanges();

        expect(spectator.query('.dg-menu-body')?.textContent).toContain('Quick Start');
        expect(spectator.query('.slot-sidebar-before')?.textContent).toBe('sidebar top');
        expect(spectator.query('.slot-sidebar-after')?.textContent).toBe('sidebar bottom');
        expect(spectator.query('.slot-sidebar-actions-before')?.textContent).toBe('actions before');
        expect(spectator.query('.slot-sidebar-actions-after')?.textContent).toBe('actions after');

        global.setThemeConfig({ layout: 'sidebar' });
        spectator.detectChanges();
        const headerChildren = Array.from(spectator.query('.dg-sidebar-header')!.children);
        expect(headerChildren[0]?.classList.contains('slot-sidebar-header-before')).toBe(true);
        expect(headerChildren[headerChildren.length - 1]?.classList.contains('slot-sidebar-header-after')).toBe(true);
    });

    it('should render socialLinks in sidebar actions when navbar actions are disabled', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestSidebarHost],
            providers: [
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        mode: 'lite',
                        defaultLocale: 'zh-cn',
                        themeConfig: {
                            layout: 'sidebar',
                            navbar: { nav: false, actions: false },
                            toc: 'content',
                            search: { disable: true, provider: 'local' },
                            socialLinks: [
                                { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
                                { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
                                {
                                    icon: { svg: '<svg class="sidebar-custom-svg"></svg>' },
                                    link: 'https://example.com/community',
                                    ariaLabel: 'Community',
                                },
                            ],
                        },
                    },
                },
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
                provideRouter([]),
            ],
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];
        const fixture = TestBed.createComponent(TestSidebarHost);
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        const links = Array.from(root.querySelectorAll('.action-items a.social-link-item')) as HTMLAnchorElement[];
        expect(links.length).toBe(3);

        expect(links[0].getAttribute('href')).toBe('https://github.com/docgeni/docgeni');
        expect(links[0].getAttribute('aria-label')).toBe('github');
        expect(links[0].getAttribute('target')).toBe('_blank');
        expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
        expect(links[0].querySelector('dg-icon')?.innerHTML).toContain('<svg');

        expect(links[1].getAttribute('aria-label')).toBe('Docgeni on X');
        expect(links[1].getAttribute('href')).toBe('https://x.com/docgeni');
        expect(links[1].getAttribute('target')).toBe('_blank');
        expect(links[1].getAttribute('rel')).toBe('noopener noreferrer');

        expect(links[2].getAttribute('aria-label')).toBe('Community');
        expect(links[2].querySelector('.sidebar-custom-svg')).toBeTruthy();
        expect(links[2].getAttribute('target')).toBe('_blank');
    });

    it('should render DocHeader, DocPagesLinks, and DocMeta with zero inputs and react to navigation changes', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestZeroInputBuildingBlocks],
            providers: commonProviders,
        });

        const navigation = TestBed.inject(NavigationService);
        const fixture = TestBed.createComponent(TestZeroInputBuildingBlocks);

        navigation.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Intro Title',
            subtitle: 'Intro Sub',
            version: 'v1',
        } as NavigationItem);
        navigation.docPages.set({
            pre: { id: 'prev', path: 'guides/prev', title: 'Previous Doc' } as NavigationItem,
            next: { id: 'next', path: 'guides/next', title: 'Next Doc' } as NavigationItem,
        });
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('dg-doc-header .title')?.textContent).toBe('Intro Title');
        expect(root.querySelector('dg-doc-header .subtitle')?.textContent).toBe('Intro Sub');
        expect(root.querySelector('dg-doc-header .dg-openapi-version')?.textContent).toBe('v1');
        const linksBefore = Array.from(root.querySelectorAll('dg-doc-pages-links a')).map((a) => ({
            href: a.getAttribute('href'),
            title: a.querySelector('.dg-page-link-title')?.textContent?.trim(),
        }));
        expect(linksBefore).toEqual([
            { href: '/guides/prev', title: 'Previous Doc' },
            { href: '/guides/next', title: 'Next Doc' },
        ]);
        expect(root.querySelector('dg-doc-meta')?.classList.contains('dg-d-none')).toBe(true);

        // Reactively update when navigating to another doc
        navigation.docItem.set({
            id: 'advanced',
            path: 'guides/advanced',
            title: 'Advanced Title',
        } as NavigationItem);
        navigation.docPages.set({
            pre: { id: 'intro', path: 'guides/intro', title: 'Intro Title' } as NavigationItem,
        });
        fixture.detectChanges();

        expect(root.querySelector('dg-doc-header .title')?.textContent).toBe('Advanced Title');
        expect(root.querySelector('dg-doc-header .subtitle')).toBeNull();
        expect(root.querySelector('dg-doc-header .dg-openapi-version')).toBeNull();
        const linksAfter = Array.from(root.querySelectorAll('dg-doc-pages-links a')).map((a) => ({
            href: a.getAttribute('href'),
            title: a.querySelector('.dg-page-link-title')?.textContent?.trim(),
        }));
        expect(linksAfter).toEqual([{ href: '/guides/intro', title: 'Intro Title' }]);
    });

    it('should render hidden current-page links and external custom page links', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestZeroInputBuildingBlocks],
            providers: commonProviders,
        });

        const navigation = TestBed.inject(NavigationService);
        const fixture = TestBed.createComponent(TestZeroInputBuildingBlocks);
        navigation.docPages.set({
            pre: undefined,
            next: {
                id: 'external-next',
                path: 'https://example.com/guide',
                title: 'External Guide',
                isExternal: true,
            } as NavigationItem,
        });
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        const links = Array.from(root.querySelectorAll('dg-doc-pages-links a')) as HTMLAnchorElement[];
        expect(links.length).toBe(1);
        expect(links[0].getAttribute('href')).toBe('https://example.com/guide');
        expect(links[0].getAttribute('target')).toBe('_blank');
        expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
        expect(links[0].querySelector('.dg-page-link-title')?.textContent?.trim()).toBe('External Guide');
    });

    it('should render build-time doc meta and edit link without GitHub API requests', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestZeroInputBuildingBlocks],
            providers: commonProviders,
        });

        const navigation = TestBed.inject(NavigationService);
        const httpTestingController = TestBed.inject(HttpTestingController);
        const fixture = TestBed.createComponent(TestZeroInputBuildingBlocks);
        navigation.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Intro Title',
            originPath: 'docs/guides/intro.md',
            lastUpdatedTime: new Date(2026, 0, 2).getTime(),
            contributors: [
                { name: 'Alice', avatarUrl: 'https://github.com/alice.png' },
                { name: 'Bob', avatarUrl: 'https://github.com/bob.png' },
                { name: 'Carol', avatarUrl: 'https://github.com/carol.png' },
                { name: 'Dave', avatarUrl: 'https://github.com/dave.png' },
            ],
            editLink: 'https://github.com/docgeni/docgeni/edit/master/docs/guides/intro.md',
        } as NavigationItem);
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        const meta = root.querySelector('dg-doc-meta') as HTMLElement;
        expect(meta.classList.contains('dg-d-none')).toBe(false);
        expect(root.querySelectorAll('.dg-contributor-avatar').length).toEqual(4);
        expect(root.querySelector('.dg-contributor-avatar img')?.getAttribute('src')).toEqual('https://github.com/alice.png');
        expect(root.querySelector('.dg-contributor-other')?.textContent?.trim()).toEqual('1');
        expect(root.querySelector('.dg-contribution-last-time')?.textContent).toContain('2026/01/02');
        expect(root.querySelector('.dg-edit-link')?.getAttribute('href')).toEqual(
            'https://github.com/docgeni/docgeni/edit/master/docs/guides/intro.md',
        );
        httpTestingController.verify();
    });

    it('should render ComponentPage without docItem input using NavigationService.componentDocItem and project templates', () => {
        const spectator = createComponentPageHost();
        const navigation = spectator.inject(NavigationService);

        navigation.docItem.set({
            id: 'button',
            path: 'components/button',
            title: 'Button',
            subtitle: '按钮',
            importSpecifier: 'alib/button',
            overview: true,
            api: true,
            examples: ['basic'],
        } as ComponentDocItem as NavigationItem);
        spectator.detectChanges();

        expect(spectator.query('dg-doc-header')?.textContent).toContain('Button');
        expect(spectator.query('.slot-comp-before')?.textContent).toBe('header before');
        expect(spectator.query('.slot-comp-after')?.textContent).toBe('header after');
        expect(spectator.query('.slot-comp-content-before')?.textContent).toBe('content before');
        expect(spectator.query('.slot-comp-content-after')?.textContent).toBe('content after');
        expect(spectator.query('.slot-comp-bottom')?.textContent).toBe('comp bottom');
    });

    it('should apply component overview prev / next overrides on ComponentPage without affecting neighbors', () => {
        const spectator = createComponentPageHost();
        const global = spectator.inject(GlobalContext);
        const navigation = spectator.inject(NavigationService);
        global.navs = [
            {
                id: 'components',
                path: 'components',
                title: 'Components',
                items: [
                    {
                        id: 'general',
                        title: 'General',
                        items: [
                            {
                                id: 'button',
                                path: 'components/button',
                                channelPath: 'components',
                                title: 'Button',
                                importSpecifier: 'alib/button',
                                overview: true,
                            },
                            {
                                id: 'input',
                                path: 'components/input',
                                channelPath: 'components',
                                title: 'Input',
                                importSpecifier: 'alib/input',
                                overview: true,
                                prev: false,
                                next: { text: 'External Docs', link: 'https://example.com/docs' },
                            },
                            {
                                id: 'select',
                                path: 'components/select',
                                channelPath: 'components',
                                title: 'Select',
                                importSpecifier: 'alib/select',
                                overview: true,
                            },
                            {
                                id: 'textarea',
                                path: 'components/textarea',
                                channelPath: 'components',
                                title: 'Textarea',
                                importSpecifier: 'alib/textarea',
                                overview: true,
                                prev: { text: 'Custom Select', link: '/components/select' },
                            },
                        ],
                    },
                ],
            },
        ] as NavigationItem[];
        global.docItems = global.sortDocItems(global.navs);
        navigation.selectChannelByPath('components');

        navigation.selectDocItem('components/button');
        expect(navigation.docPages()?.next).toEqual(expect.objectContaining({ id: 'input', title: 'Input' }));
        expect(navigation.docPages()?.pre).toBeUndefined();

        navigation.selectDocItem('components/input');
        expect(navigation.docPages()?.pre).toBeUndefined();
        expect(navigation.docPages()?.next).toEqual(
            expect.objectContaining({ title: 'External Docs', path: 'https://example.com/docs', isExternal: true }),
        );
        spectator.detectChanges();
        let links = Array.from(spectator.queryAll('dg-doc-pages-links a')) as HTMLAnchorElement[];
        expect(links.length).toBe(1);
        expect(links[0].getAttribute('href')).toBe('https://example.com/docs');
        expect(links[0].getAttribute('target')).toBe('_blank');
        expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
        expect(links[0].querySelector('.dg-page-link-title')?.textContent?.trim()).toBe('External Docs');

        navigation.selectDocItem('components/select');
        expect(navigation.docPages()?.pre).toEqual(expect.objectContaining({ id: 'input', title: 'Input' }));
        expect(navigation.docPages()?.next).toEqual(expect.objectContaining({ id: 'textarea', title: 'Textarea' }));

        navigation.selectDocItem('components/textarea');
        expect(navigation.docPages()?.pre).toEqual(
            expect.objectContaining({ title: 'Custom Select', path: 'components/select', isExternal: false }),
        );
        expect(navigation.docPages()?.next).toBeUndefined();
        spectator.detectChanges();
        links = Array.from(spectator.queryAll('dg-doc-pages-links a')) as HTMLAnchorElement[];
        expect(links.length).toBe(1);
        expect(links[0].getAttribute('href')).toBe('/components/select');
        expect(links[0].querySelector('.dg-page-link-title')?.textContent?.trim()).toBe('Custom Select');

        // Neighbor pages keep their automatic links after overrides on other pages
        navigation.selectDocItem('components/button');
        expect(navigation.docPages()?.next).toEqual(expect.objectContaining({ id: 'input', title: 'Input' }));
        navigation.selectDocItem('components/select');
        expect(navigation.docPages()?.pre).toEqual(expect.objectContaining({ id: 'input', title: 'Input' }));
        expect(navigation.docPages()?.next).toEqual(expect.objectContaining({ id: 'textarea', title: 'Textarea' }));
    });

    it('should propagate Layout templates across theme outlets and router outlet, with local override precedence', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestLayoutHost],
            providers: [
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        mode: 'full',
                        defaultLocale: 'zh-cn',
                        themeConfig: {
                            layout: 'site',
                            navbar: { nav: true, actions: true },
                            toc: 'content',
                            search: { disable: true, provider: 'local' },
                        },
                    },
                },
                {
                    provide: THEME_OUTLETS,
                    useValue: {
                        navbar: TestLocalOverrideNavbar,
                    },
                },
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
                provideRouter([
                    { path: 'doc', component: DocPage },
                    { path: 'footer', component: Footer },
                ]),
            ],
        });

        const global = TestBed.inject(GlobalContext);
        const navigation = TestBed.inject(NavigationService);
        const router = TestBed.inject(Router);

        global.navs = [
            {
                id: 'guides',
                path: 'guides',
                title: 'Guides',
                items: [{ id: 'intro', path: 'intro', channelPath: 'guides', title: 'Quick Start' }],
            } as NavigationItem,
        ];
        global.docItems = global.sortDocItems(global.navs);
        navigation.selectChannelByPath('guides/intro');
        navigation.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Introduction',
            content: '<p>Routed Doc</p>',
        } as NavigationItem);

        const fixture = TestBed.createComponent(TestLayoutHost);
        fixture.detectChanges();
        await router.navigateByUrl('/doc');
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('.slot-layout-top')?.textContent).toBe('announcement');
        expect(root.querySelector('.slot-layout-bottom')?.textContent).toBe('global footer bar');
        // Unoverridden navbar template inherits from <dg-layout>
        expect(root.querySelector('.global-brand-after')?.textContent).toBe('v3');
        // Overridden navbar template uses local outlet definition instead of <dg-layout>
        expect(root.querySelector('.local-navbar-action')?.textContent).toBe('local action');
        expect(root.querySelector('.global-navbar-action')).toBeNull();
        // Sidebar & routed DocPage inherit global templates from <dg-layout>
        expect(root.querySelector('.global-sidebar-before')?.textContent).toBe('sidebar banner');
        expect(root.querySelector('.global-doc-after')?.textContent).toBe('global feedback');

        await router.navigateByUrl('/footer');
        fixture.detectChanges();
        expect(root.querySelector('.global-footer-after')?.textContent).toBe('global footer note');
    });

    it('should render layout-before and layout-after around dg-layout-container in sidebar layout', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestLayoutHost],
            providers: [
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        mode: 'lite',
                        defaultLocale: 'zh-cn',
                        themeConfig: {
                            layout: 'sidebar',
                            navbar: { nav: false, actions: true },
                            toc: 'content',
                            search: { disable: true, provider: 'local' },
                        },
                    },
                },
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
                provideRouter([]),
            ],
        });

        const fixture = TestBed.createComponent(TestLayoutHost);
        fixture.detectChanges();

        const layoutEl = fixture.nativeElement.querySelector('dg-layout') as HTMLElement;
        expect(layoutEl).toBeTruthy();
        const children = Array.from(layoutEl.children);
        expect(children[0]?.classList.contains('slot-layout-top')).toBe(true);
        expect(children[1]?.classList.contains('dg-layout-container')).toBe(true);
        expect(children[2]?.classList.contains('slot-layout-bottom')).toBe(true);
    });
});
