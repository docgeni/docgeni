import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DocContributor, DocItem } from '../../interfaces';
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

    private readonly failedAvatars = signal<ReadonlySet<string>>(new Set());

    protected readonly hideDocMeta = computed(() => {
        const item = this.resolvedDocItem();
        return !item || (!item.lastUpdatedTime && !item.contributors?.length && !item.editLink);
    });

    constructor() {
        effect(() => {
            this.resolvedDocItem();
            untracked(() => this.failedAvatars.set(new Set()));
        });
    }

    avatarUrl(contributor: DocContributor): string | undefined {
        if (!contributor.avatarUrl || this.failedAvatars().has(contributor.avatarUrl)) {
            return undefined;
        }
        return contributor.avatarUrl;
    }

    markAvatarFailed(contributor: DocContributor) {
        if (!contributor.avatarUrl) {
            return;
        }
        const next = new Set(this.failedAvatars());
        next.add(contributor.avatarUrl);
        this.failedAvatars.set(next);
    }
}
