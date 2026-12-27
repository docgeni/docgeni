import { Component, computed, inject, input } from '@angular/core';
import { NavigationService } from '../../services/navigation.service';
import { DocgeniDocPages } from '../../services/view-context';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon.component';
import { TranslatePipe } from '../pipes/translate.pipe';

@Component({
    selector: 'dg-doc-pages-links',
    templateUrl: './doc-pages-links.component.html',
    host: {
        class: 'dg-pages-link',
    },
    imports: [RouterLink, Icon, TranslatePipe],
})
export class DocPagesLinks {
    private navigationService = inject(NavigationService);

    readonly docPages = input<DocgeniDocPages | null | undefined>(undefined);

    protected readonly resolvedDocPages = computed<DocgeniDocPages | null>(() => {
        const explicit = this.docPages();
        return explicit !== undefined ? explicit : this.navigationService.docPages();
    });

    protected readonly preRouterLink = computed(() => {
        const pre = this.resolvedDocPages()?.pre;
        return pre ? `/${pre.path}` : null;
    });

    protected readonly nextRouterLink = computed(() => {
        const next = this.resolvedDocPages()?.next;
        return next ? `/${next.path}` : null;
    });
}
