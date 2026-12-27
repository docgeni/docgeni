import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, contentChildren, inject, input } from '@angular/core';
import { ComponentDocItem } from '../../interfaces/public-api';
import { NavigationService } from '../../services/navigation.service';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';
import { DocHeader } from '../../shared/doc-header/doc-header.component';
import { RouterLinkActive, RouterLink, RouterOutlet } from '@angular/router';
import { DocMeta } from '../../shared/doc-meta/doc-meta.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
    selector: 'dg-component-viewer',
    templateUrl: './component-viewer.component.html',
    host: {
        class: 'dg-component-viewer',
    },
    providers: [ThemeTemplateRegistry],
    imports: [NgTemplateOutlet, DocHeader, RouterLinkActive, RouterLink, RouterOutlet, DocMeta, TranslatePipe],
})
export class ComponentViewer implements OnInit {
    private navigationService = inject(NavigationService);
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    readonly docItem = input<ComponentDocItem | undefined>(undefined);

    readonly resolvedDocItem = computed(() => this.docItem() ?? this.navigationService.componentDocItem());

    constructor() {
        this.templates.bind(this.templateDefs);
    }

    ngOnInit(): void {}
}

@Component({
    selector: 'dg-component-empty',
    template: ` <p>Current component has not been documented.</p> `,
    host: {
        class: 'dg-component-empty',
    },
})
export class ComponentEmpty implements OnInit {
    constructor() {}

    ngOnInit(): void {}
}
