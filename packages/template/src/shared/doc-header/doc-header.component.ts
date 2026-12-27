import { Component, OnDestroy, computed, inject, input } from '@angular/core';
import { GlobalContext, NavigationService } from '../../services/public-api';
import { Icon } from '../icon/icon.component';

@Component({
    selector: 'dg-doc-header',
    templateUrl: './doc-header.component.html',
    imports: [Icon],
})
export class DocHeader implements OnDestroy {
    navigationService = inject(NavigationService);
    global = inject(GlobalContext);

    readonly title = input<string | undefined>(undefined);

    readonly subtitle = input<string | undefined>(undefined);

    readonly version = input<string | undefined>(undefined);

    protected readonly resolvedTitle = computed(() => this.title() ?? this.navigationService.docItem()?.title ?? '');

    protected readonly resolvedSubtitle = computed(() => this.subtitle() ?? this.navigationService.docItem()?.subtitle);

    protected readonly resolvedVersion = computed(() => this.version() ?? this.navigationService.docItem()?.version);

    toggleSidebar(event: Event) {
        this.navigationService.toggleSidebar();
        event.stopPropagation();
    }

    ngOnDestroy() {
        this.navigationService.resetShowSidebar();
    }
}
