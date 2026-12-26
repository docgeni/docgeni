import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { ComponentViewer } from '../component-viewer.component';
import { GlobalContext } from '../../../services/public-api';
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

    protected componentViewer = inject(ComponentViewer);

    private global: GlobalContext = inject(GlobalContext);

    constructor() {}

    ngOnInit(): void {
        this.contentUrl = this.global.getAssetsContentPath(
            `overviews/${this.componentViewer.docItem().importSpecifier}/${this.global.locale}.html`,
        );
    }
}
