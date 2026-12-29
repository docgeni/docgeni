import { DOCUMENT, Location } from '@angular/common';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { DocgeniSiteConfig } from '../interfaces/config';
import { CONFIG_TOKEN } from './global-context';
import { PageTitleService } from './page-title.service';

describe('PageTitleService', () => {
    function createService(config: Partial<DocgeniSiteConfig>, url?: string) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                PageTitleService,
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        description: '',
                        defaultLocale: 'zh-cn',
                        locales: [
                            { key: 'zh-cn', name: '中文' },
                            { key: 'en-us', name: 'English' },
                        ],
                        ...config,
                    },
                },
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ],
        });
        if (url) {
            TestBed.inject(Location).go(url);
        }
        return {
            service: TestBed.inject(PageTitleService),
            title: TestBed.inject(Title),
            meta: TestBed.inject(Meta),
            document: TestBed.inject(DOCUMENT),
        };
    }

    afterEach(() => {
        document.head
            .querySelectorAll("meta[name='description'], meta[property^='og:'], link[rel='canonical']")
            .forEach((element) => element.remove());
        document.title = '';
    });

    it('should set title template, description, canonical link and Open Graph tags', () => {
        const { service, title, meta, document } = createService({
            title: 'Docgeni',
            description: 'Site description',
            siteUrl: 'https://example.com',
            baseHref: '/docs/',
        });

        service.setPage({
            title: 'Intro',
            description: 'Page description',
            path: 'guides/intro',
            type: 'article',
        });

        expect(title.getTitle()).toBe('Intro - Docgeni');
        expect(meta.getTag("name='description'")?.content).toBe('Page description');
        expect(meta.getTag("property='og:title'")?.content).toBe('Intro - Docgeni');
        expect(meta.getTag("property='og:description'")?.content).toBe('Page description');
        expect(meta.getTag("property='og:type'")?.content).toBe('article');
        expect(meta.getTag("property='og:site_name'")?.content).toBe('Docgeni');
        expect(meta.getTag("property='og:url'")?.content).toBe('https://example.com/docs/guides/intro');
        expect(document.head.querySelector("link[rel='canonical']")?.getAttribute('href')).toBe('https://example.com/docs/guides/intro');
    });

    it('should support custom title template and disabled title template', () => {
        const custom = createService({
            title: 'Docgeni',
            siteUrl: 'https://example.com',
            titleTemplate: ':title | :siteTitle',
        });
        custom.service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(custom.title.getTitle()).toBe('Intro | Docgeni');

        const disabled = createService({
            title: 'Docgeni',
            siteUrl: 'https://example.com',
            titleTemplate: false,
        });
        disabled.service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(disabled.title.getTitle()).toBe('Intro');
    });

    it('should fall back to site description and remove meta tags when description is cleared', () => {
        const { service, meta } = createService({
            title: 'Docgeni',
            description: 'Site description',
            siteUrl: 'https://example.com',
        });

        service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(meta.getTag("name='description'")?.content).toBe('Site description');
        expect(meta.getTag("property='og:description'")?.content).toBe('Site description');

        const withoutDescription = createService({
            title: 'Docgeni',
            description: '',
            siteUrl: 'https://example.com',
        });
        withoutDescription.service.setPage({ title: 'Intro', description: 'Page description', path: 'guides/intro' });
        expect(withoutDescription.meta.getTag("name='description'")?.content).toBe('Page description');
        withoutDescription.service.setPage({ title: 'Next', path: 'guides/next' });
        expect(withoutDescription.meta.getTag("name='description'")).toBeNull();
        expect(withoutDescription.meta.getTag("property='og:description'")).toBeNull();
    });

    it('should include locale prefix and root path in canonical URL', () => {
        const localized = createService(
            {
                title: 'Docgeni',
                siteUrl: 'https://example.com/',
                baseHref: '/docs/',
                defaultLocale: 'zh-cn',
            },
            '/en-us/guides/intro',
        );
        localized.service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(localized.meta.getTag("property='og:url'")?.content).toBe('https://example.com/docs/en-us/guides/intro');

        const home = createService({
            title: 'Docgeni',
            siteUrl: 'https://example.com',
            baseHref: '/docs/',
        });
        home.service.setPage({ title: 'Home', path: '' });
        expect(home.meta.getTag("property='og:url'")?.content).toBe('https://example.com/docs/');
        expect(home.document.head.querySelector("link[rel='canonical']")?.getAttribute('href')).toBe('https://example.com/docs/');
    });

    it('should use locale-level title, description and titleTemplate', () => {
        const { service, title, meta } = createService(
            {
                title: 'Docgeni',
                description: 'Root description',
                titleTemplate: ':title - :siteTitle',
                siteUrl: 'https://example.com',
                locales: [
                    { key: 'zh-cn', name: '中文', title: '文档站', description: '中文描述' },
                    {
                        key: 'en-us',
                        name: 'English',
                        title: 'Docs',
                        description: 'English description',
                        titleTemplate: ':title | :siteTitle',
                    },
                ] as any,
            },
            '/en-us/guides/intro',
        );

        service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(title.getTitle()).toBe('Intro | Docs');
        expect(meta.getTag("name='description'")?.content).toBe('English description');
    });

    it('should remove canonical and og:url for pages without a route path', () => {
        const { service, meta, document } = createService({
            title: 'Docgeni',
            siteUrl: 'https://example.com',
        });

        service.setPage({ title: 'Intro', path: 'guides/intro' });
        expect(meta.getTag("property='og:url'")).toBeTruthy();
        expect(document.head.querySelector("link[rel='canonical']")).toBeTruthy();

        service.setPage({ title: '404' });
        expect(meta.getTag("property='og:url'")).toBeNull();
        expect(document.head.querySelector("link[rel='canonical']")).toBeNull();
    });
});
