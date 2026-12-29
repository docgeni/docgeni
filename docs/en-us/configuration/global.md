---
title: Global Configuration
path: 'global'
order: 10
toc: menu
---

## mode

- Type: `lite`｜`full`
- Default: `lite`
- Deprecated: use `themeConfig` to configure layout and navbar instead

Compatibility preset for older configs. It is equivalent to:

- `lite`: `themeConfig.layout` is `sidebar` and `themeConfig.navbar` is `false`
- `full`: `themeConfig.layout` is `site` and `themeConfig.navbar` is `true`

An explicitly configured `themeConfig` takes precedence over `mode`. The home page is shown when `docs/index.md` configures `hero` or `features`.

## theme

- Type: `default`｜`angular`｜`vue`｜`react`｜`ai`｜`string`
- Default: `default`

Sets the site theme. Accepts a built-in theme name, a local theme path, or an npm package name. When `themeConfig` is omitted, the active theme's default layout preset is used.

- `default`: Default theme with a white navbar background. Sidebar, table of contents, and document styles stay as they are now
- `angular`: Angular documentation style for the navbar, sidebar, table of contents, code blocks, tabs, alerts, and heading links. Code uses the bundled `DM Mono` font, shell commands show a `$` prompt, and `code-group` / example source tabs use gradient active indicators
- `vue`: VitePress / Vue documentation style with Vue green brand accents, built-in light and dark appearances, hover `#` heading anchors, VitePress-style code groups and alerts, plus matching component doc and OpenAPI styles. Defaults `themeConfig` to `layout: 'sidebar'`, `navbar: { nav: true, actions: true }`, and `toc: 'content'` (overridable via `themeConfig`)
- `react`: React documentation (react.dev) style with cyan-blue accents, built-in light and dark appearances, translucent blurred top bar with pill search and nav links, right-rounded sidebar pills, borderless TOC highlights, elevated rounded code cards, and Note/Pitfall callout alerts, plus matching component doc and OpenAPI styles. Defaults `themeConfig` to `layout: 'site'`, `navbar: { nav: true, actions: true }`, and `toc: 'content'` (overridable via `themeConfig`)
- `ai`: Cinematic dark AI theme with purple / pink neon gradients, glass panels, serif display headings, and amber / cyan highlights for AI products and creative docs. Defaults `themeConfig` to `layout: 'site'`, `navbar: { nav: true, actions: true }`, and `toc: 'content'`
- Local path (e.g. `'./.docgeni/theme'`) or npm package name (e.g. `'@my-org/docgeni-theme'`): Loads a custom theme that can extend a built-in theme and override styles, inject template slots via `<dg-layout>` and `ThemeTemplateDef`, replace individual `outlets`, or swap the full page layout. See [Theme](/en-us/guides/advance/theme) for details

## themeConfig

Theme layout and presentation. Fields set here override the defaults derived from `mode`.

```ts
export default {
    themeConfig: {
        layout: 'sidebar',
        navbar: {
            nav: false,
            actions: true,
        },
        toc: 'content',
        tocLevels: [1, 4],
        footer: 'Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode',
        search: {
            disable: false,
            provider: 'local',
        },
        socialLinks: [
            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
            { icon: 'discord', link: 'https://discord.gg/docgeni', ariaLabel: 'Join Discord' },
        ],
    },
};
```

### themeConfig.layout

- Type: `sidebar`｜`site`
- Default: `sidebar` for `lite`, `site` for `full`

- `sidebar`: left-right layout. On document pages, logo and title stay in the sidebar. The right column shows a navbar, with search, locale switch, and appearance switch on the right of that navbar by default. Document pages hide the navbar when `navbar` is `false` (or both `navbar.nav` and `navbar.actions` are `false`). Standalone pages such as the homepage hide the sidebar and show logo and title in the navbar
- `site`: top navbar shell. Logo, title, search, and locale switch stay in the navbar

### themeConfig.navbar

- Type: `boolean | { nav?: boolean; actions?: boolean }`
- Default: `{ nav: false, actions: false }` for `lite`, `{ nav: true, actions: true }` for `full` (themes can provide their own defaults via `themeConfig`)

Controls the top-level navigation links and action items in the top navbar. Accepts a boolean shorthand or an object:

- `false`: shorthand for `{ nav: false, actions: false }`
- `true`: shorthand for `{ nav: true, actions: true }`
- `navbar.nav` (default: `false` for `lite`, `true` for `full`):
  - `true`: first-level navigation is shown at the top, and the sidebar shows only the current channel
  - `false`: first-level folders are shown as categories in the sidebar
- `navbar.actions` (default: `false` for `lite`, `true` for `full`):
  - `true`: search, locale switch, appearance switch, repo link, and `themeConfig.socialLinks` stay on the right of the navbar
  - `false`: document pages hide those actions in the navbar. The sidebar shows search, and the locale, appearance, repo, and social link icons sit in one row after the menu, visible when the menu is scrolled to the end

When `navbar` is `false` (or both `navbar.nav` and `navbar.actions` are `false`), document pages hide the whole navbar. The homepage ignores both settings and always shows first-level navigation and the action buttons.

When `layout` is `sidebar`, document pages keep a full-height sidebar and the right column shows a navbar. Standalone pages without a submenu, such as the homepage, hide the sidebar and show logo and title in the navbar. Later pages such as About and Download use the same layout. When `navbar.nav` is `true`, first-level navigation is shown in that navbar. Document pages hide that navbar when `navbar` is `false` (or both `navbar.nav` and `navbar.actions` are `false`).

### themeConfig.toc <label>1.1.0+</label>

- Type: `content | menu | false | hidden`
- Default: `content`

Controls how the table of contents (TOC) is displayed. Page front matter `toc` can override it.

- `content`: shown on the right side of the content area
- `menu`: shown in the left menu
- `false` / `hidden`: TOC is hidden

The top-level `toc` option is still accepted. When both are set, `themeConfig.toc` wins.

### themeConfig.tocLevels <label>3.1.0+</label>

- Type: `[number, number]`
- Default: `[1, 4]`

Controls the heading level range included in the table of contents (TOC) as `[minLevel, maxLevel]`. Levels are 1–6 and `minLevel` must not exceed `maxLevel`. Page front matter `tocLevels` can override it.

```ts
export default {
    themeConfig: {
        tocLevels: [2, 4], // include h2, h3 and h4 only
    },
};
```

Markdown headings from level 1 to 6 all receive anchor IDs. By default the TOC shows levels 1–4; set `tocLevels: [1, 6]` to include level 5 and 6 headings as well.

The top-level `tocLevels` option is still accepted. When both are set, `themeConfig.tocLevels` wins.

### themeConfig.footer <label>1.1.0+</label>

- Type: `string`
- Default: `null`

Site footer content. HTML is supported, for example: `Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode`.

The top-level `footer` option is still accepted. When both are set, `themeConfig.footer` wins.

### themeConfig.search

- Type: `DocgeniSearchConfig`
- Default: `{ disable: false, provider: 'local' }`

Configures site search behavior:

- `disable`: Whether to disable and hide the search box, default is `false`. When set to `true`, neither the navbar nor the sidebar renders the search box, and the search service is not initialized.
- `provider`: Search provider, `'local'` or `'algolia'`. The built-in local full-text search `'local'` is enabled by default; when `algolia` is configured and `provider` is omitted, Algolia is kept for backward compatibility. If `'algolia'` is selected but `apiKey` / `indexName` is missing, search falls back to the local full-text search.

```ts
export default {
    themeConfig: {
        search: {
            disable: false,
            provider: 'local', // 'local' | 'algolia'
        },
    },
};
```

### themeConfig.socialLinks <label>3.1.0+</label>

- Type: `DocgeniSocialLink[]`
- Default: `[]`

Renders social icon links in the right-side actions area of the navbar. Each entry supports:

- `icon`: built-in icon name or `{ svg: '<svg ...>' }` custom SVG markup. Built-in icons include `github`, `x`, `twitter`, `discord`, `facebook`, `instagram`, `linkedin`, `youtube`, `slack`, and `telegram`;
- `link`: target URL; opens in a new window with `target="_blank"` and `rel="noopener noreferrer"`;
- `ariaLabel`: optional accessible name; defaults to the icon name.

The existing `repoUrl` GitHub icon behavior is preserved. When `repoUrl` and a `socialLinks` entry using the `github` icon point to the same URL (ignoring surrounding whitespace and trailing `/`), only the `repoUrl` icon is rendered; different URLs keep both icons. `locales.<key>.themeConfig.socialLinks` overrides the root list for that locale.

```ts
export default {
    themeConfig: {
        socialLinks: [
            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
            { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
            {
                icon: { svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>' },
                link: 'https://example.com/community',
                ariaLabel: 'Community',
            },
        ],
    },
};
```

## appearance

- Type: `boolean`
- Default: `false`

Enables light/dark theme switching. When enabled, users can choose light, dark, or system theme. Docgeni injects an inline script into the `<head>` of `index.html` that restores the stored appearance before the first paint, preventing a flash on load. Custom Angular site projects set by `siteProjectName` do not get this script automatically.

`switchTheme` is still accepted. When both are set, `appearance` wins.

## title

- Type: `string`
- Default: `package.name`

The site title, usually the component library name, such as `Docgeni`.

## description

- Type: `string`
- Default: empty string

Site-level description used as the fallback when a page does not define its own description. It is rendered as `<meta name="description">` and `og:description`.

## titleTemplate

- Type: `string | false`
- Default: `:title - :siteTitle`

Template for page titles. It supports `:title` (page title) and `:siteTitle` (site title) placeholders. For example, `':title | :siteTitle'` produces `Intro | Docgeni`; set it to `false` to use the page title as-is without appending the site title.

## siteUrl

- Type: `string`
- Default: falls back to `sitemap.host`

The site URL (for example `https://example.com`) used to generate canonical links and `og:url`. If omitted, `sitemap.host` is used; if both are missing in the browser, the current page origin is used.

## logoUrl

- Type: `string`
- Default: the default Docgeni logo URL

The logo image URL of the library.

## repoUrl

- Type: `string`
- Default: `null`

The repository URL of the library. When it is not configured, documentation pages hide contributors and the "Edit this page" link. When set, Docgeni generates the edit link from the repository URL and source file path during build, and GitHub repositories also resolve contributor accounts from commit emails to show avatars. Last updated time is always read from local Git history.

## editBranch

- Type: `string`
- Default: `master`

The branch name used when generating the "Edit this page" link. Configure it when the default branch is not `master` (for example `main`).

## docsDir

- Type: `string`
- Default: `docs`

The directory that contains Markdown documentation. Docgeni scans folders and Markdown files in this directory and generates top-level navigation, side menus, and page content according to its rules.

## siteDir

- Type: `string`
- Default: `.docgeni/site`

The generated site workspace directory. Docgeni syncs component examples and documentation into this directory. If `siteProjectName` is set, the custom site directory takes precedence and this option is ignored.

## outputDir

- Type: `string`
- Default: `dist/docgeni-site`

The build output directory of the site. If `siteProjectName` is set, the custom site's output directory takes precedence and this option is ignored.

## htmlPages <label>3.1.0+</label>

- Type: `Array<{ file: string; path?: string }>`
- Default: `[]`

Standalone HTML pages published with the site. Each page is served as is, without the site navbar and sidebar.

`file` is the HTML file path relative to the repository root. `path` is the route of the page and defaults to the file name without its extension. The page is written to `<path>/index.html` in the build output and is available at `/<path>/`.

```js
module.exports = {
    htmlPages: [
        {
            file: './docs/docgeni-3.1.html',
            path: 'docgeni-3.1'
        }
    ]
};
```

This option applies only to the site generated by Docgeni. After editing an HTML file, run `docgeni serve` or `docgeni build` again.

## build <label>3.1.0+</label>

- Type: `DocgeniBuildConfig`
- Default: see below

Build options for the generated site. These options are written only to the site generated by Docgeni. If `siteProjectName` is set, the custom site keeps using its own `angular.json`.

```js
module.exports = {
    build: {
        assets: [
            {
                input: 'node_modules/@tethys/icons',
                output: 'assets/icons'
            }
        ],
        styles: ['src/styles/app.less', '@my-org/ui/styles/index.less'],
        styleIncludePaths: ['src/styles'],
        inlineStyleLanguage: 'less',
        allowedCommonJsDependencies: ['some-cjs-lib'],
        budgets: {
            initial: {
                maximumWarning: '5mb',
                maximumError: '10mb'
            }
        }
    }
};
```

### build.assets

- Type: `Array<{ input: string; output: string; glob?: string; ignore?: string[] }>`
- Default: `[]`

Publishes a static directory from the repository into the generated site. `input` is relative to the repository root. `output` is the site URL path, for example `assets/icons`. `glob` defaults to `**/*`. Use this for files that must keep their original names, such as packages under `node_modules`, instead of copying them into `publicDir` first.

### build.styles

- Type: `string[]`
- Default: `[]`

Appends global stylesheets to the generated site. Supports `.css`, `.scss`, `.sass`, and `.less`. Entries can be repository-relative file paths (such as `src/styles/app.less`) or package stylesheet paths under `node_modules` (such as `@my-org/ui/styles/index.less`). When using `.less` stylesheets, install `less` as a dev dependency first (e.g. `npm install -D less`).

### build.styleIncludePaths

- Type: `string[]`
- Default: `[]`

Additional Sass / Less include paths, written relative to the repository root. Docgeni converts them to paths relative to the generated site directory before writing `angular.json`. If `publicDir` or `publicDir/styles` exists, it is added automatically so examples can use `@use 'variables.scss'` or `@import 'variables.less'`.

### build.inlineStyleLanguage

- Type: `css`｜`scss`｜`sass`｜`less`
- Default: unset (uses Angular's default)

Sets the stylesheet language for inline component `styles: [...]` by writing `inlineStyleLanguage` to the generated site's `angular.json`. Installing `less` as a dev dependency is required when set to `'less'`.

### build.allowedCommonJsDependencies

- Type: `string[]`
- Default: `[]`

Appends packages to the generated site's CommonJS allowlist. Docgeni merges these entries with its built-in values before writing the site `angular.json`; user entries do not replace the built-in values.

### build.budgets

- Type: `{ initial?: { maximumWarning?: string; maximumError?: string }; anyComponentStyle?: { maximumWarning?: string; maximumError?: string } }`
- Default: `initial` warning `5mb` and error `10mb`; `anyComponentStyle` warning `6kb` and error `10kb`

Production bundle budgets of the generated site. Set only the fields you want to override.

## markdown <label>3.1.0+</label>

- Type: `DocgeniMarkdownOptions`
- Default: `{ image: { lazyLoading: true }, lineNumbers: false }`

Markdown rendering options:

- `markdown.config`: receives the initialized `Marked` instance to register custom extensions or third-party plugins. See [Markdown Syntax](/en-us/guides/basic/markdown#custom-markdown-extensions)
- `markdown.image.lazyLoading`: whether to add native `loading="lazy"` to body images, default `true`. Applies to both Markdown image syntax and raw `<img>` tags in document content; set it to `false` to disable, or set `loading="eager"` on an individual image to opt out
- `markdown.lineNumbers`: whether to show line numbers in Markdown code blocks, default `false`. Individual blocks can override it with `:line-numbers` / `:no-line-numbers`. See [Line numbers](/en-us/guides/basic/markdown#line-numbers)

```ts
export default {
    markdown: {
        lineNumbers: true,
        image: {
            lazyLoading: true,
        },
    },
};
```

## renderMode <label>3.0.0+</label>

- Type: `csr` | `ssg` | `ssr`
- Default: `csr`

Sets how the documentation site is rendered. Docgeni generates the corresponding Angular build options based on this value:

- `csr`: Client-Side Rendering. Pages render in the browser and the build output is static files only, suitable for CDN deployment
- `ssg`: Static Site Generation. Documentation pages are pre-rendered to HTML at build time, which improves SEO and first paint; embedded component examples also include the example title, source tabs, and highlighted source in the pre-rendered HTML
- `ssr`: Server-Side Rendering. Requires a Node.js server at runtime, suitable when you need dynamic server capabilities

```ts
module.exports = {
    renderMode: 'ssg',
};
```

> After changing `renderMode`, run `docgeni build` again. Docgeni will sync the site template and Angular build configuration automatically.

## publicDir

- Type: `string`
- Default: `.docgeni/public`

The directory for custom site assets. Docgeni copies `index.html`, `favicon.ico`, `styles.scss`, `styles.less`, `styles.sass`, `styles.css`, `assets`, `.browserslistrc`, and `tsconfig.json` from this directory into the site directory to customize the site appearance and configuration. See [Customize Site](/en-us/guides/advance/customize) for details.

## componentsDir <label>1.1.0+</label>

- Type: `string`
- Default: `.docgeni/components`

The directory for custom built-in components. See [Custom Built-in Components](/en-us/guides/basic/built-in-components#custom-built-in-components).

## siteProjectName

- Type: `string`
- Default: `null`

The project name of a custom Angular site. In addition to the default documentation and examples, you can create a site project in the repository and set its name here. Docgeni will sync the generated documentation and examples into that project. See [Customize Site](/en-us/guides/advance/customize) for details.

## defaultLocale

- Type: `string`
- Default: `en-us`

The default locale, such as `zh-cn` or `en-us`.

## locales

- Type: `Array<{key: string, name: string, lang?: string, dir?: 'ltr' | 'rtl', title?: string, description?: string, titleTemplate?: string | false, themeConfig?: DocgeniThemeConfig}>`
- Default: `[]`

The list of supported locales. If you do not need multiple languages, leave this empty and only content for `defaultLocale` will be generated.

Each locale entry can override site-level `title`, `description`, `titleTemplate`, and `themeConfig` for that locale; omitted fields fall back to the root config. See [Internationalization](/en-us/guides/basic/i18n#locale-level-site-config) for details.

Use `lang` to set `<html lang>` (defaults to `key`) and `dir` to set the text direction (RTL is inferred from the language code when omitted). See [HTML lang and RTL](/en-us/guides/basic/i18n#html-lang-and-rtl).

## navs

- Type: `Array<NavigationItem>`
- Default: `[]`

Customizes the top navigation bar and menu. It is commonly used for external links and top-level library navigation, for example:

```ts
module.exports = {
    ...
    navs: [
        null,
        {
            title: 'GitHub',
            path: 'https://github.com/docgeni/docgeni',
            isExternal: true
        },
        {
            title: 'Components',
            path: 'components',
            lib: 'alib'
        },
    ],
    ...
}
```

> Top-level navigation generated from the `docs` directory is appended to the end of the `navs` array by default. Insert `null` as a placeholder to control the order. In the example above, the generated navigation appears before the GitHub link.
>
> A nav item can also use `lib: '<library-name>'` to bind a component library channel. An OpenAPI channel can use `openapi: true` when `openapi` is a single object, or `openapi: '<path>'` to bind the spec with that `path`. Specs that are not bound to a nav channel are inserted after the docs navigation at the `null` placeholder by default.

External links can set `isExternal: true` or simply use an `http(s)://` / protocol-relative `//` URL; both are detected automatically, open in a new window, and show an external-link icon. Dropdown navs can also contain multiple link groups (`title` + `items`); see [Navigation & Menu](/en-us/guides/basic/nav-menu#grouped-dropdown-links-3-1-0).

## rewrites <label>3.1.0+</label>

- Type: `Record<string, string>`
- Default: `undefined`

Maps Markdown source files to custom routes without moving the source files.

```ts
export default {
    rewrites: {
        'guide/old.md': 'start/new',
        'guide/intro.md': 'start/index.md',
        'en-us/guide/old.md': 'start/new.md',
    },
};
```

- **Key**: a POSIX path relative to `docsDir` that includes the `.md` extension. Files inside a locale directory must include that directory, for example `en-us/guide/old.md`.
- **Value**: the target route, written as `start/new` or `start/new.md`. A value ending in `index.md` is normalized to its directory route, so `start/index.md` becomes `start`.
- Target routes exclude the locale prefix. The runtime adds the prefix for non-default locales automatically, for example `/en-us/start/new`.
- **Precedence over Front Matter `path`**: when a file has a `rewrites` entry, `rewrites` wins and replaces the Front Matter `path` of that file.
- When a directory entry file such as `guide/index.md` is rewritten, the directory's nav item also points to the new route. Other pages in that directory keep their original routes.
- Navigation, relative links, dead link checks, the search index, the sitemap, canonical URLs, and previous/next links all use the rewritten route. The original route is no longer valid, and absolute links to it are reported as dead links.
- The page stays in its original navigation group. `rewrites` are reapplied during watch-mode incremental compilation. If a source file referenced by `rewrites` is deleted while watching, incremental compilation reports a validation error and keeps the previous pages while the watcher stays alive; restoring the file recompiles automatically.
- Invalid paths, missing source files, duplicate targets, and targets that conflict with an existing page or navigation group fail build validation.

## lib

- Type: `DocgeniLibrary | Array<DocgeniLibrary>`
- Default: `[]`

Component library configuration. Accepts one library object or an array of libraries. See [configuration/lib](configuration/lib) for field details. The earlier `libs` option is still accepted and must not be set together with `lib`.

```ts
module.exports = {
    ...
    lib: [
        {
            name: 'alib',
            rootDir: './packages/a-lib',
            categories: [
                {
                    id: 'general',
                    title: '通用',
                    locales: {
                        'en-us': {
                            title: 'General'
                        }
                    }
                }
            ]
        }
    ],
    ...
}
```

## sitemap <label>2.0+</label>

- Type: `{ host?: string }`
- Default: `null`

When enabled, `sitemap.xml` is generated during the build. `host` specifies the domain prefix for generated URLs.

URL rules:

- Each document produces one canonical URL. The default locale has no language prefix and other locales use `/{locale}/`; default locale URLs are no longer duplicated with a prefix;
- Includes the `baseHref` prefix and the homepage root path (with a trailing `/`), and URL-encodes path segments;
- Duplicate URLs are removed, and generated URLs match each page's canonical link;
- Emits `<lastmod>` for pages with a known update time: docs pages use the last Git commit time of their source file and the homepage uses the newest time in that locale; it is omitted when unavailable;
- For component pages, the existing `overview`, `examples`, and `api` sub pages are included in addition to the entry path.

## algolia <label>2.0+</label>

- Type: `DocgeniAlgoliaConfig`
- Default: `null`

Configures Algolia [DocSearch](https://docsearch.algolia.com/docs/what-is-docsearch) as an optional enhancement. Docgeni uses the current `@docsearch/js` (v5) to render the DocSearch modal and requires `apiKey` and `indexName`. `appId` is optional and defaults to DocSearch's legacy application id `BH4D9OD16A` when omitted, keeping existing configurations working; set it to your Algolia application id when available.

```js
{
  algolia: {
    appId: 'Your app id',   // Algolia Application ID
    apiKey: 'Your api key', // Provided in the approval email after applying for DocSearch
    indexName: 'docgeni',   // Index name
  }
}
```

When configured, DocSearch provides the Algolia search experience. Otherwise Docgeni uses its built-in local full-text search. If your site does not meet DocSearch's [free eligibility criteria](https://docsearch.algolia.com/docs/who-can-apply/), you can [run your own crawler](https://docsearch.algolia.com/docs/legacy/run-your-own/) to index the site and upload the data to Algolia.

## hooks <label>3.1.0+</label>

- Type: `DocgeniBuildHooks`
- Default: `undefined`

Build lifecycle hooks, available only in `.docgenirc.js` or `.docgenirc.ts`. Each hook receives a `DocgeniBuildHookContext` and may return a `Promise`, which Docgeni awaits.

```ts
import type { DocgeniBuildHooks } from '@docgeni/core';

const hooks: DocgeniBuildHooks = {
    beforeBuild: async ({ docsDir, watch }) => {
        // Prepare files in docsDir before compilation
    },
    afterBuild: async ({ outputDir }) => {
        // Post-process the built site in outputDir
    },
};

export default {
    hooks,
};
```

- `beforeBuild`: runs after config validation and before output is cleared or compiled. It runs once when a build or watch session starts and is not repeated for incremental compilation.
- `afterBuild`: runs once after a full build, including the Angular site build, has finished. It does not run for `docgeni serve` or watch mode.
- Context: `config` (the normalized configuration), `cwd`, `docsDir`, `siteDir`, `outputDir` (all absolute paths), and the `watch` flag.
- If a hook throws, the build fails and the original error message is preserved.
