import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { provideRouter } from '@angular/router';
import { createComponentFactory } from '@ngneat/spectator';
import { ComponentDocItem, NavigationItem } from '../../interfaces/public-api';
import { CONFIG_TOKEN, GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { Sidebar } from '../../shared/sidebar/sidebar.component';
import { ComponentViewer } from '../component-viewer/component-viewer.component';
import { Home } from '../home/home.component';
import { DocPage } from './doc-page.component';

@Component({
    selector: 'test-doc-page-host',
    imports: [DocPage],
    template: `
        <dg-doc-page>
            <div class="slot-top" dgDocTop>top banner</div>
            <div class="slot-before" dgDocBefore>before content</div>
            <div class="slot-after" dgDocAfter>after content</div>
            <div class="slot-bottom" dgDocBottom>comments</div>
        </dg-doc-page>
    `,
})
class TestDocPageHost {}

@Component({
    selector: 'test-home-host',
    imports: [Home],
    template: `
        <dg-home>
            <div class="slot-hero-before" dgHomeHeroBefore>hero before</div>
            <div class="slot-hero-after" dgHomeHeroAfter>hero after</div>
            <div class="slot-features-after" dgHomeFeaturesAfter>features after</div>
        </dg-home>
    `,
})
class TestHomeHost {}

@Component({
    selector: 'test-sidebar-host',
    imports: [Sidebar],
    template: `
        <dg-sidebar>
            <div class="slot-sidebar-before" dgSidebarNavBefore>sidebar top</div>
            <div class="slot-sidebar-after" dgSidebarNavAfter>sidebar bottom</div>
        </dg-sidebar>
    `,
})
class TestSidebarHost {}

@Component({
    selector: 'test-component-viewer-host',
    imports: [ComponentViewer],
    template: `
        <dg-component-viewer>
            <div class="slot-comp-before" dgComponentHeaderBefore>header before</div>
            <div class="slot-comp-after" dgComponentHeaderAfter>header after</div>
            <div class="slot-comp-bottom" dgComponentBottom>comp bottom</div>
        </dg-component-viewer>
    `,
})
class TestComponentViewerHost {}

describe('#theme-slots-and-zero-input-outlets', () => {
    const commonProviders = [
        {
            provide: CONFIG_TOKEN,
            useValue: {
                title: 'Docgeni',
                mode: 'full',
                defaultLocale: 'zh-cn',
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

    const createComponentViewerHost = createComponentFactory({
        component: TestComponentViewerHost,
        providers: commonProviders,
    });

    it('should render DocPage from view context and project doc slots', () => {
        const spectator = createDocPageHost();
        const navigation = spectator.inject(NavigationService);
        const httpTestingController = spectator.inject(HttpTestingController);

        navigation.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Introduction',
            content: '<p>Hello Docgeni</p>',
        } as NavigationItem);
        spectator.detectChanges();
        httpTestingController.verify();

        expect(spectator.query('.dg-doc-content')?.innerHTML).toBe('<p>Hello Docgeni</p>');
        expect(spectator.query('.slot-top')?.textContent).toBe('top banner');
        expect(spectator.query('.slot-before')?.textContent).toBe('before content');
        expect(spectator.query('.slot-after')?.textContent).toBe('after content');
        expect(spectator.query('.slot-bottom')?.textContent).toBe('comments');
    });

    it('should render Home with dg-home host class and project home slots', () => {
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
        expect(spectator.query('.slot-hero-after')?.textContent).toBe('hero after');
        expect(spectator.query('.slot-features-after')?.textContent).toBe('features after');
    });

    it('should render Sidebar without menus input using NavigationService.sidebarMenus and project slots', () => {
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
    });

    it('should render ComponentViewer without docItem input using NavigationService.componentDocItem and project slots', () => {
        const spectator = createComponentViewerHost();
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
        expect(spectator.query('.slot-comp-bottom')?.textContent).toBe('comp bottom');
    });
});
