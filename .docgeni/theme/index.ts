import { defineTheme } from '@docgeni/template';
import { DocgeniCustomLayout } from './custom-layout';
import { DocgeniCustomNavbar } from './custom-navbar';
import { provideSiteThemeRestore } from './site-theme-switcher';

export default defineTheme({
    name: 'my-custom',
    extends: 'default',
    providers: [provideSiteThemeRestore()],
    layout: DocgeniCustomLayout,
    outlets: {
        navbar: DocgeniCustomNavbar,
    },
    styles: ['./styles.scss'],
});
