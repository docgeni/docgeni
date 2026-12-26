import { InjectionToken, Type, inject, Injectable } from '@angular/core';
import { Navbar } from '../shared/navbar/navbar.component';
import { Sidebar } from '../shared/sidebar/sidebar.component';
import { DefaultHome } from '../pages/home/default-home.component';
import { DefaultDocPage } from '../pages/doc-viewer/default-doc-page.component';
import { ComponentViewer } from '../pages/component-viewer/component-viewer.component';

export type DocgeniThemeOutletName = 'navbar' | 'sidebar' | 'home' | 'docPage' | 'componentPage';

export interface DocgeniThemeOutlets {
    navbar: Type<unknown>;
    sidebar: Type<unknown>;
    home: Type<unknown>;
    docPage: Type<unknown>;
    componentPage: Type<unknown>;
}

export const DEFAULT_THEME_OUTLETS: DocgeniThemeOutlets = {
    navbar: Navbar,
    sidebar: Sidebar,
    home: DefaultHome,
    docPage: DefaultDocPage,
    componentPage: ComponentViewer,
};

export const THEME_OUTLETS = new InjectionToken<Partial<DocgeniThemeOutlets>>('DOCGENI_THEME_OUTLETS');

@Injectable({
    providedIn: 'root',
})
export class ThemeOutletRegistry {
    private readonly overrides = inject(THEME_OUTLETS, { optional: true }) ?? {};

    resolve(name: DocgeniThemeOutletName): Type<unknown> {
        return this.overrides[name] ?? DEFAULT_THEME_OUTLETS[name];
    }
}
