import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, inject } from '@angular/core';
import { injectViewContext } from '../../services/view-context';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';
import { TableOfContents } from '../../shared/toc/toc.component';
import { DocHeader } from '../../shared/doc-header/doc-header.component';
import { ContentViewer } from '../../shared/content-viewer/content-viewer.component';
import { DocPagesLinks } from '../../shared/doc-pages-links/doc-pages-links.component';
import { DocMeta } from '../../shared/doc-meta/doc-meta.component';

@Component({
    selector: 'dg-doc-page',
    templateUrl: './doc-page.component.html',
    providers: [ThemeTemplateRegistry],
    imports: [NgTemplateOutlet, DocHeader, ContentViewer, DocPagesLinks, DocMeta, TableOfContents],
})
export class DocPage {
    readonly view = injectViewContext();
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    readonly docItem = this.view.docItem;
    readonly docPages = this.view.docPages;
    readonly hasContentToc = this.view.hasContentToc;

    constructor() {
        this.templates.bind(this.templateDefs);
    }
}
