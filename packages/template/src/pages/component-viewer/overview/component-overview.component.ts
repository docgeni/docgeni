import { Component, OnInit, ViewChild, computed, inject } from '@angular/core';
import { ComponentViewer } from '../component-viewer.component';
import { GlobalContext, NavigationService } from '../../../services/public-api';
import { TableOfContents } from '../../../shared/toc/toc.component';
import { ContentViewer } from '../../../shared/content-viewer/content-viewer.component';

@Component({
    selector: 'dg-component-overview',
    templateUrl: './component-overview.component.html',
    host: {
        class: 'dg-component-overview',
    },
    imports: [ContentViewer, TableOfContents],
})
export class ComponentOverview implements OnInit {
    contentUrl!: string;

    @ViewChild('toc') tableOfContents!: TableOfContents;

    protected componentViewer = inject(ComponentViewer, { optional: true });
    private navigationService = inject(NavigationService);
    private global: GlobalContext = inject(GlobalContext);

    readonly docItem = computed(() => this.componentViewer?.resolvedDocItem() ?? this.navigationService.componentDocItem());

    constructor() {}

    ngOnInit(): void {
        const importSpecifier = this.docItem()?.importSpecifier;
        if (importSpecifier) {
            this.contentUrl = this.global.getAssetsContentPath(`overviews/${importSpecifier}/${this.global.locale}.html`);
        }
    }
}
