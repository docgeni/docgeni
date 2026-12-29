import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Layout, ThemeTemplateDef } from '@docgeni/template';

@Component({
    selector: 'docgeni-custom-layout',
    standalone: true,
    imports: [Layout, ThemeTemplateDef],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        style: 'display: contents',
    },
    template: `
        <dg-layout>
            <ng-template dgName="layout-before">
                <div class="dg-site-announcement">
                    <a class="dg-site-announcement-link" href="docgeni-3.1/" target="_blank" rel="noopener noreferrer">
                        <span class="dg-site-announcement-label">重生之我在 Docgeni 3.1 封神</span>
                        <span aria-hidden="true">→</span>
                    </a>
                </div>
            </ng-template>
        </dg-layout>
    `,
})
export class DocgeniCustomLayout {}
