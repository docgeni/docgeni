import { Component, computed, inject } from '@angular/core';
import { NavigationService } from '../../services/public-api';
import { TocService } from '../../services/toc.service';
import { TableOfContents } from '../../shared/toc/toc.component';
import { DocHeader } from '../../shared/doc-header/doc-header.component';
import { ContentViewer } from '../../shared/content-viewer/content-viewer.component';
import { DocPagesLinks } from '../../shared/doc-pages-links/doc-pages-links.component';
import { DocMeta } from '../../shared/doc-meta/doc-meta.component';
import { AssetsContentPathPipe } from '../../shared/pipes/assets-content-path.pipe';

@Component({
    selector: 'dg-default-doc-page',
    templateUrl: './default-doc-page.component.html',
    imports: [DocHeader, ContentViewer, DocPagesLinks, DocMeta, TableOfContents, AssetsContentPathPipe],
})
export class DefaultDocPage {
    private navigationService = inject(NavigationService);
    private tocService = inject(TocService);

    readonly docItem = this.navigationService.docItem;
    readonly docPages = this.navigationService.docPages;
    readonly hasContentToc = computed(() => {
        const docItem = this.docItem();
        const links = this.tocService.links();
        return docItem?.toc === 'content' && (links?.length ?? 0) > 0;
    });
}
