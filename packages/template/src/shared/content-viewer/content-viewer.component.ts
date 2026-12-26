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
    HostListener,
} from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { ExampleViewerComponent } from '../example-viewer/example-viewer.component';
import { ComponentPortal, DomPortalOutlet } from '../../services/dom-portal-outlet';
import { getBuiltInComponents } from '../../built-in/built-in-components';
import { ContentRenderer } from '../content-renderer';
import { TocService } from '../../services/toc.service';
import { bindOpenApiOperationAside } from '../openapi-operation-aside';
import { decorateAngularShellCode } from './angular-shell-code';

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
    private router = inject(Router);
    private locationStrategy = inject(LocationStrategy);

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
        this.bindHeadingAnchors(this.elementRef.nativeElement);
        if (this.elementRef.nativeElement.ownerDocument.body.classList.contains('dg-theme-angular')) {
            decorateAngularShellCode(this.elementRef.nativeElement);
        }
        this.loadComponents('example', ExampleViewerComponent);
        getBuiltInComponents().forEach((item) => {
            this.loadComponents(item.selector, item.component, true);
        });
        this.unbindOperationAside = bindOpenApiOperationAside(this.elementRef.nativeElement);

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

    @HostListener('click', ['$event'])
    onContentClick(event: MouseEvent) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }
        const target = event.target;
        if (!(target instanceof Element)) {
            return;
        }
        const nestedLink = target.closest('a');
        if (nestedLink && !nestedLink.classList.contains('header-link')) {
            return;
        }
        const heading = target.closest('h1[id], h2[id], h3[id], h4[id]');
        if (!heading || !this.elementRef.nativeElement.contains(heading)) {
            return;
        }
        event.preventDefault();
        this.jumpToCurrentPageAnchor(heading.id);
    }

    private bindHeadingAnchors(root: HTMLElement) {
        const pagePath = this.currentPagePath();
        root.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], h4[id]').forEach((heading) => {
            if (heading.querySelector(':scope > a.header-link')) {
                return;
            }
            if (heading.querySelector('a')) {
                heading.classList.add('docs-header-clickable');
                return;
            }
            const headingMeta = heading.querySelector<HTMLElement>(':scope > .dg-openapi-heading-meta');
            const anchor = heading.ownerDocument.createElement('a');
            anchor.className = 'header-link';
            anchor.setAttribute('href', `${pagePath}#${heading.id}`);
            while (heading.firstChild && heading.firstChild !== headingMeta) {
                anchor.appendChild(heading.firstChild);
            }
            if (headingMeta) {
                heading.insertBefore(anchor, headingMeta);
            } else {
                heading.appendChild(anchor);
            }
        });
    }

    private jumpToCurrentPageAnchor(headingId: string) {
        const url = `${this.currentPagePath()}#${headingId}`;
        void this.router.navigateByUrl(url).finally(() => {
            this.tocService.scrollToAnchor(headingId);
        });
    }

    private currentPagePath(): string {
        const path = this.locationStrategy.path(false) || '/';
        return path.startsWith('/') ? path : `/${path}`;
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
