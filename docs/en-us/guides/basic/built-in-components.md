---
title: Built-in Components
path: 'built-in-components'
order: 50
---

In addition to using the example `<example name="{name}" />` component in the document, Docgeni also provides the following built-in components as extensions of markdown syntax:

## Label
Use 'label' to create a label: <label>Hello Docgeni</label>

```html
<label>Hello Docgeni</label>
```
The following types of labels are available:

<label type="primary">Label</label>
<label type="info">Label</label>
<label type="default">Label</label>
<label type="light">Label</label>
<label type="success">Label</label>
<label type="warning">Label</label>
<label type="danger">Label</label>

<label type="outline-primary">Label</label>
<label type="outline-info">Label</label>
<label type="outline-default">Label</label>
<label type="outline-light">Label</label>
<label type="outline-success">Label</label>
<label type="outline-warning">Label</label>
<label type="outline-danger">Label</label>

```html
<label type="primary">Label</label>
<label type="info">Label</label>
<label type="default">Label</label>
<label type="light">Label</label>
<label type="success">Label</label>
<label type="warning">Label</label>
<label type="danger">Label</label>

<label type="outline-primary">Label</label>
<label type="outline-info">Label</label>
<label type="outline-default">Label</label>
<label type="outline-light">Label</label>
<label type="outline-success">Label</label>
<label type="outline-warning">Label</label>
<label type="outline-danger">Label</label>
```

## Alert
Use `alert` to create a alert box. the type can be `primary`, `info`, `success`,`warning`,`danger`, the default type is `info`.

<alert>Hello Docgeni</alert>

```html
<alert>Hello Docgeni</alert>
```

<alert type="primary">Primary</alert>
<alert type="info">Info</alert>
<alert type="success">Success</alert>
<alert type="warning">Warning</alert>
<alert type="danger">Danger</alert>

```html

<alert type="primary">Primary</alert>
<alert type="info">Info</alert>
<alert type="success">Success</alert>
<alert type="warning">Warning</alert>
<alert type="danger">Danger</alert>

```

## Tabs <label>3.0.0+</label>

Use `tabs` and `tab` to create switchable tab panels. The `label` attribute sets the tab title. The `tabs` element supports a `mode` attribute with `simple` or `code-group` for different styles.

<tabs mode="simple">
  <tab label="Apple">
    This is an 🍎
  </tab>
  <tab label="Orange">
    This is an 🍊
  </tab>
  <tab label="Banana">
    This is an 🍌
  </tab>
  <tab label="Code">

```typescript
const value = 1;
```
  </tab>
</tabs>

```html
<tabs mode="simple">
  <tab label="Apple">
    This is an 🍎
  </tab>
  <tab label="Orange">
    This is an 🍊
  </tab>
  <tab label="Banana">
    This is an 🍌
  </tab>
  <tab label="Code">
```typescript
const value = 1;
\```
  </tab>
</tabs>
```

<tabs mode="code-group">
  <tab label="npm">

```bash
npm install -D @docgeni/cli
```

  </tab>
  <tab label="pnpm">

```bash
pnpm add -D @docgeni/cli
```

  </tab>
  <tab label="yarn">

```bash
yarn add -D @docgeni/cli
```

  </tab>
</tabs>

## CodeGroup <label>3.0.0+</label>

When you need to group multiple code blocks into a single panel, use the CodeGroup syntax, for example:

<pre><code>:::code-group

```bash [npm]
npm install -D @docgeni/cli
```

````bash [yarn]
yarn add -D @docgeni/cli
```

```bash [pnpm]
pnpm add -D @docgeni/cli
```

:::</code></pre>

This will be rendered as:

:::code-group

```bash [npm]
npm install -D @docgeni/cli
```

````bash [yarn]
yarn add -D @docgeni/cli
```

```bash [pnpm]
pnpm add -D @docgeni/cli
```

:::

You can think of this as the Markdown syntax for Tabs.

## Embed

The `embed` component can inline another Markdown document or source file in a Markdown document:

```html
<embed src="./foo.md"></embed>
```

Preview as below:
<embed src="./foo.md"></embed>

Besides embedding the full file, you can select line ranges, Markdown headings, Markdown regions, or source file regions:

```html
<!-- Import all contents of a Markdown file -->
<embed src="/path/to/some.md"></embed>

<!-- Import a line or line range -->
<embed src="/path/to/some.md#L1"></embed>
<embed src="/path/to/some.md#L5-L10"></embed>

<!-- Import Markdown by heading or region -->
<embed src="/path/to/some.md#install"></embed>
<embed src="/path/to/some.md#tips"></embed>

<!-- Import a source file or a source region (highlighted by extension) -->
<embed src="./snippet.ts"></embed>
<embed src="./snippet.ts#demo"></embed>
```

Source regions use the comment syntax of the source language, such as `// #region demo` and `// #endregion demo`; marker lines are omitted from the output. See [Markdown syntax](/en-us/guides/basic/markdown#embed) for the complete syntax and examples.

## Custom Built-in Components
Create custom built-in components in the default dir `.docgeni/components`, such as the following structure:

```html
.docgeni
└── components
    ├── color
    │   ├── color.component.ts    
    │   ├── color.component.html
    ├── module.ts
```

Custom components extend `DocgeniBuiltInComponent`. Prefer **Signal `input()`**. See [Customize site](/en-us/guides/advance/customize#custom-built-in-components) for folder layout and site integration.

<alert type="info">The rendering component used in markdown takes the first component defined in the file by default, and the selector is the component's selector. If you need to customize, you can customize the settings through `export default { selector: '', component: xx}`.</alert>

```ts
import { ChangeDetectionStrategy, Component, effect, input } from '@angular/core';
import { DocgeniBuiltInComponent } from '@docgeni/template';

@Component({
    selector: 'my-color',
    templateUrl: './color.component.html',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyColorComponent extends DocgeniBuiltInComponent {
    readonly color = input<string>('');

    private readonly colorEffect = effect(() => {
        if (this.color()) {
            this.hostElement.style.color = this.color();
        }
    });
}

export default {
    selector: 'my-color',
    component: MyColorComponent,
};
```

Write the following syntax in markdown:
```html
<my-color color="red">Color</my-color>
```
Preview: <my-color color="red">Color</my-color>



Built in components configure third-party dependencies, new file named `module.ts` in `.docgeni/components` folder and type following code:

```ts
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

export default {
    imports: [FormsModule, CommonModule],
    providers: []
};
```

In this way, the components and directives exported by `CommonModule` and `FormsModule` can be used in custom built-in components.

If the custom component is a standalone component, there is no need to define `module.ts`, simply import the required modules into the standalone component.
