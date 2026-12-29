---
title: Theme
path: 'theme'
order: 5
toc: content
---

The Docgeni theme system is built around three options: `theme`, `themeConfig`, and `appearance`:

- `theme`: selects the site theme. Built-in themes are `default`, `angular`, `vue`, `react`, and `ai`; local paths and npm theme packages are also supported
- `themeConfig`: configures the site layout (`layout`), navbar (`navbar`), table of contents (`toc` and `tocLevels`), footer (`footer`), search (`search`), and social links (`socialLinks`)
- `appearance`: enables light / dark / system appearance switching

## Quick Start

Configure `theme` and `themeConfig` in `.docgenirc.ts` (or `.docgenirc.js`):

```ts
import type { DocgeniConfig } from '@docgeni/core';

export default {
    theme: 'vue',
    appearance: true,
    themeConfig: {
        layout: 'sidebar',
        navbar: {
            nav: true,
            actions: true,
        },
        toc: 'content',
        tocLevels: [1, 4],
        search: {
            provider: 'local',
        },
    },
} satisfies DocgeniConfig;
```

## Choose a Theme with `theme`

`theme` defaults to `'default'` and supports the following built-in themes:

| Theme | Style | Default `themeConfig` |
| --- | --- | --- |
| `default` | Classic default theme with a white navbar and clean sidebar, TOC, and content styles | Inherits from `mode` / `themeConfig` |
| `angular` | Angular documentation style with Angular brand colors, DM Mono code font, gradient active tabs, and heading links | Inherits from `mode` / `themeConfig` |
| `vue` | VitePress / Vue documentation style with Vue green accents and light / dark appearances | `layout: 'sidebar'`, `navbar: { nav: true, actions: true }`, `toc: 'content'` |
| `react` | React documentation (react.dev) style with cyan-blue accents, pill search, and rounded cards | `layout: 'site'`, `navbar: { nav: true, actions: true }`, `toc: 'content'` |
| `ai` | Cinematic dark AI theme with purple / pink neon gradients, glass panels, serif headings, and light / dark appearances | `layout: 'site'`, `navbar: { nav: true, actions: true }`, `toc: 'content'` |

Switching themes only requires changing `theme`:

```ts
export default {
    theme: 'react',
};
```

`vue`, `react`, and `ai` ship their own default layout configuration; any explicit `themeConfig` in `.docgenirc.ts` overrides those theme defaults. See [Global Configuration](/en-us/configuration/global#theme) for the full description of each built-in theme.

### Theme Previews

The screenshots below are taken from the Docgeni documentation site started locally (the actual local address is `http://localhost:4600`). For presentation, the browser address bar in the screenshots uses `docgeni.com`:

<tabs mode="simple">
  <tab label="Default">

**Default**: classic default theme with a white navbar and clean sidebar, TOC, and content styles.

![](assets/images/themes/theme-default.jpg)

  </tab>
  <tab label="Angular">

**Angular**: Angular documentation style with Angular brand colors, DM Mono code font, and gradient active interactions.

![](assets/images/themes/theme-angular.jpg)

  </tab>
  <tab label="Vue">

**Vue**: VitePress / Vue documentation style with Vue green accents and light / dark appearances.

![](assets/images/themes/theme-vue.jpg)

  </tab>
  <tab label="React">

**React**: React documentation (react.dev) style with cyan-blue accents, pill search, and rounded cards.

![](assets/images/themes/theme-react.jpg)

  </tab>
  <tab label="AI">

**AI**: cinematic dark AI theme with purple / pink neon gradients, glass panels, and serif headings (dark appearance).

![](assets/images/themes/theme-ai.jpg)

  </tab>
</tabs>

> The custom navbar and theme switcher in the screenshots are demo features of the documentation site itself; set `theme` to the corresponding theme name in your site to get the same theme style.

## Configure the Site with `themeConfig`

`themeConfig` is the unified configuration entry for layout and presentation. It supports `layout`, `navbar`, `toc`, `tocLevels`, `footer`, `search`, and `socialLinks`. Every field is optional; omitted fields use the defaults provided by the active theme:

```ts
export default {
    theme: 'angular',
    themeConfig: {
        layout: 'site',
        navbar: {
            nav: true,
            actions: true,
        },
        toc: 'content',
        tocLevels: [1, 4],
        footer: 'Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode',
        search: {
            disable: false,
            provider: 'local',
        },
        socialLinks: [{ icon: 'github', link: 'https://github.com/docgeni/docgeni' }],
    },
};
```

### themeConfig.layout

- Type: `sidebar` | `site`
- Controls the overall site layout

| Value | Effect |
| --- | --- |
| `site` | Top navbar layout. Logo, title, search, navigation, and actions live in the top navbar; the sidebar lists the active channel's menu |
| `sidebar` | Left-right layout. Document pages show logo, title, and menu in the left sidebar with a navbar above the right column; standalone pages such as the homepage hide the sidebar |

```ts
export default {
    themeConfig: {
        layout: 'sidebar',
    },
};
```

### themeConfig.navbar

- Type: `boolean | { nav?: boolean; actions?: boolean }`
- Controls top-level navigation links and the actions area in the navbar

| Option | Effect |
| --- | --- |
| `navbar: false` | Shorthand for `{ nav: false, actions: false }`; hides the whole navbar on document pages |
| `navbar: true` | Shorthand for `{ nav: true, actions: true }` |
| `navbar.nav` | When `true`, first-level channel navigation appears in the top navbar; when `false`, first-level folders appear as categories in the sidebar |
| `navbar.actions` | When `true`, search, locale, appearance, repo link, and `socialLinks` icons appear on the right of the navbar; when `false`, they move to the bottom of the sidebar and the navbar actions area is hidden (the homepage is unaffected) |

```ts
export default {
    themeConfig: {
        // Show first-level nav on top and actions on the right
        navbar: {
            nav: true,
            actions: true,
        },
        // Hide the entire navbar on document pages
        // navbar: false,
    },
};
```

### themeConfig.toc

- Type: `content` | `menu` | `false` | `hidden`
- Default: `content`
- Controls where the document table of contents is shown. Page front matter `toc` overrides this value

- `content`: shown on the right side of the content area
- `menu`: shown in the left menu, under the active document entry
- `false` / `hidden`: TOC is hidden

### themeConfig.tocLevels

- Type: `[number, number]`
- Default: `[1, 4]`
- Controls the heading level range included in the TOC (1–6). Page front matter `tocLevels` overrides this value

```ts
export default {
    themeConfig: {
        // Show level 2 to level 4 headings only
        tocLevels: [2, 4],
    },
};
```

### themeConfig.footer

- Type: `string`
- Default: `null`
- Footer HTML content

```ts
export default {
    themeConfig: {
        footer: 'Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode',
    },
};
```

### themeConfig.search

- Type: `DocgeniSearchConfig`
- Default: `{ disable: false, provider: 'local' }`
- Search behavior configuration

- `disable`: set to `true` to hide the search box and disable search
- `provider`: `'local'` uses the built-in local full-text search (default); `'algolia'` uses Algolia DocSearch. When omitted, a valid `algolia` config is used if present; otherwise it falls back to local search

```ts
export default {
    themeConfig: {
        search: {
            disable: false,
            provider: 'local',
        },
    },
};
```

### themeConfig.socialLinks <label>3.1.0+</label>

- Type: `DocgeniSocialLink[]`
- Default: `[]`
- Renders social icon links in the right-side navbar actions. Built-in icons include `github`, `x`, `twitter`, `discord`, `facebook`, `instagram`, `linkedin`, `youtube`, `slack`, and `telegram`; use `{ svg: '<svg ...>' }` for a custom icon. Each link opens in a new window with `rel="noopener noreferrer"` and uses `ariaLabel` (falling back to the icon name) as its accessible name. `repoUrl` GitHub icon behavior is preserved; when `repoUrl` and a `socialLinks` `github` entry point to the same URL (ignoring surrounding whitespace and trailing `/`), only one icon is rendered, while different URLs keep both icons, and `locales.<key>.themeConfig.socialLinks` overrides the root list

```ts
export default {
    themeConfig: {
        socialLinks: [
            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
            { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
        ],
    },
};
```

## Appearance Mode

- `appearance`: `boolean`, default `false`
- When enabled, an appearance switcher appears in the navbar with light, dark, and system options; the choice is stored in browser local storage
- The legacy `switchTheme` option still works but is deprecated; `appearance` wins when both are set

```ts
export default {
    theme: 'ai',
    appearance: true,
};
```

With appearance enabled, the root element toggles a `theme` attribute between light and dark; themes can style both appearances via `body.dg-theme-<name>` and `:root[theme='dark'] body.dg-theme-<name>`. See [Global Configuration](/en-us/configuration/global#theme) for all options.

## Color Variables

Docgeni centralizes its base colors as CSS custom properties in `theme.scss` from `@docgeni/template` (`packages/template/src/styles/theme.scss` in the repository): light defaults live under `:root`, and dark appearance values live under `:root[theme='dark']`. Component styles reference them through `var(--dg-*)`, so you can override colors at runtime in global styles or custom themes without recompiling Sass.

Common variables:

| Variable | Description |
| --- | --- |
| `--dg-primary` / `--dg-primary-light` | System primary color / primary highlight or hover color (used across buttons, links, active states, and other interactions) |
| `--dg-brand-primary` | Optional brand primary color; falls back to `--dg-primary` when unset and is used for brand-related styles when configured |
| `--dg-link-color` | Link color, matching the primary color by default |
| `--dg-success` / `--dg-info` / `--dg-warning` / `--dg-danger` | Semantic status colors |
| `--dg-gray-10` ~ `--dg-gray-800` | Neutral color scale |
| `--dg-bg-default` ~ `--dg-bg-quinary`, `--dg-bg-color` | Background scale and main background |
| `--dg-text-color` | Primary text color |
| `--dg-white` / `--dg-black` | Pure white / pure black |
| `--dg-hero-banner-bg-color` / `--dg-hero-launch-title-color` | Homepage banner and title colors |
| `--dg-navbar-box-shadow` / `--dg-dropdown-box-shadow` | Navbar and dropdown shadows |

Site-wide overrides can be declared directly in global styles:

```scss
:root {
    --dg-primary: #2563eb;
    --dg-link-color: #2563eb;
    // Optional: configure only when the brand color differs from the system primary color
    --dg-brand-primary: #7c3aed;
}

:root[theme='dark'] {
    --dg-primary: #60a5fa;
    --dg-link-color: #60a5fa;
    --dg-brand-primary: #a78bfa;
}
```

You can also scope overrides to the active custom theme with `body.dg-theme-<name>`, where `<name>` is the `name` passed to `defineTheme`. For a theme named `my-custom`:

```scss
body.dg-theme-my-custom {
    --dg-primary: #2563eb;
    --dg-brand-primary: #7c3aed;
    --dg-success: #16a34a;
    --dg-link-color: #2563eb;
}

:root[theme='dark'] body.dg-theme-my-custom {
    --dg-primary: #60a5fa;
    --dg-brand-primary: #a78bfa;
    --dg-success: #4ade80;
    --dg-link-color: #60a5fa;
}
```

- Global overrides use `:root` (or `body`) and affect the whole site; overrides inside a custom theme use `body.dg-theme-<name>` and only apply to that theme, which fits multi-theme coexistence and inheritance.
- For dark mode, use `:root[theme='dark']` and `:root[theme='dark'] body.dg-theme-<name>` respectively; their selectors have higher specificity than light rules.
- `--dg-primary` is the system-wide interaction primary color. Configure `--dg-brand-primary` only when the brand color needs to differ from it; when unset it automatically falls back to `--dg-primary`.
- The `default` theme consumes these variables directly; `vue` / `react` / `angular` / `ai` also maintain their own design tokens (such as `--vp-*` and `--react-*`), so overriding those themes requires overriding their brand tokens as well.

## Configuration Precedence

When site config, theme defaults, and the legacy `mode` are all present, precedence from highest to lowest is:

1. Explicit `themeConfig` (and top-level `toc` / `footer`) in site config
2. Explicit `mode` in site config (affects only `layout` and `navbar.nav`; `mode` is deprecated, prefer `themeConfig` or theme defaults)
3. Active theme default `themeConfig`
4. Docgeni defaults

## Custom Themes

Besides using built-in themes directly, Docgeni supports custom themes authored in a local directory, a single file, or an npm package. You can extend a built-in theme (or another custom theme), override styles only, inject UI via template slots, replace individual page outlets, or swap the entire root layout while keeping existing document pages, component examples, and OpenAPI pages rendered by Docgeni's routes.

### Specify a Custom Theme

Set `theme` in `.docgenirc.ts` (or `.docgenirc.js`):

```ts
import type { DocgeniConfig } from '@docgeni/core';

export default {
    // 1. Built-in theme: 'default' | 'angular' | 'vue' | 'react' | 'ai'
    // theme: 'vue',

    // 2. Local directory or single file (relative to repo root, starting with ./, ../, or absolute path)
    theme: './.docgeni/theme',

    // 3. npm package name (supports scoped packages and subpaths, e.g. '@my-org/docgeni-theme' or '@my-org/docgeni-theme/compact')
    // theme: 'docgeni-theme-brand',
} satisfies DocgeniConfig;
```

- **Local directory**: Resolves `package.json` first (`docgeni.theme` → `exports` → `fesm2022` / `esm2022` / `module` / `main`), then falls back to `index.ts`, `index.mts`, `index.js`, or `index.mjs`. When `styles` is not explicitly declared in the theme definition, a convention `styles.scss`, `styles.less`, `styles.sass`, or `styles.css` in the theme root is loaded automatically.
- **Local single file**: Point directly to a `.ts` / `.mts` / `.js` / `.mjs` file (extension optional), such as `./.docgeni/theme/index.ts`.
- **npm package**: Resolved from `node_modules` via `docgeni.theme`, `exports`, `fesm2022`, `esm2022`, `module`, `main`, or root `index.*`. Theme stylesheets can also be declared in `package.json` via `docgeni.styles` or `style`.

### Theme Definition (`defineTheme`)

A theme entry file must export a static theme definition object as its `default` export. Use `defineTheme` from `@docgeni/template` for full TypeScript type checking:

```ts
import { defineTheme } from '@docgeni/template';

export default defineTheme({
    name: 'my-custom',
    extends: 'vue',
    styles: ['./styles.scss'],
    themeConfig: {
        layout: 'sidebar',
        navbar: {
            nav: true,
            actions: true,
        },
        toc: 'content',
    },
    outlets: {
        // navbar: BrandNavbar,
        // sidebar: BrandSidebar,
        // footer: BrandFooter,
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
| `extends` | `string` | Base theme to extend: a built-in name (`'default'` / `'angular'` / `'vue'` / `'react'` / `'ai'`), a relative path, or an npm package name. Multi-level inheritance is supported |
| `styles` | `string \| string[]` | Stylesheet path(s) relative to the entry file or theme root. Appended after the generated site's built-in styles in inheritance order |
| `themeConfig` | `Partial<DocgeniThemeConfig>` | Default layout, nav, TOC, footer, and search settings contributed by this theme |
| `outlets` | `Partial<DocgeniThemeOutlets>` | Standalone Angular components replacing specific page outlets |
| `layout` | `Type<unknown>` | Standalone Angular component replacing the entire root page layout |
| `providers` | `Array<Provider \| EnvironmentProviders>` | Additional Angular providers registered by the theme |

<alert type="info">Docgeni statically parses the default export object at build time to resolve `extends`, `styles`, and `themeConfig`. Keep these metadata fields as static literals rather than dynamically constructed expressions.</alert>

### Extend a Built-in Theme and Override Styles Only

The lightest customization is extending the `default` theme and overriding brand colors, semantic colors, fonts, or local styles:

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
    name: 'my-custom',
    extends: 'default',
    styles: ['./styles.scss'],
});
```

`.docgeni/theme/styles.scss`:

```scss
body.dg-theme-my-custom {
    --dg-primary: #2563eb;
    --dg-primary-light: #1d4ed8;
    --dg-brand-primary: #7c3aed;
    --dg-link-color: #2563eb;
    --dg-success: #16a34a;
}

:root[theme='dark'] body.dg-theme-my-custom {
    --dg-primary: #60a5fa;
    --dg-primary-light: #93c5fd;
    --dg-brand-primary: #a78bfa;
    --dg-link-color: #60a5fa;
    --dg-success: #4ade80;
}
```

`name: 'my-custom'` in the theme definition generates the `dg-theme-my-custom` class on `<body>`, so the example styles use `body.dg-theme-my-custom` to target only this theme. To apply variables globally across all themes, override them on `:root` or `body` in global styles instead.

When extending a built-in theme, Docgeni preserves both the inherited theme class and the child theme class on `<body>`. All built-in light and dark rules from the base theme remain active, so you only need to write incremental overrides for `body.dg-theme-my-custom` in your custom theme styles. When extending `vue` / `react` / `angular` / `ai`, also override their design tokens as needed (such as `--vp-c-brand-1` or `--react-link`) in addition to `--dg-*`.

### Extend Built-in Layout and Components with Template Slots (`ThemeTemplateDef`)

When you only want to inject extra UI around existing regions (such as a site banner, version badge, custom navbar action, or doc feedback widget), you do not need to rewrite whole components. Wrap `Layout` (`<dg-layout>`) or any built-in outlet component and pass `<ng-template dgName="...">` using `ThemeTemplateDef`.

`<dg-layout>` and every built-in outlet component share the **exact same slot names and syntax**:

- **Global injection**: Wrap `<dg-layout>` in a custom `layout` component. Templates declared on `<dg-layout>` automatically propagate down the Angular DI tree across `<dg-theme-outlet>` and `<router-outlet>` to the matching built-in components.
- **Local injection**: Wrap an individual built-in component (such as `<dg-navbar>` or `<dg-doc-page>`) inside a custom `outlets.*` component using the same `<ng-template dgName="...">` directive. When both `<dg-layout>` and a local component define the same slot name, **the local definition takes precedence** while unoverridden slots continue inheriting from `<dg-layout>`.

#### Inject Slots Globally via `<dg-layout>`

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
            <ng-template dgName="layout-before">
                <div class="brand-announcement">Docgeni 3.0 is out!</div>
            </ng-template>
            <ng-template dgName="navbar-brand-after">
                <span class="version-badge">v3</span>
            </ng-template>
            <ng-template dgName="doc-content-after">
                <div class="doc-feedback">Helpful? Let us know.</div>
            </ng-template>
        </dg-layout>
    `,
})
export class BrandLayout {}
```

The screenshot below shows a running example that overrides theme color variables and injects an announcement bar, version badge, and document feedback through the `layout-before`, `navbar-brand-after`, and `doc-content-after` slots (captured from the documentation site started locally; the browser address bar displays `docgeni.com`):

![](assets/images/themes/custom-theme-preview.jpg)

#### Inject Slots Locally on a Built-in Outlet Component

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
                <a class="brand-feedback-link" href="https://github.com/docgeni/docgeni/issues" target="_blank">Feedback</a>
            </ng-template>
        </dg-navbar>
    `,
})
export class BrandNavbar {}
```

<alert type="info">When wrapping a built-in component (such as `<dg-navbar>`, `<dg-sidebar>`, or `<dg-footer>`) inside a custom `outlets.*` component, add `host: { style: 'display: contents' }` so the wrapper host element does not interfere with `<dg-layout>` flex/grid layout or CSS selectors. Use a custom class for text buttons instead of `.action-icon`, which is sized for 32×32 icon buttons.</alert>

#### Available Template Slots (`DocgeniThemeTemplateName`)

| Component | Slot Name (`dgName`) | Position |
| --- | --- | --- |
| `Layout` (`<dg-layout>`) | `layout-before` / `layout-after` | Before / after the whole layout container |
| `Navbar` (`<dg-navbar>`) | `navbar-brand-before` / `navbar-brand-after` | Before / after brand logo & title |
| | `navbar-nav-before` / `navbar-nav-after` | Before / after channel navigation links |
| | `navbar-actions-before` / `navbar-actions-after` | Start / end of right-side action icons |
| `Sidebar` (`<dg-sidebar>`) | `sidebar-header-before` / `sidebar-header-after` | Before / after sidebar header (logo & title); renders only for `layout: 'sidebar'` |
| | `sidebar-menu-before` / `sidebar-menu-after` | Before / after sidebar menu items |
| | `sidebar-actions-before` / `sidebar-actions-after` | Before / after the bottom sidebar actions area |
| `Footer` (`<dg-footer>`) | `footer-before` / `footer-after` | Before / after footer HTML (renders even when `themeConfig.footer` is empty) |
| `Home` (`<dg-home>`) | `home-hero-before` / `home-hero-after` | Before / after the hero section |
| | `home-hero-actions-before` / `home-hero-actions-after` | Before / after hero actions; renders only when `hero` is configured |
| | `home-features-before` / `home-features-after` | Before / after features grid |
| | `home-content-before` / `home-content-after` | Before / after bottom extra-content |
| `DocPage` (`<dg-doc-page>`) | `doc-header-before` / `doc-content-before` / `doc-content-after` / `doc-after` | Before header, before content, after content, after metadata |
| `TableOfContents` (`<dg-toc>`) | `toc-before` / `toc-after` | Before / after TOC list (applies to the default TOC component; can also be provided via `<dg-toc>`, `<dg-doc-page>`, or `<dg-layout>`) |
| `ComponentPage` (`<dg-component-page>`) | `component-header-before` / `component-header-after` / `component-content-before` / `component-content-after` / `component-after` | Before / after component header, before / after component child page content (Overview / Examples / API), bottom of page (after metadata) |

> **Rendering prerequisites**:
> - `layout-before` / `layout-after` always render outside the whole layout container.
> - `navbar-brand-*` renders in `layout: 'site'` or on standalone pages (such as the homepage). In `layout: 'sidebar'`, doc pages render the brand inside the sidebar header—use `sidebar-header-*` there.
> - `navbar-nav-*` renders only when channel navigation is visible (`navbar.nav: true` or standalone pages); `navbar-actions-*` renders only when navbar actions are visible.
> - `sidebar-header-*` renders only for `layout: 'sidebar'`; `site` layout has no sidebar header—use `navbar-brand-*` for top branding.
> - `sidebar-actions-*` always renders at the bottom of the sidebar; the built-in action items inside render only when `navbar.actions: false`.
> - `home-hero-*` and `home-hero-actions-*` render only when `hero` is configured; `home-features-*` and `home-content-*` always render.
> - `component-header-*` renders only when a component doc item resolves; `component-content-*` wraps `<router-outlet>`; `component-after` always renders.
> - `toc-before` / `toc-after` render only when the active document has TOC headings and TOC is not hidden, and apply only to the default `TableOfContents`; if you replace the TOC via `outlets.toc`, provide content inside your custom component.

### Replace Individual Outlets (`outlets`)

Use `outlets` to replace one or more page regions. **Any outlet you do not provide continues using the inherited theme's default component.**

Supported outlets:

| Outlet | Default Component | Region |
| --- | --- | --- |
| `navbar` | `Navbar` | Top navigation bar |
| `sidebar` | `Sidebar` | Left sidebar menu |
| `toc` | `TableOfContents` | Table of contents component (document page TOC, sidebar menu TOC, component docs TOC) |
| `footer` | `Footer` | Footer on document pages and homepage |
| `home` | `Home` | Homepage (when `hero` or `features` is configured) |
| `docPage` | `DocPage` | Document page body (header, content, TOC, prev/next links) |
| `componentPage` | `ComponentPage` | Component doc page body (Overview / Examples / API tabs and `<router-outlet>`) |

Inside custom outlet components, call `injectViewContext()` to access reactive signals for site config, channels, sidebar menus, active document, TOC links, locale, and appearance, and reuse public building blocks from `@docgeni/template` (`Logo`, `Search`, `LocalesSelector`, `AppearanceSwitcher`, `Footer`, `ContentViewer`, `TableOfContents`, `DocHeader`, `DocMeta`, `DocPagesLinks`, `TranslatePipe`, etc.).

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
    name: 'my-custom',
    extends: 'vue',
    styles: ['./styles.scss'],
    outlets: {
        navbar: BrandNavbar,
    },
});
```

<alert type="info">When replacing the `componentPage` outlet, keep a `<router-outlet></router-outlet>` in your template so the Overview, Examples, and API child routes render properly.</alert>

### Replace the Full Page Layout

When you need a completely bespoke page shell (such as a three-column layout) without wrapping `<dg-layout>`, set `layout` in your theme definition.

Include `<router-outlet></router-outlet>` in your layout component—document content, component examples (live previews and API pages), and OpenAPI pages continue to be rendered by Docgeni's existing route components. You can also embed `<dg-theme-outlet name="navbar" />`, `<dg-theme-outlet name="sidebar" />`, or `<dg-theme-outlet name="footer" />` to reuse outlets from the active theme chain.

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

### Publishing an npm Theme Package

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

> If `styles` is explicitly declared in `defineTheme({ styles: [...] })`, it takes precedence over `package.json`. Otherwise Docgeni falls back to `package.json`'s `docgeni.styles`, then `style`, and finally convention `styles.scss` / `styles.less` / `styles.sass` / `styles.css` in the theme root directory.

### Custom Theme Configuration Precedence and Style Order

When base themes, child themes, and `.docgenirc.ts` all declare `themeConfig`, values are resolved in the following order (highest to lowest):

1. Explicit `themeConfig` (and top-level `toc` / `footer`) in `.docgenirc.ts`
2. Explicit `mode` in `.docgenirc.ts` (for `layout` and `navbar.nav` only)
3. Active custom theme's `themeConfig`
4. Inherited base theme's `themeConfig`
5. Docgeni defaults

Stylesheets are loaded in order: generated site built-in styles (`src/styles.scss`) → extra `publicDir` styles (such as `styles.less`) → `build.styles` → inherited base theme styles → active custom theme styles, ensuring child theme styles override base and built-in styles.

### Public APIs (`@docgeni/template`)

#### View Context (`injectViewContext()` → `DocgeniViewContext`)

| Member | Type | Description |
| --- | --- | --- |
| `config` / `locales` / `showLocales` / `appearanceEnabled` | Readonly properties | Site config, configured locales, whether locale switcher is shown, whether appearance switching is enabled |
| `theme` / `themeConfig` / `layout` | `Signal` | Active theme name, resolved `themeConfig`, active layout (`'site' \| 'sidebar'`) |
| `channelNav` / `actionNav` / `searchEnabled` / `footerHtml` | `Signal` | Channel nav flag, navbar action bar flag, search enabled flag, footer HTML string |
| `locale` / `isDefaultLocale` / `localeDir` / `appearance` / `isDark` | `Signal` | Active locale key, default-locale flag, text direction (`'ltr' \| 'rtl'`), appearance mode, active dark-mode flag |
| `homeMeta` | `Signal<HomeDocMeta \| undefined>` | Homepage metadata (`hero`, `features`, `contentPath`) |
| `navs` / `channels` / `docItems` / `channel` / `sidebarMenus` | `Signal` | Full nav tree, top-level channels, flattened doc items, active channel, sidebar menu items |
| `docItem` / `componentDocItem` / `docPages` | `Signal` | Active doc item, active component doc item, previous/next doc links |
| `isStandalonePage` / `hasContentToc` / `showSidebar` | `Signal<boolean>` | Standalone page flag, inline TOC availability, responsive sidebar drawer state |
| `tocLinks` / `activeTocLink` | `Signal` | Active document TOC links and scroll-spy active link |
| `setAppearance(mode)` / `setTheme(name)` / `setThemeConfig(patch)` | Methods | Update appearance, theme (preserving inherited body classes for chained themes), and layout config at runtime |
| `setLocale(locale, options?)` | Method | Switch locale through client-side routing and refresh site navigation (pass `{ reload: true }` to force a full page reload) |
| `toggleSidebar()` / `closeSidebar()` / `scrollToAnchor(id)` | Methods | Toggle/close responsive sidebar drawer, scroll active document to heading anchor `id` |
| `getAssetsContentPath(path)` | Method | Resolve a relative path under `assets/content/` |

#### Reusable Building-Block Components & Pipe

| Export | Selector / Pipe | Inputs & Notes |
| --- | --- | --- |
| `DocHeader` | `<dg-doc-header>` | Optional `title` / `subtitle` / `version`; defaults to active `docItem` |
| `ContentViewer` | `<dg-content-viewer>` | Optional `docItem` / `url` / `content`; defaults to active `docItem` |
| `DocPagesLinks` | `<dg-doc-pages-links>` | Optional `docPages`; defaults to active `docPages()` and updates reactively on navigation |
| `DocMeta` | `<dg-doc-meta>` | Optional `docItem`; defaults to active `docItem` to show build-time contributors, last updated date, and the edit-this-page link |
| `TableOfContents` | `<dg-toc>` | Optional `container` (defaults to `'.dg-scroll-container'`), supports `toc-before` / `toc-after` |
| `Footer` | `<dg-footer>` | Reactively renders `themeConfig.footer`, supports `footer-before` / `footer-after` |
| `Logo` / `Search` / `LocalesSelector` / `AppearanceSwitcher` | `<dg-logo>` / `<dg-search>` / `<dg-locales-selector>` / `<dg-appearance-switcher>` | Zero-input building blocks wired to site context |
| `Navbar` / `Sidebar` / `Footer` / `TableOfContents` / `Home` / `DocPage` / `ComponentPage` / `Layout` | `<dg-navbar>`, etc. | Default outlets and root layout; all support zero-input usage and `ThemeTemplateDef` slots |
| `TranslatePipe` | `dgTranslate` | Built-in UI translation pipe (e.g. `'PRE_PAGE' \| dgTranslate`) |

#### Theme Authoring & Type Exports

`defineTheme`, `ThemeOutlet`, `ThemeTemplateDef`, `DocgeniThemeDefinition`, `DocgeniThemeOutletName`, `DocgeniThemeOutlets`, `DocgeniThemeTemplateName`, `DocgeniViewContext`, `DocgeniDocPages`, `TocLink`.

See [Global Configuration](/en-us/configuration/global#theme) for full site configuration options.
