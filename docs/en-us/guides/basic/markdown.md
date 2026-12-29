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

Common fields include `title`, `path`, `order`, `hidden`, `toc`, `tocLevels`, `prev`, and `next`. Use `prev` / `next` with `false` or `{ text, link }` to hide or rewrite the bottom previous / next page links (`3.1.0+`). See [Front Matter](/en-us/configuration/front-matter#prev-next-3-1-0) for the full reference.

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
const warning = 2; // [!code warning]
const error = 3; // [!code error]
const removed = 4; // [!code --]
const added = 5; // [!code ++]
```

`focus` dims the remaining lines. Hovering over or focusing the block reveals them again:

```typescript
function total(prices: number[]) {
    return prices.reduce((sum, price) => sum + price, 0); // [!code focus]
}
```

Markers also work with these comment styles:

| Comment style | Example |
| --- | --- |
| `#` | `# [!code highlight]` |
| `/* ... */` | `/* [!code warning] */` |
| `<!-- ... -->` | `<!-- [!code focus] -->` |

Range syntax and line markers can be combined, and a single line accepts several markers (for example `// [!code ++] // [!code focus]`). Marker comments are stripped, so copied code stays clean. These features also work inside `code-group` and [embed](/en-us/guides/basic/markdown#embed) source files.

## Line numbers

Line numbers are off by default. Enable them for all Markdown code blocks with [markdown.lineNumbers](/en-us/configuration/global#markdown) in `.docgenirc.ts`:

```ts
export default {
    markdown: {
        lineNumbers: true,
    },
};
```

Override the global setting per block with VitePress-compatible flags after the language:

| Flag | Effect |
| --- | --- |
| `:line-numbers` | Show line numbers starting at 1 |
| `:line-numbers=10` | Show line numbers starting at 10 |
| `:no-line-numbers` | Hide line numbers |

````markdown
```typescript:line-numbers=10
function greet(name: string) {
    return `Hello, ${name}`;
}
```
````

Rendered:

```typescript:line-numbers=10
function greet(name: string) {
    return `Hello, ${name}`;
}
```

Line numbers are excluded from selection and copying. When combined with `{...}`, highlight ranges still count from 1 within the block. The block below starts at line 10 and combines highlighting with focus (` ```typescript{2}:line-numbers=10 `, with `// [!code focus]` on the second line):

```typescript{2}:line-numbers=10
const theme = 'default';
const locale = 'zh-cn'; // [!code focus]
const debug = false;
```

## Diff blocks

Set the block language to `diff` to mark lines starting with `+` as added and lines starting with `-` as removed. `--- ` and `+++ ` file headers keep their header style:

````markdown
```diff
--- a/config.ts
+++ b/config.ts
@@ -1,3 +1,3 @@
 export default {
-    title: 'Old Title',
+    title: 'New Title',
 };
```
````

Rendered:

```diff
--- a/config.ts
+++ b/config.ts
@@ -1,3 +1,3 @@
 export default {
-    title: 'Old Title',
+    title: 'New Title',
 };
```

In other languages, use `// [!code ++]` and `// [!code --]` to mark added and removed lines.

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

## GitHub Alerts <label>3.1.0+</label>

GitHub-style alerts are supported by placing a `[!TYPE]` marker in a blockquote. The supported types are `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, and `CAUTION`. Content supports standard Markdown, including multiple paragraphs, lists, and code blocks.

```markdown
> [!NOTE]
> Useful information that helps readers understand the context.

> [!TIP]
> A helpful tip.
```

Rendered:

> [!NOTE]
> Useful information that helps readers understand the context.

> [!TIP]
> A helpful tip.

The types map to the built-in `alert` component: `NOTE` → `info`, `TIP` → `success`, `IMPORTANT` → `primary`, `WARNING` → `warning`, and `CAUTION` → `danger`. Their default titles are `Note`, `Tip`, `Important`, `Warning`, and `Caution`.

## Footnotes <label>3.1.0+</label>

Reference a footnote with `[^id]` in prose and define it with `[^id]: Footnote content`. Footnotes are numbered by first reference and rendered with a footnotes section and back links at the end of the page:

```markdown
Docgeni supports footnotes[^1] and named footnotes[^note].

[^1]: This is footnote content with **inline Markdown**.
[^note]: Named footnotes also support multi-line definitions,
    with continuation lines indented by four spaces.
```

Rendered:

Docgeni supports footnotes[^1] and named footnotes[^note].

[^1]: This is footnote content with **inline Markdown**.
[^note]: Named footnotes also support multi-line definitions,
    with continuation lines indented by four spaces.

- Referencing the same footnote multiple times creates multiple reference markers and matching back links in the footnotes section;
- Undefined footnote references (such as `[^missing]`) stay as written;
- Continuation lines indented by four spaces and multiple paragraphs are included in the footnote content.

## Emoji shortcodes <label>3.1.0+</label>

GitHub-style emoji shortcodes work out of the box. Use `:smile:`, `:tada:`, `:rocket:`, `:white_check_mark:`, `:heart:`, and other shortcodes without extra configuration:

```markdown
:tada: New feature released :rocket:
```

Rendered:

:tada: New feature released :rocket:

- The built-in mapping comes from the GitHub gemoji shortcode data and covers common emoji as well as forms such as `:+1:`, `:-1:`, and `:100:`;
- Unknown shortcodes (for example `:not_an_emoji:`) stay unchanged;
- `:emoji:` inside fenced code blocks and inline code is not parsed.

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

`[!code ...]` marker comments in source files are applied as well, and `.diff` / `.patch` files render as diff. Embedded code blocks show line numbers when `markdown.lineNumbers` is on. Code blocks inside embedded Markdown keep their own fence options.

<alert type="info">You cannot embed the current file. If the target file, heading, or region is missing, the page shows a resolution error.</alert>

Front Matter in embedded Markdown files is stripped; only the body is rendered.

## Custom Markdown extensions

Besides built-in extensions (`embed`, `code-group`, `tabs`, containers, GitHub Alerts, footnotes, emoji, etc.), configure Marked in `.docgenirc.js` / `.docgenirc.ts`:

```ts
export default {
    markdown: {
        config: (marked) => {
            marked.use({
                extensions: [
                    {
                        name: 'badge',
                        level: 'inline',
                        start(src) {
                            return src.indexOf('@badge:');
                        },
                        tokenizer(src) {
                            const rule = /^@badge:([A-Za-z0-9_-]+)/;
                            const match = rule.exec(src);
                            if (!match) return;
                            return { type: 'badge', raw: match[0], text: match[1] };
                        },
                        renderer(token) {
                            return `<span class="my-badge">${token.text}</span>`;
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
- Emoji shortcodes are already supported by the built-in mapping, so regular usage no longer needs a custom `marked-emoji` configuration.
