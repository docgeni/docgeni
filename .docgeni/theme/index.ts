import { defineTheme } from '@docgeni/template';
import { DocgeniCustomNavbarComponent } from './custom-navbar.component';

export default defineTheme({
    name: 'default',
    extends: 'default',
    outlets: {
        navbar: DocgeniCustomNavbarComponent,
    },
    styles: ['./styles.scss'],
});
