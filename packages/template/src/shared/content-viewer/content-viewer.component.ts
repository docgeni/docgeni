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
    reflectComponentType,
    inject,
    HostListener,
    input,
    computed,
    effect,
} from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { ExampleViewer } from '../example-viewer/example-viewer.component';
import { ComponentPortal, DomPortalOutlet } from '../../services/dom-portal-outlet';
import { getBuiltInComponents } from '../../built-in/built-in-components';
import { ContentRenderer } from '../content-renderer';
import { TocService } from '../../services/toc.service';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { DocItem, DocgeniTocLevels } from '../../interfaces/public-api';
import { bindOpenApiOperationAside } from '../openapi-operation-aside';
import { decorateAngularShellCode } from './angular-shell-code';

@Component({
    selector: 'dg-content-viewer',
    template: 'Loading...',
    host: {
        class: 'dg-doc-content',
    },
})
export class ContentViewer extends ContentRenderer implements OnInit, OnDestroy {
    elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
    private appRef = inject(ApplicationRef);
    private injector = inject(Injector);
    private viewContainerRef = inject(ViewContainerRef);
    private ngZone = inject(NgZone);
    private tocService = inject(TocService);
    private global = inject(GlobalContext);
    private navigationService = inject(NavigationService);
    private cdr = inject(ChangeDetectorRef);
    private router = inject(Router);
    private locationStrategy = inject(LocationStrategy);

    /**
     * Optional document item to render. Automatically uses inline `content` when present
     * or fetches `contentPath` under `assets/content/`.
     * When omitted along with `url` and `content`, renders the active `NavigationService.docItem()`.
     */
    readonly docItem = input<Pick<DocItem, 'content' | 'contentPath' | 'tocLevels'> | null | undefined>(undefined);

    /** Optional TOC heading level range override for this content */
    readonly tocLevels = input<DocgeniTocLevels | undefined>(undefined);

    private readonly resolvedDocItem = computed(() => {
        if (this.url() || this.content()) {
            return null;
        }
        const explicitDocItem = this.docItem();
        return explicitDocItem !== undefined ? explicitDocItem : this.navigationService.docItem();
    });

    private portalHosts: DomPortalOutlet[] = [];
    private unbindOperationAside: () => void = () => undefined;

    constructor() {
        super();
        effect(() => {
            const item = this.resolvedDocItem();
            if (!item) {
                return;
            }
            if (item.content !== undefined) {
                this.destroy();
                this.updateDocument(item.content);
            } else if (item.contentPath) {
                this.fetchDocument(this.global.getAssetsContentPath(item.contentPath));
            }
        });
    }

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
        this.loadComponents('example', ExampleViewer);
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
            const tocLevels = this.tocLevels() ?? this.docItem()?.tocLevels ?? this.resolvedDocItem()?.tocLevels ?? undefined;
            this.tocService.generateToc(docViewerContent, undefined, tocLevels);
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
        if (target.closest('.dg-openapi-heading-meta')) {
            return;
        }
        if (typeof window !== 'undefined' && window.getSelection()?.toString()) {
            return;
        }
        const nestedLink = target.closest('a');
        if (nestedLink && !nestedLink.classList.contains('header-link')) {
            if (this.navigateInternalLink(event, nestedLink)) {
                return;
            }
            return;
        }
        const heading = target.closest('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]');
        if (!heading || !this.elementRef.nativeElement.contains(heading)) {
            return;
        }
        const headerLink = heading.querySelector<HTMLAnchorElement>(':scope > a.header-link');
        if (headerLink && !target.closest('a.header-link')) {
            return;
        }
        event.preventDefault();
        this.jumpToCurrentPageAnchor(heading.id);
    }

    private navigateInternalLink(event: MouseEvent, anchor: HTMLAnchorElement): boolean {
        const href = (anchor.getAttribute('href') || '').trim();
        if (!href || anchor.hasAttribute('download')) {
            return false;
        }
        const target = anchor.getAttribute('target');
        if (target && target !== '_self') {
            return false;
        }
        if (/^(?:[a-zA-Z][a-zA-Z\d+.-]*:|\/\/)/.test(href) || href.startsWith('?')) {
            return false;
        }
        if (href.startsWith('#')) {
            const hash = href.slice(1);
            if (hash) {
                event.preventDefault();
                void this.router.navigateByUrl(`${this.currentPagePath()}#${hash}`).finally(() => {
                    this.tocService.scrollToAnchor(hash);
                });
                return true;
            }
            return false;
        }
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) {
            return false;
        }
        const baseHref = this.locationStrategy.getBaseHref() || '/';
        const normalizedBaseHref = baseHref.endsWith('/') ? baseHref : `${baseHref}/`;
        let pathname = url.pathname;
        if (normalizedBaseHref !== '/' && pathname.startsWith(normalizedBaseHref)) {
            pathname = `/${pathname.slice(normalizedBaseHref.length)}`;
        } else if (normalizedBaseHref !== '/' && pathname === normalizedBaseHref.slice(0, -1)) {
            pathname = '/';
        }
        if (/\/assets(?:\/|$)/.test(pathname) || /\.[a-zA-Z0-9]{1,8}$/.test(pathname)) {
            return false;
        }
        event.preventDefault();
        const routeUrl = `${pathname}${url.search}${url.hash}`;
        const hash = url.hash ? url.hash.slice(1) : '';
        void this.router.navigateByUrl(routeUrl).finally(() => {
            if (hash) {
                this.tocService.scrollToAnchor(hash);
            }
        });
        return true;
    }

    private bindHeadingAnchors(root: HTMLElement) {
        const pagePath = this.currentPagePath();
        root.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]').forEach((heading) => {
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
