import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, NgModule } from '@angular/core';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { ExampleLoadResult, ExampleLoader } from '../../services/example-loader';
import { CONFIG_TOKEN } from '../../services/global-context';
import { StackblitzExampleService } from '../../services/stackblitz-example.service';
import { CopierService } from '../copier/copier.service';
import { ExampleViewer } from './example-viewer.component';

@Component({
    selector: 'test-demo-example',
    template: '<div>demo example</div>',
    standalone: false,
})
class TestDemoExample {}

@NgModule({
    declarations: [TestDemoExample],
})
class TestDemoExampleModule {}

describe('#example-viewer', () => {
    let spectator: Spectator<ExampleViewer>;

    const mockExampleResult: ExampleLoadResult = {
        moduleType: TestDemoExampleModule,
        componentType: TestDemoExample,
        example: {
            key: 'demo-basic-example',
            name: 'basic',
            title: 'Basic Example',
            componentName: 'TestDemoExample',
            module: {
                name: 'TestDemoExampleModule',
                importSpecifier: 'alib/button',
            },
            sourceFiles: [
                {
                    name: 'basic.component.ts',
                    highlightedPath: 'basic-component-ts.html',
                },
                {
                    name: 'basic.component.html',
                    highlightedPath: 'basic-component-html.html',
                },
            ],
        },
    };

    const createComponent = createComponentFactory({
        component: ExampleViewer,
        providers: [
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    defaultLocale: 'zh-cn',
                },
            },
            {
                provide: ExampleLoader,
                useValue: {
                    enableIvy: true,
                    load: vi.fn().mockResolvedValue(mockExampleResult),
                },
            },
            {
                provide: StackblitzExampleService,
                useValue: {
                    open: vi.fn(),
                },
            },
            provideHttpClient(withXhr(), withInterceptorsFromDi()),
            provideHttpClientTesting(),
        ],
    });

    it('should copy active tab source code from both toolbar and source code copy buttons', async () => {
        spectator = createComponent({
            props: {
                name: 'demo-basic-example',
            },
        });
        const httpTestingController = spectator.inject(HttpTestingController);
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);

        await Promise.resolve();
        spectator.detectChanges();

        const htmlReq = httpTestingController.expectOne('assets/content/examples-highlighted/alib/button/basic/basic-component-html.html');
        htmlReq.flush('<span class="token tag">&lt;my-btn&gt;</span>Hello<span class="token tag">&lt;/my-btn&gt;</span>');
        spectator.detectChanges();

        // Copy from the actions toolbar while the source panel is still collapsed
        spectator.click('.dg-example-viewer-actions a[title="Copy source code"]');
        expect(copyText).toHaveBeenCalledWith('<my-btn>Hello</my-btn>');

        // Switch to the TS tab and verify both copy buttons copy the TS source
        const tabLinks = spectator.queryAll<HTMLAnchorElement>('.dg-tab-link');
        expect(tabLinks.map((el) => el.textContent?.trim())).toEqual(['HTML', 'TS']);
        spectator.click(tabLinks[1]);
        spectator.detectChanges();

        const tsReq = httpTestingController.expectOne('assets/content/examples-highlighted/alib/button/basic/basic-component-ts.html');
        tsReq.flush('<span class="token keyword">export class</span> BasicExample {}');
        httpTestingController.verify();
        spectator.detectChanges();

        copyText.mockClear();
        spectator.click('.dg-example-viewer-actions a[title="Copy source code"]');
        expect(copyText).toHaveBeenCalledWith('export class BasicExample {}');

        copyText.mockClear();
        spectator.click('.dg-source-code a[title="Copy"]');
        expect(copyText).toHaveBeenCalledWith('export class BasicExample {}');
    });
});
