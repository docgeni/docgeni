import { Component, OnInit, Input, OnDestroy, inject } from '@angular/core';
import { GlobalContext, NavigationService } from '../../services/public-api';
import { Icon } from '../icon/icon.component';

@Component({
    selector: 'dg-doc-header',
    templateUrl: './doc-header.component.html',
    imports: [Icon],
})
export class DocHeader implements OnInit, OnDestroy {
    navigationService = inject(NavigationService);
    global = inject(GlobalContext);

    @Input() title!: string;

    @Input() subtitle!: string;

    @Input() version?: string;

    ngOnInit(): void {}

    toggleSidebar(event: Event) {
        this.navigationService.toggleSidebar();
        event.stopPropagation();
    }

    ngOnDestroy() {
        this.navigationService.resetShowSidebar();
    }
}
