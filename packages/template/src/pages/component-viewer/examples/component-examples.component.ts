import { Component, OnInit, inject } from '@angular/core';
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
    get examples() {
        return this.componentViewer.docItem().examples || [];
    }

    protected componentViewer = inject(ComponentViewer);

    protected navigationService = inject(NavigationService);

    constructor() {}

    ngOnInit(): void {}
}
