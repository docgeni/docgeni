import { Component, OnInit, computed, inject } from '@angular/core';
import { ComponentPage } from '../component-page.component';
import { NavigationService } from '../../../services/public-api';
import { ExampleViewer } from '../../../shared/example-viewer/example-viewer.component';

@Component({
    selector: 'dg-component-examples',
    templateUrl: './component-examples.component.html',
    host: { class: 'dg-examples' },
    imports: [ExampleViewer],
})
export class ComponentExamples implements OnInit {
    protected componentPage = inject(ComponentPage, { optional: true });

    protected navigationService = inject(NavigationService);

    readonly docItem = computed(() => this.componentPage?.resolvedDocItem() ?? this.navigationService.componentDocItem());

    get examples() {
        return this.docItem()?.examples || [];
    }

    constructor() {}

    ngOnInit(): void {}
}
