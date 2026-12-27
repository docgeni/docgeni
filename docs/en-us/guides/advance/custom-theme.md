---
title: Custom Theme
path: 'custom-theme'
order: 15
toc: content
---

Besides the built-in `default`, `angular`, and `vue` themes, Docgeni supports custom themes authored in a local directory, a single file, or an npm package. You can extend a built-in theme (or another custom theme), override styles only, replace individual page outlets, or swap the entire root layout while keeping existing document pages, component examples, and OpenAPI pages rendered by Docgeni's routes.

## Configuration

Set `theme` in `.docgenirc.ts` (or `.docgenirc.js`):

```ts
import type { DocgeniConfig } from '@docgeni/core';

export default {
    // 1. Built-in theme: 'default' | 'angular' | 'vue'
    // theme: 'vue',

    // 2. Local directory or single file (relative to repo root, starting with ./, ../, or absolute path)
    theme: './.docgeni/theme',

    // 3. npm package name (supports scoped packages and subpaths, e.g. '@my-org/docgeni-theme' or '@my-org/docgeni-theme/compact')
    // theme: 'docgeni-theme-brand',
} satisfies DocgeniConfig;
```

- **Local directory**: Resolves `package.json` first (`docgeni.theme` → `exports` → `fesm2022` / `esm2022` / `module` / `main`), then falls back to `index.ts`, `index.mts`, `index.js`, or `index.mjs`. When `styles` is not explicitly declared in the theme definition, a convention `styles.scss` or `styles.css` in the theme root is loaded automatically.
- **Local single file**: Point directly to a `.ts` / `.mts` / `.js` / `.mjs` file (extension optional), such as `./.docgeni/theme/index.ts`.
- **npm package**: Resolved from `node_modules` via `docgeni.theme`, `exports`, `fesm2022`, `esm2022`, `module`, `main`, or root `index.*`. Theme stylesheets can also be declared in `package.json` via `docgeni.styles` or `style`.

## Theme Definition (`defineTheme`)

A theme entry file must export a static theme definition object as its `default` export. Use `defineTheme` from `@docgeni/template` for full TypeScript type checking:

```ts
import { defineTheme } from '@docgeni/template';

export default defineTheme({
    name: 'brand',
    extends: 'vue',
    styles: ['./styles.scss'],
    themeConfig: {
        layout: 'sidebar',
        nav: {
            channel: true,
            action: true,
        },
        toc: 'content',
    },
    outlets: {
        // navbar: BrandNavbar,
        // sidebar: BrandSidebar,
        // home: BrandHome,
        // docPage: BrandDocPage,
        // componentPage: BrandComponentPage,
    },
    // layout: BrandLayout,
    // providers: [],
});
```

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Theme identifier used for the `dg-theme-<name>` class on `<body>`. Derived from the directory, file, or package name when omitted |
| `extends` | `string` | Base theme to extend: a built-in name (`'default'` / `'angular'` / `'vue'`), a relative path, or an npm package name. Multi-level inheritance is supported |
| `styles` | `string \| string[]` | Stylesheet path(s) relative to the entry file or theme root. Appended after the generated site's built-in styles in inheritance order |
| `themeConfig` | `Partial<DocgeniThemeConfig>` | Default layout, nav, TOC, footer, and search settings contributed by this theme |
| `outlets` | `Partial<DocgeniThemeOutlets>` | Standalone Angular components replacing specific page outlets |
| `layout` | `Type<unknown>` | Standalone Angular component replacing the entire root page layout |
| `providers` | `Array<Provider \| EnvironmentProviders>` | Additional Angular providers registered by the theme |

<alert type="info">Docgeni statically parses the default export object at build time to resolve `extends`, `styles`, and `themeConfig`. Keep these metadata fields as static literals rather than dynamically constructed expressions.</alert>

## Scenario 1: Extend a Built-in Theme and Override Styles Only

The lightest customization is extending a built-in theme (such as `vue` or `angular`) and overriding brand variables or CSS rules.

Directory layout:

```
.docgeni/theme/
├── index.ts
└── styles.scss
```

`.docgeni/theme/index.ts`:

```ts
import { defineTheme } from '@docgeni/template';

export default defineTheme({
    name: 'brand',
    extends: 'vue',
    styles: ['./styles.scss'],
});
```

`.docgeni/theme/styles.scss`:

```scss
body.dg-theme-brand {
    --dg-primary: #2563eb;
    --dg-link-color: #2563eb;
}

:root[theme='dark'] body.dg-theme-brand {
    --dg-primary: #60a5fa;
    --dg-link-color: #60a5fa;
}
```

When extending a built-in theme, Docgeni preserves both the inherited theme class and the child theme class on `<body>` (for example `dg-theme-vue dg-theme-brand`). All built-in light and dark rules from the base theme remain active, so you only need to write incremental overrides under `body.dg-theme-brand`.

## Scenario 2: Extend Built-in Layout and Components with Template Slots (`ThemeTemplateDef`)

When you only want to inject extra UI around existing regions (such as a site banner, version badge, custom navbar action, or doc feedback widget), you do not need to rewrite whole components. Wrap `Layout` (`<dg-layout>`) or any built-in outlet component and pass `<ng-template dgName="...">` using `ThemeTemplateDef`.

`<dg-layout>` and every built-in outlet component share the **exact same slot names and syntax**:

- **Global injection**: Wrap `<dg-layout>` in a custom `layout` component. Templates declared on `<dg-layout>` automatically propagate down the Angular DI tree across `<dg-theme-outlet>` and `<router-outlet>` to the matching built-in components.
- **Local injection**: Wrap an individual built-in component (such as `<dg-navbar>` or `<dg-doc-page>`) inside a custom `outlets.*` component using the same `<ng-template dgName="...">` directive. When both `<dg-layout>` and a local component define the same slot name, **the local definition takes precedence** while unoverridden slots continue inheriting from `<dg-layout>`.

### Inject Slots Globally via `<dg-layout>`

`.docgeni/theme/brand-layout.component.ts`:

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Layout, ThemeTemplateDef } from '@docgeni/template';

@Component({
    selector: 'brand-layout',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Layout, ThemeTemplateDef],
    template: `
        <dg-layout>
            <ng-template dgName="layout-top">
                <div class="brand-announcement">Docgeni 3.0 is out!</div>
            </ng-template>
            <ng-template dgName="navbar-brand-after">
                <span class="version-badge">v3</span>
            </ng-template>
            <ng-template dgName="doc-after">
                <div class="doc-feedback">Helpful? Let us know.</div>
            </ng-template>
        </dg-layout>
    `,
})
export class BrandLayout {}
```

### Inject Slots Locally on a Built-in Outlet Component

For example, adding a custom button to the navbar action bar without defining a custom `layout`:

`.docgeni/theme/brand-navbar.component.ts`:

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Navbar, ThemeTemplateDef } from '@docgeni/template';

@Component({
    selector: 'brand-navbar',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [Navbar, ThemeTemplateDef],
    host: {
        style: 'display: contents',
    },
    template: `
        <dg-navbar>
            <ng-template dgName="navbar-actions-before">
                <button type="button" class="action-icon action-icon-item">Feedback</button>
            </ng-template>
        </dg-navbar>
    `,
})
export class BrandNavbar {}
```

### Available Template Slots (`DocgeniThemeTemplateName`)

| Component | Slot Name (`dgName`) | Position |
| --- | --- | --- |
| `Layout` (`<dg-layout>`) | `layout-top` / `layout-bottom` | Top / bottom of the page shell |
| `Navbar` (`<dg-navbar>`) | `navbar-brand-before` / `navbar-brand-after` | Before / after brand logo & title |
| | `navbar-nav-before` / `navbar-nav-after` | Before / after channel navigation links |
| | `navbar-actions-before` / `navbar-actions-after` | Start / end of right-side action icons |
| `Sidebar` (`<dg-sidebar>`) | `sidebar-menu-before` / `sidebar-menu-after` | Before / after sidebar menu items |
| `Home` (`<dg-home>`) | `home-hero-before` / `home-hero-after` / `home-hero-actions-after` | Before / after hero section, end of hero actions |
| | `home-features-before` / `home-features-after` | Before / after features grid |
| `DocPage` (`<dg-doc-page>`) | `doc-top` / `doc-before` / `doc-after` / `doc-bottom` | Before header, before content, after content, after metadata |
| `TableOfContents` (`<dg-toc>`) | `toc-before` / `toc-after` | Before / after TOC list (can also be provided via `<dg-doc-page>` or `<dg-layout>`) |
| `ComponentViewer` (`<dg-component-viewer>`) | `component-header-before` / `component-header-after` / `component-bottom` | Before / after component header, bottom of component page |

## Scenario 3: Replace Individual Outlets (`outlets`)

Use `outlets` to replace one or more page regions. **Any outlet you do not provide continues using the inherited theme's default component.**

Supported outlets:

| Outlet | Default Component | Region |
| --- | --- | --- |
| `navbar` | `Navbar` | Top navigation bar |
| `sidebar` | `Sidebar` | Left sidebar menu |
| `home` | `Home` | Homepage (when `hero` or `features` is configured) |
| `docPage` | `DocPage` | Document page body (header, content, TOC, prev/next links) |
| `componentPage` | `ComponentViewer` | Component doc page body (Overview / Examples / API tabs and `<router-outlet>`) |

Inside custom outlet components, call `injectViewContext()` to access reactive signals for site config, channels, sidebar menus, active document, TOC links, locale, and appearance, and reuse public building blocks from `@docgeni/template` (`Logo`, `Search`, `LocalesSelector`, `AppearanceSwitcher`, `Footer`, `ContentViewer`, `TableOfContents`, `DocHeader`, `DocMeta`, `DocPagesLinks`, etc.).

Example: replace only the navbar while keeping every other `vue` outlet as default:

`.docgeni/theme/brand-navbar.component.ts`:

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
    injectViewContext,
    LocalesSelector,
    Logo,
    Search,
    AppearanceSwitcher,
} from '@docgeni/template';

@Component({
    selector: 'brand-navbar',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterLink, RouterLinkActive, Logo, Search, LocalesSelector, AppearanceSwitcher],
    template: `
        <header class="brand-navbar">
            <dg-logo />
            <nav class="brand-nav-links">
                @for (channel of view.channels(); track channel.path) {
                    <a [routerLink]="channel.path" routerLinkActive="active">
                        {{ channel.title }}
                    </a>
                }
            </nav>
            <div class="brand-nav-actions">
                @if (view.searchEnabled()) {
                    <dg-search />
                }
                @if (view.showLocales) {
                    <dg-locales-selector />
                }
                @if (view.appearanceEnabled) {
                    <dg-appearance-switcher />
                }
            </div>
        </header>
    `,
})
export class BrandNavbar {
    readonly view = injectViewContext();
}
```

`.docgeni/theme/index.ts`:

```ts
import { defineTheme } from '@docgeni/template';
import { BrandNavbar } from './brand-navbar.component';

export default defineTheme({
    name: 'brand',
    extends: 'vue',
    styles: ['./styles.scss'],
    outlets: {
        navbar: BrandNavbar,
    },
});
```

<alert type="info">When replacing the `componentPage` outlet, keep a `<router-outlet></router-outlet>` in your template so the Overview, Examples, and API child routes render properly.</alert>

## Scenario 4: Replace the Full Page Layout

When you need a completely bespoke page shell (such as a three-column layout) without wrapping `<dg-layout>`, set `layout` in your theme definition.

Include `<router-outlet></router-outlet>` in your layout component—document content, component examples (live previews and API pages), and OpenAPI pages continue to be rendered by Docgeni's existing route components. You can also embed `<dg-theme-outlet name="navbar" />` or `<dg-theme-outlet name="sidebar" />` to reuse outlets from the active theme chain.

`.docgeni/theme/brand-layout.component.ts`:

```ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { injectViewContext, ThemeOutlet } from '@docgeni/template';

@Component({
    selector: 'brand-layout',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterOutlet, ThemeOutlet],
    template: `
        <div class="brand-announcement">Welcome to {{ view.config.title }}</div>
        <div class="brand-shell">
            <dg-theme-outlet name="navbar" />
            <div class="brand-body">
                @if (!view.isStandalonePage() && view.sidebarMenus().length > 0) {
                    <aside class="brand-sidebar">
                        <dg-theme-outlet name="sidebar" />
                    </aside>
                }
                <main class="brand-main dg-scroll-container">
                    <router-outlet></router-outlet>
                </main>
            </div>
        </div>
    `,
})
export class BrandLayout {
    readonly view = injectViewContext();
}
```

`.docgeni/theme/index.ts`:

```ts
import { defineTheme } from '@docgeni/template';
import { BrandLayout } from './brand-layout.component';

export default defineTheme({
    name: 'brand-layout',
    extends: 'default',
    styles: ['./styles.scss'],
    layout: BrandLayout,
});
```

- Adding the `.dg-scroll-container` class to your main scroll container binds TOC scroll-spy to that element. If your custom layout scrolls on the browser window without `.dg-scroll-container`, `TocService` automatically falls back to `window`.
- Even with a custom `layout`, `<dg-root>` keeps `view.channel()`, `view.sidebarMenus()`, and `view.isStandalonePage()` synchronized on route changes.

## Publishing an npm Theme Package

To share a custom theme across repositories, publish it as an npm package (building with `ng-packagr` is recommended for Angular component libraries):

Example `package.json`:

```json
{
    "name": "@my-org/docgeni-theme-brand",
    "version": "1.0.0",
    "exports": {
        ".": {
            "types": "./index.d.ts",
            "default": "./fesm2022/my-org-docgeni-theme-brand.mjs"
        },
        "./styles.css": "./styles.css"
    },
    "docgeni": {
        "theme": "./fesm2022/my-org-docgeni-theme-brand.mjs",
        "styles": ["./styles.css"]
    },
    "peerDependencies": {
        "@angular/common": ">=19.0.0",
        "@angular/core": ">=19.0.0",
        "@angular/router": ">=19.0.0",
        "@docgeni/template": ">=3.0.0"
    }
}
```

After installing the package in a docs repository, configure its package name in `.docgenirc.ts`:

```ts
export default {
    theme: '@my-org/docgeni-theme-brand',
};
```

> If `styles` is explicitly declared in `defineTheme({ styles: [...] })`, it takes precedence over `package.json`. Otherwise Docgeni falls back to `package.json`'s `docgeni.styles`, then `style`, and finally convention `styles.scss` / `styles.css` in the theme root directory.

## Configuration Precedence

When base themes, child themes, and `.docgenirc.ts` all declare `themeConfig`, values are resolved in the following order (highest to lowest):

1. Explicit `themeConfig` (and top-level `toc` / `footer`) in `.docgenirc.ts`
2. Explicit `mode` in `.docgenirc.ts` (for `layout` and `nav.channel` only)
3. Active custom theme's `themeConfig`
4. Inherited base theme's `themeConfig`
5. Docgeni defaults

Stylesheets are loaded in order: generated site built-in styles (`src/styles.scss`) → inherited base theme styles → active custom theme styles, ensuring child theme styles override base and built-in styles.

## Public APIs (`@docgeni/template`)

- **Theme authoring & slots**: `defineTheme`, `Layout`, `ThemeOutlet`, `ThemeTemplateDef`, `DocgeniThemeDefinition`, `DocgeniThemeOutletName`, `DocgeniThemeOutlets`, `DocgeniThemeTemplateName`
- **Reactive view context**: `injectViewContext()` (`DocgeniViewContext`)
- **Reusable components**: `Navbar`, `Sidebar`, `Footer`, `Logo`, `Search`, `LocalesSelector`, `AppearanceSwitcher`, `Home`, `DocPage`, `ComponentViewer`, `ContentViewer`, `TableOfContents`, `DocHeader`, `DocMeta`, `DocPagesLinks`

See [Global Configuration](/en-us/configuration/global#theme) for full site configuration options.
