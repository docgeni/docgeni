import { Component, computed, inject, input } from '@angular/core';
import { DocItem } from '../../interfaces';
import { NavigationService } from '../../services/navigation.service';
import { SlicePipe, DatePipe } from '@angular/common';
import { TranslatePipe } from '../pipes/translate.pipe';

@Component({
    selector: 'dg-doc-meta',
    templateUrl: './doc-meta.component.html',
    host: {
        class: 'dg-doc-meta',
        '[class.dg-d-none]': 'hideDocMeta()',
    },
    imports: [SlicePipe, DatePipe, TranslatePipe],
})
export class DocMeta {
    private navigationService = inject(NavigationService);

    readonly docItem = input<DocItem | null | undefined>(undefined);

    private readonly resolvedDocItem = computed(() => {
        const explicit = this.docItem();
        return explicit !== undefined ? explicit : this.navigationService.docItem();
    });

    readonly contributors = computed(() => this.resolvedDocItem()?.contributors ?? []);

    readonly lastUpdatedTime = computed(() => {
        const time = this.resolvedDocItem()?.lastUpdatedTime;
        return time ? new Date(time) : undefined;
    });

    readonly editLink = computed(() => this.resolvedDocItem()?.editLink);

    protected readonly hideDocMeta = computed(() => {
        const item = this.resolvedDocItem();
        return !item || (!item.lastUpdatedTime && !item.contributors?.length && !item.editLink);
    });
}
