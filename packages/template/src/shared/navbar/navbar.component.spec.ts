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
});
