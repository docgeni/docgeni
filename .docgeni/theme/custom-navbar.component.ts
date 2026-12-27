import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Navbar, ThemeTemplateDef } from '@docgeni/template';
import { SiteThemeSwitcher } from './site-theme-switcher.component';

@Component({
    selector: 'docgeni-custom-navbar',
    standalone: true,
    imports: [Navbar, ThemeTemplateDef, SiteThemeSwitcher],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        style: 'display: contents',
    },
    template: `
        <dg-navbar>
            <ng-template dgName="navbar-actions-before">
                <docgeni-site-theme-switcher class="action-icon-item" />
            </ng-template>
        </dg-navbar>
    `,
})
export class DocgeniCustomNavbar {}
