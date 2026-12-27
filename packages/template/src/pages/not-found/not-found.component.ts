import { Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GlobalContext } from '../../services/global-context';
import { PageTitleService } from '../../services/page-title.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
    selector: 'dg-not-found',
    templateUrl: './not-found.component.html',
    styleUrls: ['./not-found.component.scss'],
    imports: [RouterLink, TranslatePipe],
    host: {
        class: 'dg-not-found',
    },
})
export class NotFound {
    public global = inject(GlobalContext);

    constructor() {
        const pageTitle = inject(PageTitleService);
        pageTitle.title = '404';
        const responseInit = inject(RESPONSE_INIT, { optional: true });
        if (responseInit) {
            responseInit.status = 404;
        }
    }
}
