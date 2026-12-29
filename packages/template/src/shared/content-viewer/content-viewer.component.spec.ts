import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { LocationStrategy } from '@angular/common';
import { provideRouter, Router } from '@angular/router';
import { createComponentFactory, createHostFactory, Spectator, SpectatorHost, createHttpFactory } from '@ngneat/spectator';
import { ContentViewer } from './content-viewer.component';
import { DocgeniBuiltInComponent } from '../../built-in/built-in-component';
import { Component, input } from '@angular/core';
import { setBuiltInComponents } from '../../built-in/built-in-components';
import { CONFIG_TOKEN } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { TocService } from '../../services/toc.service';
import { NavigationItem } from '../../interfaces/public-api';

@Component({
    selector: 'my-label',
    template: 'my-label <ng-content></ng-content>',
})
class MyLabel extends DocgeniBuiltInComponent {
    readonly type = input.required<string>();
}

setBuiltInComponents([
    {
        selector: 'my-label',
        component: MyLabel,
    },
]);

describe('#content-viewer', () => {
    let spectator: Spectator<ContentViewer>;
    const createComponent = createComponentFactory({
        component: ContentViewer,
        imports: [MyLabel],
        providers: [
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    defaultLocale: 'zh-cn',
                },
            },
            provideHttpClient(withXhr(), withInterceptorsFromDi()),
            provideHttpClientTesting(),
            provideRouter([]),
        ],
    });

    beforeEach(() => {
        spectator = createComponent();
    });

    it('should display content fetch content success by url', () => {
        const url = '/test';
        const httpTestingController = spectator.inject(HttpTestingController);
        spectator.setInput('url', url);
        const req = httpTestingController.expectOne(url);
        expect(req.request.method).toEqual('GET');
        expect(req.request.responseType).toEqual('text');
        req.flush('<div>content</div>');
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<div>content</div>');
    });

    it('should emit contentRendered when fetch content success by url', async () => {
        vi.useFakeTimers();
        const url = '/test';
        const httpTestingController = spectator.inject(HttpTestingController);
        spectator.setInput('url', url);
        const contentRenderedSpy = vi.fn().mockName('contentRendered spy');
        spectator.output('contentRendered').subscribe(contentRenderedSpy);
        const req = httpTestingController.expectOne(url);
        expect(req.request.method).toEqual('GET');
        expect(req.request.responseType).toEqual('text');
        req.flush('<div>content</div>');
        await vi.runAllTimersAsync();
        httpTestingController.verify();
        expect(contentRenderedSpy).toHaveBeenCalled();
        expect(contentRenderedSpy).toHaveBeenCalledWith(spectator.element);
        vi.useRealTimers();
    });

    it('should display error content fetch content fail', () => {
        const url = '/test';
        const httpTestingController = spectator.inject(HttpTestingController);
        spectator.setInput('url', url);
        const req = httpTestingController.expectOne(url);
        expect(req.request.method).toEqual('GET');
        expect(req.request.responseType).toEqual('text');
        const error = new Error(`fetch url ${url} fail`);
        req.error(new ErrorEvent('request', { error: error }), {
            statusText: "remote content can't been load",
        });
        httpTestingController.verify();
        expect(spectator.element.textContent).toEqual(`Failed to load document: /test. Error: remote content can't been load`);
    });

    it('should render built-in component success', async () => {
        const url = '/test';
        const httpTestingController = spectator.inject(HttpTestingController);
        spectator.setInput('url', url);
        const req = httpTestingController.expectOne(url);
        expect(req.request.method).toEqual('GET');
        req.flush('<div><my-label type="primary">label1</my-label></div>');
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<div><my-label type="primary">my-label label1</my-label></div>');
    });

    it('should render inline content without fetching', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        spectator.setInput('content', '<div>inline content</div>');
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<div>inline content</div>');
    });

    it('should point heading clicks at the current page anchor', async () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const locationStrategy = spectator.inject(LocationStrategy);
        const router = spectator.inject(Router);
        vi.spyOn(locationStrategy, 'path').mockReturnValue('/guides/basic/markdown');
        const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        spectator.setInput('content', '<h2 id="标题" class="docs-header-link">标题</h2>');
        spectator.detectChanges();
        httpTestingController.verify();

        const link = spectator.element.querySelector('h2 a.header-link') as HTMLAnchorElement;
        expect(spectator.element.innerHTML).toContain('header-link');
        expect(link).toBeTruthy();
        expect(link.getAttribute('href')).toEqual('/guides/basic/markdown#标题');
        expect(link.getAttribute('href')).not.toEqual('#标题');

        link.click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/guides/basic/markdown#标题');
    });

    it('should keep nested heading links and still jump from the heading text', async () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const locationStrategy = spectator.inject(LocationStrategy);
        const router = spectator.inject(Router);
        vi.spyOn(locationStrategy, 'path').mockReturnValue('/guides/intro');
        const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        spectator.setInput(
            'content',
            '<h2 id="heading1-link" class="docs-header-link">heading1 <a href="https://example.com">Link</a></h2>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const heading = spectator.element.querySelector('h2') as HTMLElement;
        expect(heading.querySelector('a.header-link')).toBeNull();
        heading.click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/guides/intro#heading1-link');

        navigateSpy.mockClear();
        const nestedLink = heading.querySelector('a') as HTMLAnchorElement;
        nestedLink.addEventListener('click', (event) => event.preventDefault());
        nestedLink.click();
        await Promise.resolve();
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should keep openapi heading meta as a direct flex sibling of the header link', async () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const locationStrategy = spectator.inject(LocationStrategy);
        const router = spectator.inject(Router);
        vi.spyOn(locationStrategy, 'path').mockReturnValue('/api/operations/createUser');
        const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        spectator.setInput(
            'content',
            '<h2 id="request-body" class="dg-openapi-heading dg-openapi-heading-with-meta"><span>请求体<span class="dg-openapi-required-star">*</span></span><span class="dg-openapi-heading-meta"><code class="dg-openapi-media-type-name">application/json</code></span></h2>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const heading = spectator.element.querySelector('#request-body') as HTMLElement;
        const directChildren = Array.from(heading.children);
        expect(directChildren.length).toBe(2);
        expect(directChildren[0].tagName).toBe('A');
        expect(directChildren[0].classList.contains('header-link')).toBe(true);
        expect(directChildren[0].getAttribute('href')).toBe('/api/operations/createUser#request-body');
        expect(directChildren[0].textContent).toBe('请求体*');
        expect(directChildren[1].classList.contains('dg-openapi-heading-meta')).toBe(true);
        expect(directChildren[1].textContent).toBe('application/json');

        (directChildren[0] as HTMLAnchorElement).click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/api/operations/createUser#request-body');

        navigateSpy.mockClear();
        const mediaTypeCode = heading.querySelector('.dg-openapi-media-type-name') as HTMLElement;
        mediaTypeCode.click();
        await Promise.resolve();
        expect(navigateSpy).not.toHaveBeenCalled();

        heading.click();
        await Promise.resolve();
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should mark angular shell commands and flags without changing the copied text', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        document.body.classList.add('dg-theme-angular');

        spectator.setInput(
            'content',
            '<pre class="language-bash"><code class="language-bash"><div><span class="token function">npm</span> <span class="token function">install</span> -D @docgeni/cli\nyarn add -D @docgeni/cli</div></code></pre>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const pre = spectator.element.querySelector('pre') as HTMLElement;
        const code = spectator.element.querySelector('code') as HTMLElement;
        const commands = Array.from(spectator.element.querySelectorAll('.dg-shell-command')).map((item) => item.textContent);
        const flags = Array.from(spectator.element.querySelectorAll('.dg-shell-flag')).map((item) => item.textContent);

        expect(pre.classList.contains('dg-shell')).toBe(true);
        expect(code.querySelector(':scope > div > .dg-code-line')).toBeTruthy();
        expect(spectator.element.querySelectorAll('.dg-code-line').length).toBe(2);
        expect(spectator.element.querySelectorAll('.dg-shell-prompt').length).toBe(2);
        expect(commands).toEqual(['npm', 'yarn']);
        expect(flags).toEqual(['-D', '-D']);
        expect(code.textContent).toBe('npm install -D @docgeni/cli\nyarn add -D @docgeni/cli');

        document.body.classList.remove('dg-theme-angular');
    });

    it('should not add a second shell prompt to comments, existing prompts, or command output', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        document.body.classList.add('dg-theme-angular');

        spectator.setInput(
            'content',
            '<pre class="language-bash"><code class="language-bash"><div>$ npx @docgeni/cli init\n# or\nnode -v\n24.15.0\ncurl https://example.com \\\n  -H accept</div></code></pre>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const prompts = Array.from(spectator.element.querySelectorAll('.dg-shell-prompt')).map((item) => item.textContent);
        const commands = Array.from(spectator.element.querySelectorAll('.dg-shell-command')).map((item) => item.textContent);

        const output = Array.from(spectator.element.querySelectorAll('.dg-code-line')).find((item) => item.textContent === '24.15.0');
        const flags = Array.from(spectator.element.querySelectorAll('.dg-shell-flag')).map((item) => item.textContent);

        expect(prompts).toEqual(['node -v', 'curl https://example.com \\', '  -H accept']);
        expect(commands).toEqual(['npx', 'node', 'curl']);
        expect(output?.querySelector('.dg-shell-command')).toBeNull();
        expect(flags).toContain('-H');
        expect(spectator.element.querySelector('code')?.textContent).toBe(
            '$ npx @docgeni/cli init\n# or\nnode -v\n24.15.0\ncurl https://example.com \\\n  -H accept',
        );

        document.body.classList.remove('dg-theme-angular');
    });

    it('should preserve code line marks and line numbers when rendering content', () => {
        const content =
            '<pre class="language-ts dg-code-has-line-marks dg-code-focus dg-code-line-numbers"><code class="language-ts">' +
            '<div class="dg-code-focus" style="--dg-code-line-digits: 2">' +
            '<span class="dg-code-line dg-code-line-focus dg-code-line-highlighted" data-dg-line="10">a</span>\n' +
            '<span class="dg-code-line dg-code-line-remove" data-dg-line="11">b</span>' +
            '</div></code></pre>';
        spectator.setInput('content', content);
        spectator.detectChanges();

        expect(spectator.element.innerHTML).toBe(content);
        expect(spectator.element.querySelector('code')?.textContent).toBe('a\nb');
    });

    it('should keep code line marks and line numbers when decorating angular shell code', () => {
        document.body.classList.add('dg-theme-angular');

        spectator.setInput(
            'content',
            '<pre class="language-bash dg-code-has-line-marks dg-code-line-numbers"><code class="language-bash">' +
                '<div style="--dg-code-line-digits: 2">' +
                '<span class="dg-code-line dg-code-line-add" data-dg-line="1">npm install -D @docgeni/cli</span>\n' +
                '<span class="dg-code-line" data-dg-line="2">yarn add docgeni</span>' +
                '</div></code></pre>',
        );
        spectator.detectChanges();

        const lines = Array.from(spectator.element.querySelectorAll('.dg-code-line'));
        expect(lines.map((line) => line.getAttribute('data-dg-line'))).toEqual(['1', '2']);
        expect(lines[0].classList.contains('dg-code-line-add')).toBe(true);
        expect(spectator.element.querySelectorAll('.dg-shell-command').length).toBe(2);
        expect(spectator.element.querySelector('code')?.textContent).toBe('npm install -D @docgeni/cli\nyarn add docgeni');

        document.body.classList.remove('dg-theme-angular');
    });

    it('should leave shell markup unchanged for the default theme', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        document.body.classList.remove('dg-theme-angular');

        spectator.setInput(
            'content',
            '<pre class="language-bash"><code class="language-bash"><div><span class="token function">npm</span> install -D @docgeni/cli</div></code></pre>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const pre = spectator.element.querySelector('pre') as HTMLElement;
        expect(pre.classList.contains('dg-shell')).toBe(false);
        expect(spectator.element.querySelector('.dg-code-line')).toBeNull();
        expect(spectator.element.querySelector('.dg-shell-command')).toBeNull();
    });

    it('should navigate internal content links with router and ignore external or asset links', async () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const router = spectator.inject(Router);
        const locationStrategy = spectator.inject(LocationStrategy);
        vi.spyOn(locationStrategy, 'path').mockReturnValue('/guides/intro');
        vi.spyOn(locationStrategy, 'getBaseHref').mockReturnValue('/');
        const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        spectator.setInput(
            'content',
            '<a href="/guides/basic/markdown">Markdown</a>' +
                '<a href="#local-anchor">Anchor</a>' +
                '<a href="https://example.com/book" target="_blank">External</a>' +
                '<a href="/assets/files/guide.pdf">PDF</a>',
        );
        spectator.detectChanges();
        httpTestingController.verify();

        const links = Array.from(spectator.element.querySelectorAll('a'));
        links[0].click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/guides/basic/markdown');

        navigateSpy.mockClear();
        links[1].click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/guides/intro#local-anchor');

        navigateSpy.mockClear();
        links[2].click();
        links[3].click();
        await Promise.resolve();
        expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should strip baseHref when navigating internal content links', async () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const router = spectator.inject(Router);
        const locationStrategy = spectator.inject(LocationStrategy);
        vi.spyOn(locationStrategy, 'getBaseHref').mockReturnValue('/docs/');
        const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        spectator.setInput('content', '<a href="/docs/guides/intro#usage">Intro</a>');
        spectator.detectChanges();
        httpTestingController.verify();

        const link = spectator.element.querySelector('a') as HTMLAnchorElement;
        link.click();
        await Promise.resolve();
        expect(navigateSpy).toHaveBeenCalledWith('/guides/intro#usage');
    });

    it('should render inline content or fetch assets contentPath when passed docItem input', () => {
        const httpTestingController = spectator.inject(HttpTestingController);

        spectator.setInput('docItem', {
            content: '<p>inline docItem html</p>',
            contentPath: 'docs/ignored.html',
        });
        spectator.detectChanges();
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<p>inline docItem html</p>');

        spectator.setInput('docItem', {
            contentPath: 'docs/guides/intro.html',
        });
        spectator.detectChanges();
        const req = httpTestingController.expectOne('assets/content/docs/guides/intro.html');
        req.flush('<p>fetched docItem html</p>');
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<p>fetched docItem html</p>');
    });

    it('should pass tocLevels to TocService when generating the table of contents', async () => {
        vi.useFakeTimers();
        try {
            const httpTestingController = spectator.inject(HttpTestingController);
            const tocService = spectator.inject(TocService);
            const generateTocSpy = vi.spyOn(tocService, 'generateToc').mockImplementation(() => undefined);

            spectator.setInput('content', '<h2 id="overview">Overview</h2><h5 id="detail">Detail</h5>');
            spectator.setInput('tocLevels', [2, 5]);
            spectator.detectChanges();
            await vi.runAllTimersAsync();
            httpTestingController.verify();

            expect(generateTocSpy).toHaveBeenCalledWith(spectator.element, undefined, [2, 5]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('should render active NavigationService docItem automatically when no inputs are provided', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const navigationService = spectator.inject(NavigationService);

        navigationService.docItem.set({
            id: 'intro',
            path: 'guides/intro',
            title: 'Intro',
            content: '<p>active route content</p>',
        } as NavigationItem);
        spectator.detectChanges();
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<p>active route content</p>');

        navigationService.docItem.set({
            id: 'guide-2',
            path: 'guides/next',
            title: 'Next',
            contentPath: 'docs/guides/next.html',
        } as NavigationItem);
        spectator.detectChanges();
        const req = httpTestingController.expectOne('assets/content/docs/guides/next.html');
        req.flush('<p>active route fetched</p>');
        httpTestingController.verify();
        expect(spectator.element.innerHTML).toEqual('<p>active route fetched</p>');
    });
});
