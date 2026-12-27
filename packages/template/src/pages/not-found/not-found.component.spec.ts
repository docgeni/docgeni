import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { DocgeniSiteConfig } from '../../interfaces/config';
import { Root } from '../root/root.component';
import { CONFIG_TOKEN, GlobalContext } from '../../services/global-context';
import { RouterResetService } from '../../services/router-reset.service';
import { NotFound } from './not-found.component';

describe('#not-found', () => {
    let responseInit: ResponseInit;
    let spectator: Spectator<NotFound>;

    const createComponent = createComponentFactory({
        component: NotFound,
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    title: 'Docgeni',
                    mode: 'full',
                    defaultLocale: 'zh-cn',
                    locales: [{ key: 'zh-cn', name: '中文' }],
                },
            },
            provideRouter([{ path: '**', component: NotFound }]),
            {
                provide: RESPONSE_INIT,
                useFactory: () => responseInit,
            },
        ],
    });

    beforeEach(() => {
        window.localStorage.removeItem('docgeni-locale');
        responseInit = { status: 200 };
    });

    afterEach(() => {
        window.localStorage.removeItem('docgeni-locale');
    });

    it('should render 404 page and set document title', () => {
        spectator = createComponent();
        expect(spectator.element.querySelector('.dg-not-found-code')?.textContent?.trim()).toEqual('404');
        expect(spectator.element.querySelector('.dg-not-found-title')?.textContent?.trim()).toEqual('页面不存在');
        expect(spectator.inject(Title).getTitle()).toEqual('404 - Docgeni');
        expect(spectator.component.homeLink).toEqual(['/']);
    });

    it('should set response status to 404 during server-side rendering', () => {
        spectator = createComponent();
        expect(responseInit.status).toEqual(404);
    });

    it('should link back to locale home when active locale is not default', () => {
        window.localStorage.setItem('docgeni-locale', 'en-us');
        const enSpectator = createComponent({
            providers: [
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        mode: 'full',
                        defaultLocale: 'zh-cn',
                        locales: [
                            { key: 'zh-cn', name: '中文' },
                            { key: 'en-us', name: 'English' },
                        ],
                    },
                },
            ],
        });

        expect(enSpectator.component.homeLink).toEqual(['/', 'en-us']);
        expect(enSpectator.element.querySelector('.dg-not-found-title')?.textContent?.trim()).toEqual('Page not found');
    });
});

describe('#not-found in layout', () => {
    async function mountNotFoundInLayout(config: DocgeniSiteConfig, targetUrl = '/does-not-exist') {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                {
                    provide: CONFIG_TOKEN,
                    useValue: config,
                },
            ],
        });

        const global = TestBed.inject(GlobalContext);
        global.navs = [
            {
                id: 'guides',
                path: 'guides',
                title: 'Guides',
                items: [
                    {
                        id: 'guides/intro',
                        path: 'guides/intro',
                        channelPath: 'guides',
                        title: 'Introduction',
                    },
                ],
            },
        ];
        global.docItems = [
            {
                id: 'guides/intro',
                path: 'guides/intro',
                channelPath: 'guides',
                title: 'Introduction',
            },
        ];
        global.homeMeta = {
            title: 'Docgeni',
            hero: {
                title: 'Docgeni',
                description: '',
                banner: '',
                actions: [],
            },
            features: [],
            contentPath: '',
        };

        const routerReset = TestBed.inject(RouterResetService);
        routerReset.resetRoutes();

        const fixture = TestBed.createComponent(Root);
        const router = TestBed.inject(Router);
        await router.navigateByUrl(targetUrl);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    }

    const baseThemeConfig = {
        toc: 'content' as const,
        search: { disable: true, provider: 'local' as const },
    };

    it('should keep top navbar visible and render 404 in content area for site layout', async () => {
        const fixture = await mountNotFoundInLayout({
            title: 'Docgeni',
            mode: 'full',
            defaultLocale: 'zh-cn',
            locales: [{ key: 'zh-cn', name: '中文' }],
            themeConfig: {
                ...baseThemeConfig,
                layout: 'site',
                nav: { channel: true, action: true },
            },
        });

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('dg-navbar')).toBeTruthy();
        expect(host.querySelector('dg-sidebar')).toBeFalsy();
        expect(host.querySelector('dg-layout dg-not-found')).toBeTruthy();
        expect(host.querySelector('.dg-not-found-code')?.textContent?.trim()).toEqual('404');
    });

    it('should keep top navbar visible even when site layout has channel and action nav disabled', async () => {
        const fixture = await mountNotFoundInLayout({
            title: 'Docgeni',
            mode: 'full',
            defaultLocale: 'zh-cn',
            locales: [{ key: 'zh-cn', name: '中文' }],
            themeConfig: {
                ...baseThemeConfig,
                layout: 'site',
                nav: { channel: false, action: false },
            },
        });

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('dg-navbar')).toBeTruthy();
        expect(host.querySelector('dg-layout dg-not-found')).toBeTruthy();
    });

    it('should keep left sidebar visible and render 404 inside body content area for sidebar layout', async () => {
        const fixture = await mountNotFoundInLayout({
            title: 'Docgeni',
            mode: 'lite',
            defaultLocale: 'zh-cn',
            locales: [{ key: 'zh-cn', name: '中文' }],
            themeConfig: {
                ...baseThemeConfig,
                layout: 'sidebar',
                nav: { channel: false, action: false },
            },
        });

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('dg-sidebar')).toBeTruthy();
        expect(host.querySelector('dg-navbar')).toBeFalsy();
        expect(host.querySelector('.dg-body-scroll dg-not-found')).toBeTruthy();
        expect(host.querySelectorAll('dg-sidebar .menu-item, dg-sidebar .menu-group').length).toBeGreaterThan(0);
    });

    it('should fall back to full nav menus in left sidebar when sidebar layout with channel nav hits 404', async () => {
        const fixture = await mountNotFoundInLayout({
            title: 'Docgeni',
            mode: 'full',
            defaultLocale: 'zh-cn',
            locales: [{ key: 'zh-cn', name: '中文' }],
            themeConfig: {
                ...baseThemeConfig,
                layout: 'sidebar',
                nav: { channel: true, action: true },
            },
        });

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('dg-sidebar')).toBeTruthy();
        expect(host.querySelector('dg-navbar')).toBeTruthy();
        expect(host.querySelector('.dg-body-scroll dg-not-found')).toBeTruthy();
        expect(host.querySelectorAll('dg-sidebar .menu-group, dg-sidebar .menu-item').length).toBeGreaterThan(0);
    });
});
