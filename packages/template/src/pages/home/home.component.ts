import { Component } from '@angular/core';
import { ThemeOutlet } from '../../theme/theme-outlet.component';

@Component({
    selector: 'dg-home',
    template: `<dg-theme-outlet name="home" />`,
    host: {
        class: 'dg-home',
    },
    imports: [ThemeOutlet],
})
export class Home {}
