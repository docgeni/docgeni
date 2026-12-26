import { Component, computed, effect, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PageTitleService } from '../../services/page-title.service';
import { NavigationService } from '../../services/public-api';
import { TocService } from '../../services/toc.service';
import { FooterComponent } from '../../shared/footer/footer.component';
import { IsComponentDocPipe } from '../../shared/pipes/nav.pipe';
import { ThemeOutletComponent } from '../../theme/theme-outlet.component';

@Component({
    selector: 'dg-doc-viewer',
    templateUrl: './doc-viewer.component.html',
    host: {
        '[class.dg-doc-viewer]': 'true',
        '[class.dg-doc-viewer--single]': 'isSingle()',
        '[class.dg-doc-viewer--toc]': 'hasContentToc()',
    },
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FooterComponent, IsComponentDocPipe, ThemeOutletComponent],
})
export class DocViewerComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    protected navigationService = inject(NavigationService);
    private pageTitle = inject(PageTitleService);
    private tocService = inject(TocService);

    // 独立展示的页面，不属于任何频道
    readonly isSingle = signal(false);

    readonly hasContentToc = signal(false);

    readonly docItem = this.navigationService.docItem;

    readonly componentPageInputs = computed(() => {
        const docItem = this.docItem();
        return docItem ? { docItem } : {};
    });

    constructor() {
        effect(() => {
            const docItem = this.navigationService.docItem();
            const links = this.tocService.links();
            this.hasContentToc.set(docItem?.toc === 'content' && (links?.length ?? 0) > 0);
        });
    }

    ngOnInit(): void {
        if (this.route.snapshot.data) {
            this.isSingle.set(!!(this.route.snapshot.data['single'] || this.route.snapshot.data['standalone']));
        }
        this.route.paramMap.subscribe(() => {
            const path = this.route.snapshot.routeConfig?.path;
            if (!path) {
                return;
            }
            this.navigationService.selectDocItem(path);
            const docItem = this.navigationService.docItem();
            if (docItem?.importSpecifier) {
                this.navigationService.resetShowSidebar();
            }
            if (docItem) {
                this.pageTitle.title = '' + docItem.title;
            } else {
                const firstDoc = this.navigationService.searchFirstDocItem();
                if (firstDoc) {
                    this.router.navigate(['./' + firstDoc.path], { relativeTo: this.route });
                }
            }
        });
    }

    close() {
        if (this.navigationService.showSidebar()) {
            this.navigationService.toggleSidebar();
        }
    }
}

@Component({
    selector: 'doc-viewer-home',
    changeDetection: ChangeDetectionStrategy.Eager,
    template: '',
})
export class DocViewerHomeComponent {
    private navigationService = inject(NavigationService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    constructor() {
        effect(() => {
            const docItem = this.navigationService.docItem();
            if (docItem) {
                let redirectTo = './empty';
                if (docItem.overview) {
                    redirectTo = './overview';
                } else if (docItem.examples && docItem.examples.length > 0) {
                    redirectTo = './examples';
                } else if (docItem.api) {
                    redirectTo = './api';
                }
                if (redirectTo) {
                    this.router.navigate([redirectTo], { relativeTo: this.route, replaceUrl: true });
                }
            }
        });
    }
}
