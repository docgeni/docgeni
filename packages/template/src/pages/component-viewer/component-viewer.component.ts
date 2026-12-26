import { Component, OnInit, input } from '@angular/core';
import { ComponentDocItem } from '../../interfaces/public-api';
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
    imports: [DocHeader, RouterLinkActive, RouterLink, RouterOutlet, DocMeta, TranslatePipe],
})
export class ComponentViewer implements OnInit {
    readonly docItem = input.required<ComponentDocItem>();

    constructor() {}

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
