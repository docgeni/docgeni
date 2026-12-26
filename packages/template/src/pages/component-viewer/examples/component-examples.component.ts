import { Component, OnInit, computed, inject } from '@angular/core';
import { ComponentViewer } from '../component-viewer.component';
import { NavigationService } from '../../../services/public-api';
import { ExampleViewer } from '../../../shared/example-viewer/example-viewer.component';

@Component({
    selector: 'dg-component-examples',
    templateUrl: './component-examples.component.html',
    host: { class: 'dg-examples' },
    imports: [ExampleViewer],
})
export class ComponentExamples implements OnInit {
    protected componentViewer = inject(ComponentViewer, { optional: true });

    protected navigationService = inject(NavigationService);

    readonly docItem = computed(() => this.componentViewer?.resolvedDocItem() ?? this.navigationService.componentDocItem());

    get examples() {
        return this.docItem()?.examples || [];
    }

    constructor() {}

    ngOnInit(): void {}
}
