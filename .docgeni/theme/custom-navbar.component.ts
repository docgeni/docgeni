import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Navbar } from '@docgeni/template';
import { SiteThemeSwitcher } from './site-theme-switcher.component';

@Component({
    selector: 'docgeni-custom-navbar',
    standalone: true,
    imports: [Navbar, SiteThemeSwitcher],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        style: 'display: contents',
    },
    template: `
        <dg-navbar>
            <docgeni-site-theme-switcher dgNavbarActions class="action-icon-item" />
        </dg-navbar>
    `,
})
export class DocgeniCustomNavbar {}
