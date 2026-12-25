import {
    Component,
    OnInit,
    ElementRef,
    ApplicationRef,
    Injector,
    ViewContainerRef,
    NgZone,
    OnDestroy,
    Type,
    ChangeDetectorRef,
    ChangeDetectionStrategy,
    reflectComponentType,
    inject,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ExampleViewerComponent } from '../example-viewer/example-viewer.component';
import { ComponentPortal, DomPortalOutlet } from '../../services/dom-portal-outlet';
import { getBuiltInComponents } from '../../built-in/built-in-components';
import { ContentRenderer } from '../content-renderer';
import { TocService } from '../../services/toc.service';
import { bindOpenApiOperationAside } from '../openapi-operation-aside';

@Component({
    selector: 'dg-content-viewer',
    template: 'Loading...',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'dg-doc-content',
    },
})
export class ContentViewerComponent extends ContentRenderer implements OnInit, OnDestroy {
    elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
    private appRef = inject(ApplicationRef);
    private injector = inject(Injector);
    private viewContainerRef = inject(ViewContainerRef);
    private ngZone = inject(NgZone);
    private tocService = inject(TocService);
    private cdr = inject(ChangeDetectorRef);

    private portalHosts: DomPortalOutlet[] = [];
    private unbindOperationAside: () => void = () => undefined;

    ngOnInit(): void {
        const content = this.content();
        if (content) {
            this.updateDocument(content);
        }
    }

    updateDocument(content: string) {
        this.unbindOperationAside();
        this.unbindOperationAside = () => undefined;
        this.clearLiveExamples();
        this.elementRef.nativeElement.innerHTML = content;
        this.loadComponents('example', ExampleViewerComponent);
        getBuiltInComponents().forEach((item) => {
            this.loadComponents(item.selector, item.component, true);
        });
        this.ngZone.runOutsideAngular(() => {
            this.unbindOperationAside = bindOpenApiOperationAside(this.elementRef.nativeElement);
        });

        this.cdr.markForCheck();

        this.ngZone.run(() => {
            setTimeout(() => {
                this.contentRendered.emit(this.elementRef.nativeElement);
                this.updateTableOfContents(this.elementRef.nativeElement);
            });
        });
    }

    updateTableOfContents(docViewerContent: HTMLElement) {
        if (docViewerContent) {
            this.tocService.generateToc(docViewerContent);
        }
    }

    private loadComponents(selector: string, componentClass: Type<unknown>, replace: boolean = false) {
        const exampleElements = this.elementRef.nativeElement.querySelectorAll(selector);
        Array.prototype.slice.call(exampleElements).forEach((element: Element) => {
            const projectableNodes = [Array.from(element.childNodes)];
            const portalHost = new DomPortalOutlet(element, this.appRef, this.injector, projectableNodes);
            const examplePortal = new ComponentPortal(componentClass, this.viewContainerRef, undefined, projectableNodes);
            const exampleViewerRef = portalHost.attach<any>(examplePortal, replace);
            const compMetadata = reflectComponentType(componentClass);
            const inputsOfKey =
                compMetadata?.inputs.reduce(
                    (result, item) => {
                        result[item.templateName] = item;
                        return result;
                    },
                    {} as Record<string, any>,
                ) || {};

            for (const attributeKey in element.attributes) {
                if (Object.prototype.hasOwnProperty.call(element.attributes, attributeKey)) {
                    const attribute = element.attributes[attributeKey];
                    const qualifiedName = attribute.nodeName;
                    // eslint-disable-next-line dot-notation
                    const setAttributeFn: (qualifiedName: string, value: string) => void = exampleViewerRef.instance['setAttribute'];
                    if (inputsOfKey[attribute.nodeName]) {
                        exampleViewerRef.setInput(qualifiedName, element.getAttribute(qualifiedName));
                    } else {
                        exampleViewerRef.instance[qualifiedName] = element.getAttribute(qualifiedName);
                    }
                    if (setAttributeFn) {
                        setAttributeFn.call(exampleViewerRef.instance, qualifiedName, element.getAttribute(qualifiedName) || '');
                    }
                }
            }
            this.portalHosts.push(portalHost);
        });
    }

    /** Show an error that occurred when fetching a document. */
    showError(url: string, error: HttpErrorResponse) {
        console.log(error);
        this.elementRef.nativeElement.textContent = `Failed to load document: ${url}. Error: ${error.statusText}`;
    }

    private clearLiveExamples() {
        this.portalHosts.forEach((h) => h.dispose());
        this.portalHosts = [];
    }

    ngOnDestroy() {
        this.unbindOperationAside();
        this.clearLiveExamples();

        this.tocService.reset();
        super.destroy();
    }
}
