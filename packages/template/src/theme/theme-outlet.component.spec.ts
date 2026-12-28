import { Component, InjectionToken } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { ThemeOutlet } from './theme-outlet.component';
import { DEFAULT_THEME_OUTLETS, THEME_OUTLETS, ThemeOutletRegistry } from './theme-outlets';
import { BUILTIN_THEMES, defineTheme, DOCGENI_THEME, DOCGENI_THEME_CHAIN, provideDocgeniTheme, THEME_LAYOUT } from './theme';
import { TestBed } from '@angular/core/testing';
import { Root } from '../pages/root/root.component';
import { CONFIG_TOKEN, GlobalContext } from '../services/global-context';
import { NavigationService } from '../services/navigation.service';
import { RouterResetService } from '../services/router-reset.service';
import { injectViewContext } from '../services/view-context';
import { DocgeniSiteConfig } from '../interfaces/config';

@Component({
    selector: 'stub-navbar',
    template: 'stub-navbar',
})
class StubNavbar {}

@Component({
    selector: 'stub-sidebar',
    template: 'stub-sidebar',
})
class StubSidebar {}

@Component({
    selector: 'stub-toc',
    template: '<aside class="stub-toc">custom-toc</aside>',
})
class StubToc {}

@Component({
    selector: 'stub-footer',
    template: '<footer class="stub-footer">custom-footer</footer>',
})
class StubFooter {}

@Component({
    selector: 'stub-home',
    template: '<div class="stub-home">custom-home</div>',
})
class StubHome {}

@Component({
    selector: 'stub-doc-page',
    template: '<div class="stub-doc-page">{{ view.docItem()?.title }}</div>',
})
class StubDocPage {
    readonly view = injectViewContext();
}

@Component({
    selector: 'stub-layout',
    imports: [RouterOutlet, ThemeOutlet],
    template: `
        <div class="custom-layout">
            <dg-theme-outlet name="navbar" />
            <span class="active-channel">{{ view.channel()?.path }}</span>
            <span class="standalone-flag">{{ view.isStandalonePage() }}</span>
            <span class="sidebar-count">{{ view.sidebarMenus().length }}</span>
            <main class="custom-layout-main"><router-outlet /></main>
        </div>
    `,
})
class StubLayout {
    readonly view = injectViewContext();
}

const EXTRA_TOKEN = new InjectionToken<string>('EXTRA_TOKEN');

describe('ThemeOutletRegistry', () => {
    it('should fall back to the built-in outlet components', () => {
        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(registry.resolve('navbar')).toBe(DEFAULT_THEME_OUTLETS.navbar);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
        expect(registry.resolve('footer')).toBe(DEFAULT_THEME_OUTLETS.footer);
        expect(registry.resolve('home')).toBe(DEFAULT_THEME_OUTLETS.home);
        expect(registry.resolve('toc')).toBe(DEFAULT_THEME_OUTLETS.toc);
        expect(registry.resolve('docPage')).toBe(DEFAULT_THEME_OUTLETS.docPage);
        expect(registry.resolve('componentPage')).toBe(DEFAULT_THEME_OUTLETS.componentPage);
    });

    it('should use a provided outlet override', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                ThemeOutletRegistry,
                {
                    provide: THEME_OUTLETS,
                    useValue: {
                        navbar: StubNavbar,
                    },
                },
            ],
        });

        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(registry.resolve('navbar')).toBe(StubNavbar);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
    });
});

describe('ThemeOutlet', () => {
    let spectator: Spectator<ThemeOutlet>;

    const createComponent = createComponentFactory({
        component: ThemeOutlet,
        providers: [
            {
                provide: THEME_OUTLETS,
                useValue: {
                    navbar: StubNavbar,
                },
            },
        ],
    });

    it('should render the provided navbar outlet', () => {
        spectator = createComponent({
            props: {
                name: 'navbar',
            },
        });

        expect(spectator.element.classList.contains('dg-theme-outlet')).toBe(true);
        expect(spectator.element.textContent).toContain('stub-navbar');
    });
});

describe('provideDocgeniTheme', () => {
    it('should merge theme layers and provide outlets, layout, and custom providers', () => {
        const customTheme = defineTheme({
            name: 'custom',
            extends: 'vue',
            layout: StubLayout,
            outlets: {
                navbar: StubNavbar,
                toc: StubToc,
            },
            providers: [{ provide: EXTRA_TOKEN, useValue: 'hello' }],
        });

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.vue, customTheme)],
        });

        const resolvedTheme = TestBed.inject(DOCGENI_THEME);
        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(resolvedTheme.name).toBe('custom');
        expect(TestBed.inject(DOCGENI_THEME_CHAIN)).toEqual(['default', 'vue', 'custom']);
        expect(registry.resolve('navbar')).toBe(StubNavbar);
        expect(registry.resolve('toc')).toBe(StubToc);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
        expect(TestBed.inject(THEME_LAYOUT)).toBe(StubLayout);
        expect(TestBed.inject(EXTRA_TOKEN)).toBe('hello');
    });

    it('should preserve inherited outlets that child themes do not override', () => {
        const parentTheme = defineTheme({
            name: 'parent-theme',
            outlets: {
                navbar: StubNavbar,
                sidebar: StubSidebar,
            },
        });
        const childTheme = defineTheme({
            name: 'child-theme',
            extends: 'parent-theme',
            outlets: {
                home: StubHome,
                footer: StubFooter,
            },
        });

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, parentTheme, childTheme)],
        });

        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(registry.resolve('navbar')).toBe(StubNavbar);
        expect(registry.resolve('sidebar')).toBe(StubSidebar);
        expect(registry.resolve('footer')).toBe(StubFooter);
        expect(registry.resolve('home')).toBe(StubHome);
        expect(registry.resolve('docPage')).toBe(DEFAULT_THEME_OUTLETS.docPage);
        expect(registry.resolve('componentPage')).toBe(DEFAULT_THEME_OUTLETS.componentPage);
    });

    it('should keep navigation and route rendering working when replacing the full-page layout', async () => {
        const customTheme = defineTheme({
            name: 'custom-layout-theme',
            extends: 'default',
            layout: StubLayout,
            outlets: {
                navbar: StubNavbar,
                footer: StubFooter,
                home: StubHome,
                docPage: StubDocPage,
            },
        });

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [Root],
            providers: [
                GlobalContext,
                NavigationService,
                RouterResetService,
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                        locales: [{ key: 'zh-cn', name: '中文' }],
                        mode: 'full',
                        theme: 'custom-layout-theme',
                        themeConfig: {
                            layout: 'site',
                            navbar: { nav: true, actions: true },
                            toc: 'content',
                        },
                    } as DocgeniSiteConfig,
                },
                ...provideDocgeniTheme(BUILTIN_THEMES.default, customTheme),
            ],
        });

        const global = TestBed.inject(GlobalContext);
        global.homeMeta = {
            title: 'Docgeni',
            hero: {
                title: 'Docgeni',
                description: 'Docs',
                banner: '',
                actions: [],
            },
            features: [],
            contentPath: '',
        };
        global.navs = [
            {
                id: 'guides',
                title: 'Guides',
                path: 'guides',
                items: [
                    {
                        id: 'intro',
                        title: 'Introduction',
                        path: 'guides/intro',
                        channelPath: 'guides',
                        contentPath: 'docs/guides/intro.html',
                    },
                ],
            },
        ];
        global.docItems = [
            {
                id: 'intro',
                title: 'Introduction',
                path: 'guides/intro',
                channelPath: 'guides',
                contentPath: 'docs/guides/intro.html',
            },
        ];

        const routerReset = TestBed.inject(RouterResetService);
        routerReset.resetRoutes();

        const fixture = TestBed.createComponent(Root);
        const router = TestBed.inject(Router);

        await router.navigateByUrl('/');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.custom-layout')).toBeTruthy();
        expect(fixture.nativeElement.querySelector('.stub-home')?.textContent).toContain('custom-home');
        expect(fixture.nativeElement.querySelector('.standalone-flag')?.textContent?.trim()).toBe('true');

        await router.navigateByUrl('/guides/intro');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.active-channel')?.textContent?.trim()).toBe('guides');
        expect(fixture.nativeElement.querySelector('.standalone-flag')?.textContent?.trim()).toBe('false');
        expect(fixture.nativeElement.querySelector('.sidebar-count')?.textContent?.trim()).toBe('1');
        expect(fixture.nativeElement.querySelector('.stub-doc-page')?.textContent?.trim()).toBe('Introduction');
        expect(fixture.nativeElement.querySelector('.stub-footer')?.textContent?.trim()).toBe('custom-footer');
    });
});
