import { Type, inject, Injectable } from '@angular/core';
import { Navbar } from '../shared/navbar/navbar.component';
import { Sidebar } from '../shared/sidebar/sidebar.component';
import { Footer } from '../shared/footer/footer.component';
import { TableOfContents } from '../shared/toc/toc.component';
import { Home } from '../pages/home/home.component';
import { DocPage } from '../pages/doc-viewer/doc-page.component';
import { ComponentPage } from '../pages/component-page/component-page.component';
import { DocgeniThemeOutletName, DocgeniThemeOutlets, THEME_OUTLETS } from './theme';

export { THEME_OUTLETS, type DocgeniThemeOutletName, type DocgeniThemeOutlets };

export const DEFAULT_THEME_OUTLETS: DocgeniThemeOutlets = {
    navbar: Navbar,
    sidebar: Sidebar,
    toc: TableOfContents,
    footer: Footer,
    home: Home,
    docPage: DocPage,
    componentPage: ComponentPage,
};

@Injectable({
    providedIn: 'root',
})
export class ThemeOutletRegistry {
    private readonly overrides = inject(THEME_OUTLETS, { optional: true }) ?? {};

    resolve(name: DocgeniThemeOutletName): Type<unknown> {
        return this.overrides[name] ?? DEFAULT_THEME_OUTLETS[name];
    }
}
