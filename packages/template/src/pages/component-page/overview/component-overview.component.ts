import { Component, OnInit, computed, inject } from '@angular/core';
import { ComponentPage } from '../component-page.component';
import { GlobalContext, NavigationService } from '../../../services/public-api';
import { ContentViewer } from '../../../shared/content-viewer/content-viewer.component';
import { TocOutlet } from '../../../shared/toc/toc-outlet.component';

@Component({
    selector: 'dg-component-overview',
    templateUrl: './component-overview.component.html',
    host: {
        class: 'dg-component-overview',
    },
    imports: [ContentViewer, TocOutlet],
})
export class ComponentOverview implements OnInit {
    contentUrl!: string;

    protected componentPage = inject(ComponentPage, { optional: true });
    private navigationService = inject(NavigationService);
    private global: GlobalContext = inject(GlobalContext);

    readonly docItem = computed(() => this.componentPage?.resolvedDocItem() ?? this.navigationService.componentDocItem());

    constructor() {}

    ngOnInit(): void {
        const importSpecifier = this.docItem()?.importSpecifier;
        if (importSpecifier) {
            this.contentUrl = this.global.getAssetsContentPath(`overviews/${importSpecifier}/${this.global.locale}.html`);
        }
    }
}
