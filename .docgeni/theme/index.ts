import { defineTheme } from '@docgeni/template';
import { DocgeniCustomNavbar } from './custom-navbar';
import { provideSiteThemeRestore } from './site-theme-switcher';

export default defineTheme({
    name: 'my-custom',
    extends: 'default',
    providers: [provideSiteThemeRestore()],
    outlets: {
        navbar: DocgeniCustomNavbar,
    },
    styles: ['./styles.scss'],
});
