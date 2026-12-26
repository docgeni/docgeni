import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ThemeOutletComponent } from '../../theme/theme-outlet.component';

@Component({
    selector: 'dg-home',
    template: `<dg-theme-outlet name="home" />`,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'dg-home',
    },
    imports: [ThemeOutletComponent],
})
export class HomeComponent {}
