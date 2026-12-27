import { TestBed } from '@angular/core/testing';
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
