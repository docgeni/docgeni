---
title: Markdown Syntax
order: 25
---

Docgeni parses Markdown with [Marked](https://marked.js.org/) and enables GFM (GitHub Flavored Markdown) by default. This page covers common standard syntax and Docgeni-specific extensions for writing documentation.

## Headings

Use `#` for heading levels 1–6:

```markdown
# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6
```

Headings level 1–6 all get automatic anchor IDs. IDs are derived from the heading text (lowercased; spaces and punctuation become `-`), non-Latin text is preserved, HTML tags are ignored, and duplicate headings receive `-1`, `-2` suffixes. Clicking a heading jumps to that anchor on the current page.

By default the on-page table of contents shows headings level 1–4. Configure [themeConfig.tocLevels](/en-us/configuration/global#themeconfigtoclevels) or page front matter [`tocLevels`](/en-us/configuration/front-matter#toclevels) to change the included range, for example `tocLevels: [2, 4]` shows levels 2–4 only, and `[1, 6]` includes level 5 and 6 headings.

## Links

### Internal links

Use paths relative to the current file to link to other pages or assets in the site (with or without the `.md` extension):

```markdown
[Getting started](../intro/getting-started)
[Navigation & menu](./nav-menu)
[Navigation & menu (with extension)](./nav-menu.md)
```

At build time, Docgeni normalizes internal links to site route URLs:

- Relative paths are resolved from the directory of the current Markdown file to the target document route, preserving query strings and hash fragments;
- Paths starting with `/` are resolved from the site root; when `baseHref` is configured, its prefix is added automatically;
- If a linked document route or static asset does not exist, the build fails with a dead-link report; put images and other assets in `publicDir/assets` or publish them via `build.assets`;
- Same-page hash links (such as `[Title](#title)`) are kept unchanged.

### External links

Links starting with `http://` or `https://` open in a new tab (`target="_blank"`):

```markdown
[Docgeni on GitHub](https://github.com/docgeni/docgeni)
```

## Images

Both Markdown image syntax and raw `<img>` tags in the body automatically receive native `loading="lazy"` when rendered, so the browser defers images outside the viewport:

```markdown
![Docgeni Logo](assets/images/logo.png)

<img src="assets/images/logo.png" alt="Docgeni Logo" />
```

To turn off site-wide lazy loading, set [markdown.image.lazyLoading](/en-us/configuration/global#markdown) to `false`. Set `loading="eager"` on an individual image to opt out. Place image assets under `publicDir/assets` or publish them via `build.assets`.

## Front Matter

YAML Front Matter at the top of each file configures page metadata. Separate it from the body with `---`:

```markdown
---
title: Getting started
path: getting-started
order: 10
hidden: false
toc: content
---

Body content starts here…
```

Common fields include `title`, `path`, `order`, `hidden`, `toc`, and `tocLevels`. See [Front Matter](/en-us/configuration/front-matter) for the full reference.

Docgeni reads Front Matter at build time for navigation, menus, routes, and titles. Only the body is passed to the Markdown renderer.

## Tables

GFM table syntax:

```markdown
| Column A | Column B |
| --- | --- |
| Cell 1 | Cell 2 |
| Cell 3 | Cell 4 |
```

| Column A | Column B |
| --- | --- |
| Cell 1 | Cell 2 |
| Cell 3 | Cell 4 |

## Code blocks

Fenced code blocks with a language identifier enable highlighting and copy:

````markdown
```typescript
const greeting = 'Hello Docgeni';
console.log(greeting);
```
````

Rendered:

```typescript
const greeting = 'Hello Docgeni';
console.log(greeting);
```

The block shows a language label and copy button. Supported languages depend on your [Prism](https://prismjs.com/) setup.

## Line highlighting

Add `{...}` after the language on a fenced code block to highlight lines (1-based). Single lines, comma-separated lines, and ranges are supported:

````markdown
```typescript{1,3-4}
const first = 1;
const second = 2;
const third = 3;
const fourth = 4;
```
````

Rendered:

```typescript{1,3-4}
const first = 1;
const second = 2;
const third = 3;
const fourth = 4;
```

You can also add marker comments to individual lines. Markers are removed from the rendered code:

| Marker | Effect |
| --- | --- |
| `// [!code highlight]` | Highlight the line |
| `// [!code focus]` | Focus the line and dim the others |
| `// [!code warning]` | Render the line as a warning |
| `// [!code error]` | Render the line as an error |
| `// [!code --]` | Mark the line as removed |
| `// [!code ++]` | Mark the line as added |

```typescript
const highlighted = 1; // [!code highlight]
const focused = 2; // [!code focus]
const warning = 3; // [!code warning]
const error = 4; // [!code error]
const removed = 5; // [!code --]
const added = 6; // [!code ++]
```

Markers work with common comment styles such as `#`, `/* ... */`, and `<!-- ... -->`. Range syntax and line markers can be combined, and also work inside `code-group` blocks.

## Code group <label>3.0.0+</label>

Wrap multiple fenced blocks in a `code-group` container. Add `[Tab label]` after the language on each fence:

<pre><code>::: code-group

```bash [npm]
npm install -D @docgeni/cli
```

```bash [yarn]
yarn add -D @docgeni/cli
```

```bash [pnpm]
pnpm add -D @docgeni/cli
```

:::</code></pre>

Rendered:

::: code-group

```bash [npm]
npm install -D @docgeni/cli
```

```bash [yarn]
yarn add -D @docgeni/cli
```

```bash [pnpm]
pnpm add -D @docgeni/cli
```

:::

Internally this becomes `<tabs mode="code-group">`, same as [built-in components](/en-us/guides/basic/built-in-components).

## Containers

Use `:::` containers to add callouts and collapsible blocks. Content supports standard Markdown:

```markdown
::: tip
This is a tip.
:::

::: info [Custom title]
A custom title can be added after the type.
:::

::: warning
Pay attention to this risk.
:::

::: danger
Dangerous operation.
:::

::: details Show more
Collapsed details by default.
:::
```

Rendered:

::: tip
This is a tip.
:::

::: info [Custom title]
A custom title can be added after the type.
:::

::: warning
Pay attention to this risk.
:::

::: danger
Dangerous operation.
:::

::: details Show more
Collapsed details by default.
:::

- `tip`, `info`, `warning`, and `danger` render as callouts using the built-in `alert` component (`tip` uses the success/tip style);
- `details` renders as a collapsible `<details>` block;
- Titles can be written as `[Custom title]` or directly after the type; omit the title for the default style;
- For nested containers, use a longer colon fence for the outer container (for example `::::` outside and `:::` inside).

## Embed

The `<embed>` tag inlines another file relative to the current Markdown file. It supports Markdown files as well as source code snippets.

### Embed Markdown

By default the whole Markdown file is rendered. You can also select content by line range, heading, or region:

```html
<!-- Full file -->
<embed src="../../../guides/basic/foo.md"></embed>

<!-- Line 1 only -->
<embed src="../../../guides/basic/foo.md#L1"></embed>

<!-- Lines 5–10 -->
<embed src="../../../guides/basic/foo.md#L5-L10"></embed>

<!-- By heading (includes the heading and its child headings until the next heading of the same or higher level) -->
<embed src="../../../guides/basic/foo.md#install"></embed>

<!-- By Markdown region -->
<embed src="../../../guides/basic/foo.md#tips"></embed>
```

Markdown regions are delimited with HTML comments. Marker lines are excluded from the embedded output:

```markdown
<!-- #region tips -->
Content to embed.
<!-- #endregion tips -->
```

A heading can be matched by its rendered anchor ID (for example `install`) or its heading text (for example `Install`); both ATX and Setext headings are supported. Regions can be selected with `#tips` or explicitly with `#region:tips`; headings also support the explicit `#heading:Install` form. When a heading and a region share the same name, Markdown resolves regions first; use the explicit syntax to disambiguate. Only HTML comment markers are treated as Markdown regions; regular Markdown headings (even those starting with Region) are never parsed as region markers.

Example:

<embed src="../../../guides/basic/foo.md"></embed>

### Embed Source Files

Non-Markdown files are rendered as highlighted code blocks, with the language inferred from the file extension. You can embed the whole file, a line range, or a named region:

```html
<!-- Whole source file -->
<embed src="./snippet.ts"></embed>

<!-- Line 2 only -->
<embed src="./snippet.ts#L2"></embed>

<!-- Lines 2–8 -->
<embed src="./snippet.ts#L2-L8"></embed>

<!-- Source region -->
<embed src="./snippet.ts#demo"></embed>
```

Source regions use the comment syntax of the source language, for example in TypeScript / JavaScript:

```ts
// #region demo
export const demo = 'demo';
// #endregion demo
```

Common comment forms such as `/* #region demo */`, `<!-- #region demo -->`, and `# #region demo` are supported as well. Only the lines inside the region are kept; the start and end marker lines are removed. Region names are matched exactly by default, or you can use the explicit `#region:demo` form. End markers of nested regions must match the most recently opened region name; mismatched names show a resolution error.

<alert type="info">You cannot embed the current file. If the target file, heading, or region is missing, the page shows a resolution error.</alert>

Front Matter in embedded Markdown files is stripped; only the body is rendered.

## Custom Markdown extensions

Besides built-in extensions (`embed`, `code-group`, `tabs`, etc.), configure Marked in `.docgenirc.js` / `.docgenirc.ts`:

```ts
import { markedEmoji } from 'marked-emoji';

export default {
    markdown: {
        config: (marked) => {
            // Third-party marked extension
            marked.use(
                markedEmoji({
                    emojis: { heart: '❤️', tada: '🎉' },
                    renderer: (token) => token.emoji,
                }),
            );

            // Or a custom extension
            marked.use({
                extensions: [
                    {
                        name: 'callout',
                        level: 'block',
                        start(src) {
                            return src.match(/^:::\s*tip\b/m)?.index;
                        },
                        tokenizer(src) {
                            const rule = /^:::\s*tip\s*\n([\s\S]*?)\n:::\s*(?:\n|$)/;
                            const match = rule.exec(src);
                            if (!match) return;
                            return { type: 'callout', raw: match[0], text: match[1].trim() };
                        },
                        renderer(token) {
                            return `<div class="callout tip">${token.text}</div>\n`;
                        },
                    },
                ],
            });
        },
    },
};
```

Notes:

- `config` runs when Docgeni initializes Marked, after GFM and built-in extensions are registered.
- Use `marked.use()` to add packages from the [marked ecosystem](https://www.npmjs.com/search?q=marked-) or implement [Marked extensions](https://marked.js.org/using_pro#extensions) (`name`, `level`, `start`, `tokenizer`, `renderer`, etc.).
- Avoid syntax clashes with built-in extensions; richer UI can use [built-in components](/en-us/guides/basic/built-in-components) or Angular components under `.docgeni/components`.

With `marked-emoji` configured, `:heart:` in prose renders as ❤️.
