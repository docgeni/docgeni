import { Component, computed, inject, input } from '@angular/core';
import { NavigationService } from '../../services/navigation.service';
import { DocgeniDocPages } from '../../services/view-context';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon.component';
import { TranslatePipe } from '../pipes/translate.pipe';
import { NavigationItem } from '../../interfaces/public-api';
import { isExternalUrl } from '../../utils/is-external-url';

interface ResolvedDocPageLink {
    title: string;
    href: string;
    external: boolean;
}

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

    protected readonly prePage = computed(() => this.resolvePage(this.resolvedDocPages()?.pre));

    protected readonly nextPage = computed(() => this.resolvePage(this.resolvedDocPages()?.next));

    private resolvePage(item: NavigationItem | undefined): ResolvedDocPageLink | null {
        if (!item) {
            return null;
        }
        const path = item.path || '';
        const external = !!item.isExternal || isExternalUrl(path);
        if (external) {
            return {
                title: item.title,
                href: path,
                external: true,
            };
        }
        return {
            title: item.title,
            href: path.startsWith('/') ? path : `/${path}`,
            external: false,
        };
    }
}
