import { defineTheme } from '@docgeni/template';
import { DocgeniCustomNavbar } from './custom-navbar.component';

export default defineTheme({
    name: 'my-custom',
    extends: 'default',
    outlets: {
        navbar: DocgeniCustomNavbar,
    },
    styles: ['./styles.scss'],
});
