import { InjectionToken, Type, inject, Injectable } from '@angular/core';
import { NavbarComponent } from '../shared/navbar/navbar.component';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';
import { DefaultHomeComponent } from '../pages/home/default-home.component';
import { DefaultDocPageComponent } from '../pages/doc-viewer/default-doc-page.component';
import { ComponentViewerComponent } from '../pages/component-viewer/component-viewer.component';

export type DocgeniThemeOutletName = 'navbar' | 'sidebar' | 'home' | 'docPage' | 'componentPage';

export interface DocgeniThemeOutlets {
    navbar: Type<unknown>;
    sidebar: Type<unknown>;
    home: Type<unknown>;
    docPage: Type<unknown>;
    componentPage: Type<unknown>;
}

export const DEFAULT_THEME_OUTLETS: DocgeniThemeOutlets = {
    navbar: NavbarComponent,
    sidebar: SidebarComponent,
    home: DefaultHomeComponent,
    docPage: DefaultDocPageComponent,
    componentPage: ComponentViewerComponent,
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
