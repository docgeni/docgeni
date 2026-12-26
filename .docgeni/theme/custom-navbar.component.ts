import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NavbarComponent } from '@docgeni/template';
import { SiteThemeSwitcherComponent } from './site-theme-switcher.component';

@Component({
    selector: 'docgeni-custom-navbar',
    standalone: true,
    imports: [NavbarComponent, SiteThemeSwitcherComponent],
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
export class DocgeniCustomNavbarComponent {}
