import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CONFIG_TOKEN, GlobalContext } from './global-context';
import { getHeadingText, TocService } from './toc.service';

describe('getHeadingText', () => {
    it('should remove heading anchor text from toc name', () => {
        const heading = document.createElement('h2');
        heading.innerHTML = '<a class="header-anchor" href="#安装">#</a>安装 <code>npm</code>';

        expect(getHeadingText(heading)).toBe('安装 npm');
    });

    it('should keep heading text without anchor', () => {
        const heading = document.createElement('h2');
        heading.textContent = 'TocLink安装指南';

        expect(getHeadingText(heading)).toBe('安装指南');
    });
});

describe('TocService', () => {
    function createTocService(themeConfig?: Record<string, unknown>) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                TocService,
                GlobalContext,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                        themeConfig,
                    },
                },
            ],
        });
        return TestBed.inject(TocService);
    }

    function createHeadingsContent() {
        const content = document.createElement('div');
        content.innerHTML = [
            '<h1 id="h1">One</h1>',
            '<h2 id="h2">Two</h2>',
            '<h3 id="h3">Three</h3>',
            '<h4 id="h4">Four</h4>',
            '<h5 id="h5">Five</h5>',
            '<h6 id="h6">Six</h6>',
        ].join('');
        return content;
    }

    it('should filter toc links by default levels and explicit levels', async () => {
        const tocService = createTocService();
        const content = createHeadingsContent();

        tocService.generateToc(content, '.non-existent-scroll-container');
        await Promise.resolve();
        expect(tocService.links()?.map((link) => link.id)).toEqual(['h1', 'h2', 'h3', 'h4']);
        expect(tocService.highestLevel).toBe(1);

        tocService.generateToc(content, '.non-existent-scroll-container', [2, 3]);
        await Promise.resolve();
        expect(tocService.links()?.map((link) => link.id)).toEqual(['h2', 'h3']);
        expect(tocService.highestLevel).toBe(2);

        tocService.generateToc(content, '.non-existent-scroll-container', [1, 6]);
        await Promise.resolve();
        expect(tocService.links()?.map((link) => link.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
        tocService.reset();
    });

    it('should use themeConfig.tocLevels when no explicit levels are passed', async () => {
        const tocService = createTocService({ tocLevels: [2, 4] });
        tocService.generateToc(createHeadingsContent(), '.non-existent-scroll-container');
        await Promise.resolve();
        expect(tocService.links()?.map((link) => link.id)).toEqual(['h2', 'h3', 'h4']);
        expect(tocService.highestLevel).toBe(2);
        tocService.reset();
    });

    it('should scroll to headings filtered out by tocLevels', async () => {
        const tocService = createTocService();
        const scrollContainer = document.createElement('div');
        scrollContainer.className = 'dg-scroll-container';
        const content = createHeadingsContent();
        scrollContainer.appendChild(content);
        document.body.appendChild(scrollContainer);
        try {
            const h1 = content.querySelector('#h1') as HTMLElement;
            const h5 = content.querySelector('#h5') as HTMLElement;
            Object.defineProperty(h1, 'offsetTop', { value: 80, configurable: true });
            Object.defineProperty(h5, 'offsetTop', { value: 160, configurable: true });

            tocService.generateToc(content, '.dg-scroll-container', [1, 4]);
            await Promise.resolve();
            expect(tocService.links()?.map((link) => link.id)).toEqual(['h1', 'h2', 'h3', 'h4']);
            tocService.scrollToAnchor('h5');
            expect(scrollContainer.scrollTop).toBe(150);

            tocService.generateToc(content, '.dg-scroll-container', [2, 4]);
            await Promise.resolve();
            tocService.scrollToAnchor('h1');
            expect(scrollContainer.scrollTop).toBe(70);
        } finally {
            scrollContainer.remove();
            tocService.reset();
        }
    });

    it('should apply locale themeConfig.tocLevels over the root configuration', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                TocService,
                GlobalContext,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                        locales: [
                            { key: 'zh-cn', name: '中文' },
                            { key: 'en-us', name: 'English', themeConfig: { tocLevels: [2, 5] } },
                        ],
                        themeConfig: { tocLevels: [1, 4] },
                    },
                },
            ],
        });
        TestBed.inject(Location).go('/en-us/guides/intro');
        const tocService = TestBed.inject(TocService);

        tocService.generateToc(createHeadingsContent(), '.non-existent-scroll-container');
        await Promise.resolve();
        expect(tocService.links()?.map((link) => link.id)).toEqual(['h2', 'h3', 'h4', 'h5']);
        expect(tocService.highestLevel).toBe(2);
        tocService.reset();
    });

    it('should fall back to window when custom layout has no .dg-scroll-container', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                TocService,
                GlobalContext,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                    },
                },
            ],
        });

        const tocService = TestBed.inject(TocService);
        const content = document.createElement('div');
        content.innerHTML = '<h2 id="overview">Overview</h2><h3 id="usage">Usage</h3>';

        tocService.generateToc(content, '.non-existent-scroll-container');
        await Promise.resolve();

        expect(tocService.links()?.map((link) => link.id)).toEqual(['overview', 'usage']);
        expect(tocService.activeLink()?.id).toBe('overview');
        tocService.reset();
    });
});
