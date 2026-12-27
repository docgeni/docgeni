import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DocgeniSiteConfig } from '../../interfaces/config';
import { CONFIG_TOKEN, GlobalContext, NavigationService } from '../../services/public-api';
import { Navbar } from './navbar.component';
import { NavbarService } from './navbar.service';

@Component({
    selector: 'dg-test-custom-navbar',
    imports: [Navbar],
    template: `
        <dg-navbar>
            <button dgNavbarActions type="button" class="custom-action-btn">Theme</button>
            <button dgNavbarActionsEnd type="button" class="custom-action-end-btn">End</button>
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
                            nav: { channel: true, action: true },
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

    it('should render NavbarNav and project custom navbar actions in order', () => {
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
        const navEl = root.querySelector('dg-navbar-nav.nav');
        expect(navEl).toBeTruthy();
        expect(navEl?.textContent).toContain('Guides');
        expect(navEl?.textContent).toContain('More');

        const actionItems = root.querySelector('.action-items');
        expect(actionItems).toBeTruthy();
        const children = Array.from(actionItems!.children);
        const appearanceIdx = children.findIndex((el) => el.tagName.toLowerCase() === 'dg-appearance-switcher');
        const customActionIdx = children.findIndex((el) => el.classList.contains('custom-action-btn'));
        const githubIdx = children.findIndex((el) => el.tagName.toLowerCase() === 'a');
        const customEndIdx = children.findIndex((el) => el.classList.contains('custom-action-end-btn'));

        expect(appearanceIdx).toBeGreaterThanOrEqual(0);
        expect(customActionIdx).toBeGreaterThan(appearanceIdx);
        expect(githubIdx).toBeGreaterThan(customActionIdx);
        expect(customEndIdx).toBeGreaterThan(githubIdx);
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
                nav: { channel: true, action: true },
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
        expect(searchWrapper).toBeTruthy();
        expect(actionItems).toBeTruthy();
        expect(searchWrapper?.parentElement).toBe(navbarEl);
        expect(searchWrapper?.querySelector('dg-search')).toBeTruthy();
        expect(actionItems?.querySelector('dg-search')).toBeNull();
        expect(actionItems?.querySelector('dg-locales-selector')).toBeTruthy();
        expect(actionItems?.querySelector('dg-appearance-switcher')).toBeTruthy();
        expect(actionItems?.querySelector('a[href="https://github.com/docgeni/docgeni"]')).toBeTruthy();
        expect(root.querySelector('.navbar-brand')).toBeNull();
        expect(root.querySelector('.sidebar-toggler')).toBeTruthy();
        expect(root.querySelector('dg-navbar-nav.nav')).toBeTruthy();
    });

    it('should respect themeConfig overrides on vue theme navbar layout', () => {
        setup({
            theme: 'vue',
            themeConfig: {
                layout: 'site',
                nav: { channel: false, action: true },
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
