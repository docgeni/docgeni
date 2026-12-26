import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NavigationService } from '../../services/public-api';
import { TocService } from '../../services/toc.service';
import { TableOfContentsComponent } from '../../shared/toc/toc.component';
import { DocHeaderComponent } from '../../shared/doc-header/doc-header.component';
import { ContentViewerComponent } from '../../shared/content-viewer/content-viewer.component';
import { DocPagesLinksComponent } from '../../shared/doc-pages-links/doc-pages-links.component';
import { DocMetaComponent } from '../../shared/doc-meta/doc-meta.component';
import { AssetsContentPathPipe } from '../../shared/pipes/assets-content-path.pipe';

@Component({
    selector: 'dg-default-doc-page',
    templateUrl: './default-doc-page.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [
        DocHeaderComponent,
        ContentViewerComponent,
        DocPagesLinksComponent,
        DocMetaComponent,
        TableOfContentsComponent,
        AssetsContentPathPipe,
    ],
})
export class DefaultDocPageComponent {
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
