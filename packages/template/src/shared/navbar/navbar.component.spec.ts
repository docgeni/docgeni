import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DocgeniSiteConfig } from '../../interfaces/config';
import { CONFIG_TOKEN, GlobalContext, NavigationService } from '../../services/public-api';
import { ThemeTemplateDef } from '../../theme/theme-template-def';
import { Navbar } from './navbar.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-test-custom-navbar',
    imports: [Navbar, ThemeTemplateDef],
    template: `
        <dg-navbar>
            <ng-template dgName="navbar-brand-before">
                <span class="custom-brand-before">BrandBefore</span>
            </ng-template>
            <ng-template dgName="navbar-brand-after">
                <span class="custom-brand-after">BrandAfter</span>
            </ng-template>
            <ng-template dgName="navbar-nav-before">
                <span class="custom-nav-before">NavBefore</span>
            </ng-template>
            <ng-template dgName="navbar-nav-after">
                <span class="custom-nav-after">NavAfter</span>
            </ng-template>
            <ng-template dgName="navbar-actions-before">
                <button type="button" class="custom-action-before-btn">Before</button>
            </ng-template>
            <ng-template dgName="navbar-actions-after">
                <button type="button" class="custom-action-after-btn">After</button>
            </ng-template>
        </dg-navbar>
    `,
})
class TestCustomNavbarHost {}

describe('Navbar & NavbarService', () => {
    function setup(config: Partial<DocgeniSiteConfig> = {}) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestCustomNavbarHost],
            providers: [
                GlobalContext,
                NavigationService,
                NavbarService,
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                        mode: 'full',
                        appearance: true,
                        repoUrl: 'https://github.com/docgeni/docgeni',
                        themeConfig: {
                            layout: 'site',
                            navbar: { nav: true, actions: true },
                            toc: 'content',
                            search: { disable: true, provider: 'local' },
                        },
                        ...config,
                    },
                },
            ],
        });
    }

    it('should expose unified navbar state and actions via NavbarService', () => {
        setup();
        const global = TestBed.inject(GlobalContext);
        global.navs = [
            { id: 'guides', path: 'guides', title: 'Guides' },
            { id: 'ext', path: 'https://example.com', title: 'External', isExternal: true } as any,
        ];
        const navbarService = TestBed.inject(NavbarService);

        expect(navbarService.title).toBe('Docgeni');
        expect(navbarService.appearanceEnabled).toBe(true);
        expect(navbarService.showBrand()).toBe(true);
        expect(navbarService.showChannel()).toBe(true);
        expect(navbarService.showActions()).toBe(true);
        expect(navbarService.showNav()).toBe(false);

        navbarService.toggleNavbar();
        expect(navbarService.showNav()).toBe(true);
    });

    it('should render NavbarNav and project all six navbar template slots in order', () => {
        setup();
        const global = TestBed.inject(GlobalContext);
        global.navs = [
            { id: 'guides', path: 'guides', title: 'Guides' },
            {
                id: 'more',
                path: '',
                title: 'More',
                items: [{ id: 'child', path: 'guides/a', title: 'Child' }],
            },
        ];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;

        const brandEl = root.querySelector('.navbar-brand');
        expect(brandEl).toBeTruthy();
        const brandChildren = Array.from(brandEl!.children);
        const brandBeforeIdx = brandChildren.findIndex((el) => el.classList.contains('custom-brand-before'));
        const titleIdx = brandChildren.findIndex((el) => el.classList.contains('title'));
        const brandAfterIdx = brandChildren.findIndex((el) => el.classList.contains('custom-brand-after'));
        expect(brandBeforeIdx).toBe(0);
        expect(titleIdx).toBeGreaterThan(brandBeforeIdx);
        expect(brandAfterIdx).toBeGreaterThan(titleIdx);

        const navEl = root.querySelector('dg-navbar-nav.nav');
        expect(navEl).toBeTruthy();
        expect(navEl?.textContent).toContain('Guides');
        expect(navEl?.textContent).toContain('More');
        const navChildren = Array.from(navEl!.children);
        const navBeforeIdx = navChildren.findIndex((el) => el.classList.contains('custom-nav-before'));
        const guidesIdx = navChildren.findIndex((el) => el.tagName.toLowerCase() === 'a');
        const navAfterIdx = navChildren.findIndex((el) => el.classList.contains('custom-nav-after'));
        expect(navBeforeIdx).toBe(0);
        expect(guidesIdx).toBeGreaterThan(navBeforeIdx);
        expect(navAfterIdx).toBeGreaterThan(guidesIdx);

        const actionItems = root.querySelector('.action-items');
        expect(actionItems).toBeTruthy();
        const children = Array.from(actionItems!.children);
        const customBeforeIdx = children.findIndex((el) => el.classList.contains('custom-action-before-btn'));
        const appearanceIdx = children.findIndex((el) => el.tagName.toLowerCase() === 'dg-appearance-switcher');
        const githubIdx = children.findIndex((el) => el.tagName.toLowerCase() === 'a');
        const customAfterIdx = children.findIndex((el) => el.classList.contains('custom-action-after-btn'));

        expect(customBeforeIdx).toBe(0);
        expect(appearanceIdx).toBeGreaterThan(customBeforeIdx);
        expect(githubIdx).toBeGreaterThan(appearanceIdx);
        expect(customAfterIdx).toBeGreaterThan(githubIdx);
        expect(root.querySelector('.navbar-search')).toBeNull();
    });

    it('should render navbar search as a sibling of action-items when search is enabled', () => {
        setup({
            theme: 'vue',
            locales: [
                { key: 'zh-cn', name: '中文' },
                { key: 'en-us', name: 'English' },
            ],
            themeConfig: {
                layout: 'sidebar',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: false, provider: 'local' },
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        const navbarEl = root.querySelector('dg-navbar');
        const searchWrapper = root.querySelector('.navbar-search');
        const actionItems = root.querySelector('.action-items');

        expect(navbarEl).toBeTruthy();
        expect(navbarEl?.classList.contains('vue')).toBe(false);
        expect(searchWrapper).toBeTruthy();
        expect(actionItems).toBeTruthy();
        expect(searchWrapper?.parentElement).toBe(navbarEl);
        expect(searchWrapper?.querySelector('dg-search')).toBeTruthy();
        expect(actionItems?.querySelector('dg-search')).toBeNull();
        expect(actionItems?.querySelector('dg-locales-selector')).toBeTruthy();
        expect(actionItems?.querySelector('dg-appearance-switcher')).toBeTruthy();
        expect(actionItems?.querySelector('a[href="https://github.com/docgeni/docgeni"]')).toBeTruthy();
        expect(root.querySelector('.navbar-brand')).toBeNull();
        const sidebarToggler = root.querySelector('.sidebar-toggler');
        const navbarToggler = root.querySelector('.navbar-toggler');
        expect(sidebarToggler).toBeTruthy();
        expect(sidebarToggler?.classList.contains('dg-btn-primary')).toBe(false);
        expect(navbarToggler).toBeTruthy();
        expect(navbarToggler?.classList.contains('dg-btn-primary')).toBe(false);
        expect(navbarToggler?.getAttribute('aria-expanded')).toBe('false');
        expect(root.querySelector('dg-navbar-nav.nav')).toBeTruthy();

        (navbarToggler as HTMLButtonElement).click();
        fixture.detectChanges();
        expect(navbarEl?.classList.contains('show')).toBe(true);
        expect(navbarToggler?.getAttribute('aria-expanded')).toBe('true');
    });

    it('should respect themeConfig overrides on vue theme navbar layout', () => {
        setup({
            theme: 'vue',
            themeConfig: {
                layout: 'site',
                navbar: { nav: false, actions: true },
                toc: 'menu',
                search: { disable: false, provider: 'local' },
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();

        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('.navbar-brand')).toBeTruthy();
        expect(root.querySelector('.sidebar-toggler')).toBeNull();
        expect(root.querySelector('dg-navbar-nav.nav')).toBeNull();
        expect(root.querySelector('.navbar-search dg-search')).toBeTruthy();
    });

    it('should render themeConfig.socialLinks in navbar actions with accessible names and custom svg', () => {
        setup({
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
                socialLinks: [
                    { icon: 'discord', link: 'https://discord.gg/docgeni' },
                    { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
                    {
                        icon: { svg: '<svg class="custom-social-svg"></svg>' },
                        link: 'https://example.com/community',
                        ariaLabel: 'Community',
                    },
                ],
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;

        // Existing repoUrl GitHub icon is preserved
        const repoLink = root.querySelector('.action-items a[href="https://github.com/docgeni/docgeni"]');
        expect(repoLink).toBeTruthy();
        expect(repoLink?.getAttribute('rel')).toBe('noopener noreferrer');

        const fallbackLabelLink = root.querySelector('.social-link-item[aria-label="discord"]') as HTMLAnchorElement;
        expect(fallbackLabelLink).toBeTruthy();
        expect(fallbackLabelLink.getAttribute('href')).toBe('https://discord.gg/docgeni');
        expect(fallbackLabelLink.getAttribute('target')).toBe('_blank');
        expect(fallbackLabelLink.getAttribute('rel')).toBe('noopener noreferrer');
        expect(fallbackLabelLink.querySelector('dg-icon')?.innerHTML).toContain('<svg');

        const xLink = root.querySelector('.social-link-item[aria-label="Docgeni on X"]') as HTMLAnchorElement;
        expect(xLink.getAttribute('href')).toBe('https://x.com/docgeni');
        expect(xLink.getAttribute('target')).toBe('_blank');
        expect(xLink.getAttribute('rel')).toBe('noopener noreferrer');

        const customLink = root.querySelector('.social-link-item[aria-label="Community"]') as HTMLAnchorElement;
        expect(customLink.querySelector('.custom-social-svg')).toBeTruthy();
        expect(customLink.getAttribute('href')).toBe('https://example.com/community');
        expect(root.querySelectorAll('.social-link-item').length).toBe(3);
    });

    it('should render one GitHub icon when repoUrl and socialLinks github URLs match after normalization', () => {
        setup({
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
                socialLinks: [
                    { icon: 'github', link: '  https://github.com/docgeni/docgeni/  ' },
                    { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
                    { icon: 'discord', link: 'https://discord.gg/docgeni' },
                ],
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;

        const repoLink = root.querySelector('.action-items a:not(.social-link-item)[href="https://github.com/docgeni/docgeni"]');
        expect(repoLink).toBeTruthy();
        expect(root.querySelector('.social-link-item[aria-label="github"]')).toBeNull();
        const socialLinks = Array.from(root.querySelectorAll('.social-link-item')) as HTMLAnchorElement[];
        expect(socialLinks.map((link) => link.getAttribute('aria-label'))).toEqual(['Docgeni on X', 'discord']);
    });

    it('should keep both GitHub icons when repoUrl and socialLinks github URLs differ', () => {
        setup({
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
                socialLinks: [
                    { icon: 'github', link: 'https://github.com/docgeni/docgeni-site' },
                    { icon: 'x', link: 'https://x.com/docgeni' },
                ],
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;

        expect(root.querySelector('.action-items a:not(.social-link-item)[href="https://github.com/docgeni/docgeni"]')).toBeTruthy();
        const socialGithub = root.querySelector('.social-link-item[aria-label="github"]') as HTMLAnchorElement;
        expect(socialGithub).toBeTruthy();
        expect(socialGithub.getAttribute('href')).toBe('https://github.com/docgeni/docgeni-site');
        expect(root.querySelectorAll('.social-link-item').length).toBe(2);
    });

    it('should preserve repoUrl-only and socialLinks-only behavior', () => {
        setup({
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
            },
        });
        let global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];
        let fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        let root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('.action-items a:not(.social-link-item)[href="https://github.com/docgeni/docgeni"]')).toBeTruthy();
        expect(root.querySelectorAll('.social-link-item').length).toBe(0);

        setup({
            repoUrl: undefined,
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
                socialLinks: [{ icon: 'github', link: 'https://github.com/docgeni/docgeni' }],
            },
        });
        global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];
        fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        root = fixture.nativeElement;
        expect(root.querySelector('.action-items a:not(.social-link-item)')).toBeNull();
        const socialGithub = root.querySelector('.social-link-item[aria-label="github"]') as HTMLAnchorElement;
        expect(socialGithub).toBeTruthy();
        expect(socialGithub.getAttribute('href')).toBe('https://github.com/docgeni/docgeni');
    });

    it('should render grouped dropdown nav links with external detection and icons', () => {
        setup({
            themeConfig: {
                layout: 'site',
                navbar: { nav: true, actions: true },
                toc: 'content',
                search: { disable: true, provider: 'local' },
            },
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [
            {
                id: 'community',
                path: '',
                title: 'Community',
                items: [
                    {
                        id: 'repositories',
                        path: '',
                        title: 'Repositories',
                        items: [
                            { id: 'github', path: 'https://github.com/docgeni/docgeni', title: 'GitHub' } as any,
                            { id: 'intro', path: 'guides/intro', title: 'Intro' },
                        ],
                    },
                    {
                        id: 'support',
                        path: '',
                        title: 'Support',
                        items: [{ id: 'discord', path: '//discord.gg/docgeni', title: 'Discord' } as any],
                    },
                    { id: 'changelog', path: 'https://example.com/changelog', title: 'Changelog' } as any,
                    {
                        id: 'docs',
                        path: 'guides',
                        title: 'Guides',
                        items: [{ id: 'intro', path: 'guides/intro', title: 'Intro' }],
                    } as any,
                ],
            },
        ];

        const fixture = TestBed.createComponent(TestCustomNavbarHost);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;

        const groups = Array.from(root.querySelectorAll('.dg-dropdown-group'));
        expect(groups.length).toBe(2);
        expect(groups.map((group) => group.querySelector('.dg-dropdown-group-title')?.textContent?.trim())).toEqual([
            'Repositories',
            'Support',
        ]);

        const githubLink = root.querySelector('a.dg-dropdown-item[href="https://github.com/docgeni/docgeni"]') as HTMLAnchorElement;
        expect(githubLink).toBeTruthy();
        expect(githubLink.getAttribute('target')).toBe('_blank');
        expect(githubLink.getAttribute('rel')).toBe('noopener noreferrer');
        expect(githubLink.querySelector('dg-icon')?.innerHTML).toContain('<svg');

        const discordLink = root.querySelector('a.dg-dropdown-item[href="//discord.gg/docgeni"]') as HTMLAnchorElement;
        expect(discordLink).toBeTruthy();
        expect(discordLink.getAttribute('target')).toBe('_blank');

        const internalLink = root.querySelector('a.dg-dropdown-item[href="/guides/intro"]');
        expect(internalLink).toBeTruthy();
        expect(internalLink?.getAttribute('target')).toBeNull();

        const changelogLink = root.querySelector('a.dg-dropdown-item[href="https://example.com/changelog"]') as HTMLAnchorElement;
        expect(changelogLink.getAttribute('target')).toBe('_blank');
        expect(changelogLink.querySelector('dg-icon')?.innerHTML).toContain('<svg');

        // Children with a path remain single-level dropdown links even when they carry merged docs sub-items
        const mergedChannelLink = root.querySelector('a.dg-dropdown-item[href="/guides"]');
        expect(mergedChannelLink).toBeTruthy();
        expect(mergedChannelLink?.textContent?.trim()).toBe('Guides');
    });
});
