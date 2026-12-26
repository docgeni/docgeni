import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { LocationStrategy } from '@angular/common';
import { provideRouter, Router } from '@angular/router';
import { createComponentFactory, createHostFactory, Spectator, SpectatorHost, createHttpFactory } from '@ngneat/spectator';
import { ContentViewerComponent } from './content-viewer.component';
import { DocgeniBuiltInComponent } from '../../built-in/built-in-component';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { setBuiltInComponents } from '../../built-in/built-in-components';
import { CONFIG_TOKEN } from '../../services/global-context';

@Component({
    selector: 'my-label',
    changeDetection: ChangeDetectionStrategy.Eager,
    template: 'my-label <ng-content></ng-content>',
})
class MyLabelComponent extends DocgeniBuiltInComponent {
    readonly type = input.required<string>();
}

setBuiltInComponents([
    {
        selector: 'my-label',
        component: MyLabelComponent,
    },
]);

describe('#content-viewer', () => {
    let spectator: Spectator<ContentViewerComponent>;
    const createComponent = createComponentFactory({
        component: ContentViewerComponent,
        imports: [MyLabelComponent],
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
});
