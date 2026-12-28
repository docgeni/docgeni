import { NgComponentOutlet } from '@angular/common';
import { Component, Type, inject } from '@angular/core';
import { THEME_OUTLETS } from '../../theme/theme';
import { TableOfContents } from './toc.component';

@Component({
    selector: 'dg-toc-outlet',
    template: `<ng-container [ngComponentOutlet]="component" />`,
    host: {
        class: 'dg-theme-outlet',
    },
    imports: [NgComponentOutlet],
})
export class TocOutlet {
    readonly component: Type<unknown> = inject(THEME_OUTLETS, { optional: true })?.toc ?? TableOfContents;
}
