import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { CopierService } from '../copier/copier.service';
import { Copy } from '../copy/copy.component';
import { SourceCode } from './source-code.component';

describe('#source-code', () => {
    let spectator: Spectator<SourceCode>;
    const createComponent = createComponentFactory({
        component: SourceCode,
        providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()],
    });

    beforeEach(() => {
        spectator = createComponent();
    });

    it('should update textContent after fetching highlighted code and copy it on click', () => {
        vi.useFakeTimers();
        const url = '/assets/examples/button-basic.html';
        const httpTestingController = spectator.inject(HttpTestingController);
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);

        spectator.setInput('url', url);
        const req = httpTestingController.expectOne(url);
        req.flush('<span class="token tag">&lt;button&gt;</span>Click<span class="token tag">&lt;/button&gt;</span>');
        httpTestingController.verify();
        spectator.detectChanges();

        expect(spectator.component.textContent()).toBe('<button>Click</button>');

        const copyButton = spectator.query('a.dg-copy') as HTMLAnchorElement;
        const copyComponent = spectator.query(Copy)!;
        expect(copyComponent.icon()).toBe('copy');

        spectator.click(copyButton);
        spectator.detectChanges();

        expect(copyText).toHaveBeenCalledWith('<button>Click</button>');
        expect(copyComponent.icon()).toBe('check');

        vi.advanceTimersByTime(2000);
        spectator.detectChanges();
        expect(copyComponent.icon()).toBe('copy');
        vi.useRealTimers();
    });

    it('should update textContent when switching url or rendering inline content', () => {
        const httpTestingController = spectator.inject(HttpTestingController);
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);

        spectator.setInput('url', '/assets/examples/a.html');
        httpTestingController.expectOne('/assets/examples/a.html').flush('<span>first</span>');
        spectator.detectChanges();
        expect(spectator.component.textContent()).toBe('first');

        spectator.setInput('url', '/assets/examples/b.ts');
        httpTestingController.expectOne('/assets/examples/b.ts').flush('<span>const x = 1;</span>');
        httpTestingController.verify();
        spectator.detectChanges();

        spectator.click('a.dg-copy');
        expect(copyText).toHaveBeenCalledWith('const x = 1;');

        spectator.setInput('content', '<span>inline code</span>');
        spectator.detectChanges();
        expect(spectator.component.textContent()).toBe('inline code');
    });

    it('should clear textContent and show error text when fetching fails', () => {
        const url = '/assets/examples/missing.html';
        const httpTestingController = spectator.inject(HttpTestingController);
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        vi.spyOn(console, 'log').mockImplementation(() => {});

        spectator.setInput('url', url);
        const req = httpTestingController.expectOne(url);
        req.error(new ErrorEvent('request'), { statusText: 'Not Found' });
        httpTestingController.verify();
        spectator.detectChanges();

        expect(spectator.component.textContent()).toBe('');
        expect(spectator.query('.dg-source-code-content')?.textContent).toBe(
            'Failed to load document: /assets/examples/missing.html. Error: Not Found',
        );

        spectator.click('a.dg-copy');
        expect(copyText).not.toHaveBeenCalled();
    });
});
