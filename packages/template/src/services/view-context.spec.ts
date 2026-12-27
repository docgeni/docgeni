import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { createComponentFactory } from '@ngneat/spectator';
import { DocgeniAppearance, NavigationItem } from '../interfaces/public-api';
import { CONFIG_TOKEN, GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { TocService } from './toc.service';
import { injectViewContext } from './view-context';

@Component({
    selector: 'test-view-context-consumer',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <span class="title">{{ view.config.title }}</span>
        <span class="theme-name">{{ view.theme() }}</span>
        <span class="locale">{{ view.locale() }}</span>
        <span class="default-locale">{{ view.isDefaultLocale() }}</span>
        <span class="layout">{{ view.layout() }}</span>
        <span class="channel-nav">{{ view.channelNav() }}</span>
        <span class="action-nav">{{ view.actionNav() }}</span>
        <span class="search-enabled">{{ view.searchEnabled() }}</span>
        <span class="footer-html">{{ view.footerHtml() }}</span>
        <span class="home-title">{{ view.homeMeta()?.title }}</span>
        <span class="doc-title">{{ view.docItem()?.title }}</span>
        <span class="sidebar-count">{{ view.sidebarMenus().length }}</span>
        <span class="dark">{{ view.isDark() }}</span>
    `,
})
class TestViewContextConsumer {
    readonly view = injectViewContext();
}

describe('#injectViewContext', () => {
    const mockNavs: NavigationItem[] = [
        {
            id: 'guides',
            path: 'guides',
            title: 'Guides',
            items: [
                {
                    id: 'intro',
                    path: 'guides/intro',
                    channelPath: 'guides',
                    title: 'Intro',
                    contentPath: 'docs/guides/intro.html',
                    toc: 'content',
                },
            ],
        } as NavigationItem,
        {
            id: 'components',
            path: 'components',
            title: 'Components',
            lib: 'alib',
            items: [
                {
                    id: 'button',
                    path: 'components/button',
                    channelPath: 'components',
                    title: 'Button',
                    importSpecifier: 'alib/button',
                    overview: true,
                    api: true,
                    examples: ['basic'],
                },
            ],
        } as NavigationItem,
    ];

    const createComponent = createComponentFactory({
        component: TestViewContextConsumer,
        providers: [
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    title: 'Docgeni Demo',
                    mode: 'full',
                    theme: 'angular',
                    defaultLocale: 'zh-cn',
                    locales: [
                        { key: 'zh-cn', name: '中文' },
                        { key: 'en-us', name: 'English' },
                    ],
                    appearance: true,
                    footer: '<p>Footer</p>',
                },
            },
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([]),
        ],
    });

    afterEach(() => {
        window.localStorage.removeItem('docgeni-locale');
        document.body.className = '';
    });

    it('should throw when called outside an injection context', () => {
        expect(() => injectViewContext()).toThrow();
    });

    it('should expose unified reactive site, navigation, and toc state to custom components', () => {
        const spectator = createComponent();
        const global = spectator.inject(GlobalContext);
        const location = spectator.inject(Location);
        const navigation = spectator.inject(NavigationService);
        const toc = spectator.inject(TocService);
        const reloadSpy = vi.spyOn(global, 'reloadPage').mockImplementation(() => undefined);
        const scrollSpy = vi.spyOn(toc, 'scrollToAnchor');

        const view = spectator.component.view;

        // Initial values before navs/homeMeta are populated
        expect(view.channels()).toEqual([]);
        expect(view.homeMeta()).toBeUndefined();

        global.navs = mockNavs;
        global.docItems = global.sortDocItems(mockNavs);
        global.homeMeta = {
            title: 'Home Title',
            hero: { title: 'Hero', description: '', banner: '', actions: [] },
            features: [],
            contentPath: '',
        };
        spectator.detectChanges();

        expect(view.config.title).toBe('Docgeni Demo');
        expect(view.theme()).toBe('angular');
        expect(view.themeConfig().layout).toBe('site');
        expect(view.layout()).toBe('site');
        expect(view.channelNav()).toBe(true);
        expect(view.actionNav()).toBe(true);
        expect(view.searchEnabled()).toBe(true);
        expect(view.showLocales).toBe(true);
        expect(view.appearanceEnabled).toBe(true);
        expect(view.footerHtml()).toBe('<p>Footer</p>');
        expect(view.homeMeta()?.title).toBe('Home Title');
        expect(spectator.query('.home-title')?.textContent).toBe('Home Title');
        expect(view.locales).toHaveLength(2);
        view.setLocale('zh-cn', { reload: false });
        spectator.detectChanges();
        expect(view.locale()).toBe('zh-cn');
        expect(view.isDefaultLocale()).toBe(true);
        expect(reloadSpy).not.toHaveBeenCalled();
        expect(spectator.query('.locale')?.textContent).toBe('zh-cn');
        expect(spectator.query('.default-locale')?.textContent).toBe('true');
        expect(view.channels().map((item) => item.path)).toEqual(['guides', 'components']);
        expect(view.getAssetsContentPath('docs/intro.html')).toBe('assets/content/docs/intro.html');

        // Select a regular doc channel and doc item
        navigation.selectChannelByPath('guides/intro');
        navigation.selectDocItem('guides/intro');
        spectator.detectChanges();

        expect(view.channel()?.path).toBe('guides');
        expect(view.sidebarMenus()).toHaveLength(1);
        expect(view.docItem()?.id).toBe('intro');
        expect(view.componentDocItem()).toBeNull();
        expect(spectator.query('.doc-title')?.textContent).toBe('Intro');
        expect(spectator.query('.sidebar-count')?.textContent).toBe('1');

        // Select a component doc item
        navigation.selectChannelByPath('components/button');
        navigation.selectDocItem('components/button');
        spectator.detectChanges();

        expect(view.componentDocItem()?.id).toBe('button');
        expect(view.componentDocItem()?.importSpecifier).toBe('alib/button');

        // Appearance, locale, theme, themeConfig, and sidebar actions
        view.setAppearance(DocgeniAppearance.dark);
        spectator.detectChanges();
        expect(view.appearance()).toBe(DocgeniAppearance.dark);
        expect(view.isDark()).toBe(true);
        expect(spectator.query('.dark')?.textContent).toBe('true');

        location.go('/guides/intro');
        view.setLocale('en-us');
        spectator.detectChanges();
        expect(view.locale()).toBe('en-us');
        expect(view.isDefaultLocale()).toBe(false);
        expect(location.path()).toBe('/en-us/guides/intro');
        expect(reloadSpy).toHaveBeenCalledTimes(1);
        expect(spectator.query('.locale')?.textContent).toBe('en-us');
        expect(spectator.query('.default-locale')?.textContent).toBe('false');

        view.setTheme('vue');
        spectator.detectChanges();
        expect(view.theme()).toBe('vue');
        expect(spectator.query('.theme-name')?.textContent).toBe('vue');
        expect(document.body.classList.contains('dg-theme-vue')).toBe(true);

        view.setThemeConfig({
            layout: 'sidebar',
            nav: { channel: false, action: false },
            search: { disable: true },
            footer: '<p>Custom Footer</p>',
        });
        spectator.detectChanges();
        expect(view.themeConfig().layout).toBe('sidebar');
        expect(view.layout()).toBe('sidebar');
        expect(view.channelNav()).toBe(false);
        expect(view.actionNav()).toBe(false);
        expect(view.searchEnabled()).toBe(false);
        expect(view.footerHtml()).toBe('<p>Custom Footer</p>');
        expect(spectator.query('.layout')?.textContent).toBe('sidebar');
        expect(spectator.query('.channel-nav')?.textContent).toBe('false');
        expect(spectator.query('.action-nav')?.textContent).toBe('false');
        expect(spectator.query('.search-enabled')?.textContent).toBe('false');
        expect(spectator.query('.footer-html')?.textContent).toBe('<p>Custom Footer</p>');
        // Switching off channelNav reactively switches sidebarMenus to full navs
        expect(view.sidebarMenus()).toHaveLength(2);
        expect(spectator.query('.sidebar-count')?.textContent).toBe('2');

        view.toggleSidebar();
        expect(view.showSidebar()).toBe(true);
        view.closeSidebar();
        expect(view.showSidebar()).toBe(false);

        // TOC state & scroll helper
        expect(view.tocLinks()).toEqual([]);
        expect(view.hasContentToc()).toBe(false);
        view.scrollToAnchor('overview');
        expect(scrollSpy).toHaveBeenCalledWith('overview');
        expect(toc).toBeTruthy();

        // Singleton store across injection calls
        const secondRef = TestBed.runInInjectionContext(() => injectViewContext());
        expect(secondRef).toBe(view);
    });
});
