import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { GlobalContext } from '../../services/global-context';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';

@Component({
    selector: 'dg-footer',
    templateUrl: './footer.component.html',
    providers: [ThemeTemplateRegistry],
    imports: [NgTemplateOutlet],
    host: {
        class: 'dg-footer',
        '[class.dg-hidden]': 'isHidden()',
    },
})
export class Footer {
    private global = inject(GlobalContext);
    private sanitizer = inject(DomSanitizer);
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    protected readonly safeFooterHtml = computed<SafeHtml | null>(() => {
        const html = this.global.footerHtml;
        return html ? this.sanitizer.bypassSecurityTrustHtml(html) : null;
    });

    protected readonly isHidden = computed(
        () => !this.global.footerHtml && !this.templates.resolve('footer-before') && !this.templates.resolve('footer-after'),
    );

    constructor() {
        this.templates.bind(this.templateDefs);
    }
}
