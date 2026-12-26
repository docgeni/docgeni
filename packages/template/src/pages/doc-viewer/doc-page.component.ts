import { Component } from '@angular/core';
import { injectViewContext } from '../../services/view-context';
import { TableOfContents } from '../../shared/toc/toc.component';
import { DocHeader } from '../../shared/doc-header/doc-header.component';
import { ContentViewer } from '../../shared/content-viewer/content-viewer.component';
import { DocPagesLinks } from '../../shared/doc-pages-links/doc-pages-links.component';
import { DocMeta } from '../../shared/doc-meta/doc-meta.component';

@Component({
    selector: 'dg-doc-page',
    templateUrl: './doc-page.component.html',
    imports: [DocHeader, ContentViewer, DocPagesLinks, DocMeta, TableOfContents],
})
export class DocPage {
    readonly view = injectViewContext();

    readonly docItem = this.view.docItem;
    readonly docPages = this.view.docPages;
    readonly hasContentToc = this.view.hasContentToc;
}
