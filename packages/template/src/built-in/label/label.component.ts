import { Component, effect, input } from '@angular/core';
import { DocgeniBuiltInComponent } from '../built-in-component';

export type DocgeniLabelType = 'primary' | 'danger' | 'warning' | 'info' | '';

@Component({
    selector: 'label',
    templateUrl: './label.component.html',
    host: {
        class: 'dg-label',
    },
    standalone: true,
})
export class DocgeniLabel extends DocgeniBuiltInComponent {
    readonly type = input<DocgeniLabelType>('primary');

    private readonly typeClassEffect = effect(() => {
        if (this.type()) {
            this.updateHostClass([`dg-label-${this.type()}`]);
        }
    });
}

export default {
    selector: 'label',
    component: DocgeniLabel,
};
