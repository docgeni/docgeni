import { Component, computed, inject, input } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { DocgeniThemeOutletName, ThemeOutletRegistry } from './theme-outlets';

@Component({
    selector: 'dg-theme-outlet',
    template: `<ng-container [ngComponentOutlet]="component()" [ngComponentOutletInputs]="inputs()" />`,
    host: {
        class: 'dg-theme-outlet',
    },
    imports: [NgComponentOutlet],
})
export class ThemeOutlet {
    readonly name = input.required<DocgeniThemeOutletName>();
    readonly inputs = input<Record<string, unknown>>({});
    private readonly registry = inject(ThemeOutletRegistry);
    readonly component = computed(() => this.registry.resolve(this.name()));
}
