import { Component, Input, OnInit, inject } from '@angular/core';
import { NavigationItem } from '../../interfaces';
import { GlobalContext } from '../../services/global-context';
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
export class DocPagesLinks implements OnInit {
    private globalContext = inject(GlobalContext);

    @Input() docPages!: {
        pre: NavigationItem;
        next: NavigationItem;
    };
    preRouterLink!: string;
    nextRouterLink!: string;

    ngOnInit(): void {
        if (this.docPages.pre) {
            this.preRouterLink = `/${this.docPages.pre.path}`;
        }
        if (this.docPages.next) {
            this.nextRouterLink = `/${this.docPages.next.path}`;
        }
    }
}
