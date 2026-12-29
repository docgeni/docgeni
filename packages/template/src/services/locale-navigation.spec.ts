import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router, RouterOutlet } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { NavigationItem } from '../interfaces';
import { THEME_LAYOUT, THEME_OUTLETS } from '../theme/theme';
import { CONFIG_TOKEN, GlobalContext } from './global-context';
import { NavigationService } from './navigation.service';
import { RouterResetService } from './router-reset.service';
import { SearchService } from './search.service';

@Component({ selector: 'test-layout', template: '<router-outlet />', imports: [RouterOutlet] })
class TestLayout {}

@Component({ selector: 'test-home', template: 'home' })
class TestHome {}

@Component({ selector: 'test-root', template: '<router-outlet />', imports: [RouterOutlet] })
class TestRoot {}

function createNavs(locale: string, path: string): NavigationItem[] {
    return [
        {
            id: 'guides',
            path: 'guides',
            title: locale,
            items: [{ id: path, path, channelPath: 'guides', title: `${locale} ${path}` }],
        },
    ];
}

describe('locale navigation', () => {
    let global: GlobalContext;
    let router: Router;
    let service: RouterResetService;
    let http: HttpTestingController;

    const homeMeta = { title: 'Home', hero: { title: '', description: '', banner: '', actions: [] }, features: [], contentPath: '' };

    function respond(locale: string, path = `guides/${locale}`) {
        http.expectOne(`assets/content/navigations-${locale}.json?t=1`).flush({ navs: createNavs(locale, path), docs: [], homeMeta });
    }

    function historyState() {
        return TestBed.inject(Location).getState() as Record<string, unknown>;
    }

    function waitForNavigationEnd() {
        return firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    }

    async function bootstrap(history?: Record<string, unknown>) {
        window.localStorage.setItem('docgeni-locale', 'zh-cn');
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        mode: 'full',
                        defaultLocale: 'zh-cn',
                        locales: [
                            { key: 'zh-cn', name: '中文' },
                            { key: 'en-us', name: 'English', title: 'Docs' },
                        ],
                    },
                },
                { provide: THEME_LAYOUT, useValue: TestLayout },
                { provide: THEME_OUTLETS, useValue: { home: TestHome } },
            ],
        });
        TestBed.inject(Location).go('/', '', history);
        global = TestBed.inject(GlobalContext);
        vi.spyOn(global, 'getNowTimestamp').mockReturnValue(1);
        vi.spyOn(global, 'reloadPage').mockImplementation(() => undefined);
        global.applyLocaleNavigation('zh-cn', {
            navs: createNavs('zh-cn', 'guides/zh-cn'),
            docItems: [],
            homeMeta,
        });
        global.docItems = global.sortDocItems(global.navs);
        http = TestBed.inject(HttpTestingController);
        router = TestBed.inject(Router);
        service = TestBed.inject(RouterResetService);
        service.resetRoutes();
        service.enableLocaleNavigation();
        const fixture = TestBed.createComponent(TestRoot);
        if (history) {
            const ended = waitForNavigationEnd();
            router.initialNavigation();
            await ended;
        } else {
            await router.navigateByUrl('/');
        }
        fixture.detectChanges();
    }

    beforeEach(() => bootstrap());

    afterEach(() => {
        window.localStorage.removeItem('docgeni-locale');
    });

    it('should switch locale and rebuild routes without reloading the page', async () => {
        const searchReset = vi.spyOn(TestBed.inject(SearchService), 'reset');
        const routesBefore = router.config.length;
        const ended = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));

        expect(global.switchLocale('en-us')).toBe('/en-us');
        expect(global.locale).toBe('zh-cn');
        respond('en-us');
        await ended;

        expect(router.url).toBe('/en-us');
        expect(global.locale).toBe('en-us');
        expect(global.config.title).toBe('Docs');
        expect(global.docItems[0].path).toBe('guides/en-us');
        expect(router.config.length).toBe(routesBefore);
        const children = router.config[0].children!.map((route) => route.path);
        expect(children).toContain('guides/en-us');
        expect(children).not.toContain('guides/zh-cn');
        expect(searchReset).toHaveBeenCalled();
        expect(global.reloadPage).not.toHaveBeenCalled();
        expect(document.documentElement.getAttribute('lang')).toBe('en-us');
    });

    it('should follow locale prefixes found during navigation', async () => {
        const navigation = router.navigateByUrl('/en-us');
        await vi.waitFor(() => respond('en-us'));
        await navigation;
        expect(global.locale).toBe('en-us');
        expect(router.url).toBe('/en-us');

        await router.navigateByUrl('/');
        expect(global.locale).toBe('en-us');
        http.verify();
    });

    it('should restore the locale of a history entry on popstate', async () => {
        const switching = service.navigateToLocale('en-us', '/en-us');
        respond('en-us');
        await switching;

        router.setUpLocationChangeListener();
        const ended = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
        TestBed.inject(Location).back();
        await vi.waitFor(() => respond('zh-cn'));
        await ended;

        expect(global.locale).toBe('zh-cn');
        expect(router.url).toBe('/');
        expect(TestBed.inject(NavigationService).channel()).toBeNull();
    });

    it('should keep the current locale when loading fails', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const switching = service.navigateToLocale('en-us', '/en-us');
        http.expectOne('assets/content/navigations-en-us.json?t=1').flush(null, { status: 404, statusText: 'Not Found' });
        expect(await switching).toBe(false);
        expect(global.locale).toBe('zh-cn');
        error.mockRestore();
    });

    it('should cancel navigation to another locale prefix when loading fails', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        await router.navigateByUrl('/?page=2#top');
        const activePage = router.routerState.root.firstChild!.firstChild!.component;
        const navigation = router.navigateByUrl('/en-us');
        await vi.waitFor(() =>
            http.expectOne('assets/content/navigations-en-us.json?t=1').flush(null, { status: 404, statusText: 'Not Found' }),
        );

        expect(await navigation).toBe(false);
        expect(global.locale).toBe('zh-cn');
        expect(router.url).toBe('/?page=2#top');
        expect(TestBed.inject(Location).path(true)).toBe('?page=2#top');
        expect(router.routerState.root.firstChild!.firstChild!.component).toBe(activePage);
        expect(historyState()['docgeniLocale']).toBe('zh-cn');
        http.verify();
        error.mockRestore();
    });

    it('should restore the locale stored in a history entry created before a reload', async () => {
        const currentEntry = historyState();
        const switching = service.navigateToLocale('en-us', '/?page=1');
        respond('en-us');
        await switching;
        expect(historyState()['docgeniLocale']).toBe('en-us');
        // Collide with the first navigation id of the reloaded session
        const previousSessionEntry = { ...historyState(), navigationId: 1 };
        TestBed.resetTestingModule();

        await bootstrap(currentEntry);
        expect(global.locale).toBe('zh-cn');
        expect(historyState()['navigationId']).toBe(1);

        const location = TestBed.inject(Location);
        location.replaceState('/', '', previousSessionEntry);
        await router.navigateByUrl('/?page=2');
        expect(historyState()['docgeniLocale']).toBe('zh-cn');

        const ended = waitForNavigationEnd();
        location.back();
        await vi.waitFor(() => respond('en-us'));
        await ended;

        expect(global.locale).toBe('en-us');
        expect(router.url).toBe('/');
        expect(historyState()['docgeniLocale']).toBe('en-us');
    });

    it('should keep existing history state and ignore unknown stored locales', async () => {
        await router.navigateByUrl('/?page=2#top', { state: { from: 'test' } });
        expect(historyState()).toMatchObject({ from: 'test', docgeniLocale: 'zh-cn' });
        expect(TestBed.inject(Location).path(true)).toBe('?page=2#top');

        const location = TestBed.inject(Location);
        location.replaceState('/?page=2#top', '', { ...historyState(), docgeniLocale: 'removed' });
        await router.navigateByUrl('/');
        router.setUpLocationChangeListener();
        const ended = waitForNavigationEnd();
        location.back();
        await ended;

        expect(global.locale).toBe('zh-cn');
        expect(historyState()['docgeniLocale']).toBe('zh-cn');
        http.verify();
    });
});
