---
title: 内置组件
path: 'built-in-components'
order: 50
---

除了在文档中使用示例`<example name="{name}" />`组件外，Docgeni 还提供了如下内置组件作为 Markdown 语法的扩展：

## Label
使用`label`可以创建一个标签: <label>Hello Docgeni</label>

```html
<label>Hello Docgeni</label>
```
标签提供了如下多种类型：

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
使用`alert`创建一个提示框，type 可选 `primary`、`info`、`success`、`warning`、`danger`，默认为 `info`。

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

使用 `tabs` 与 `tab` 标签创建可切换的 Tab 内容区，`label` 属性为 Tab 标题。`tabs` 支持 `mode` 属性，可选 `simple` 或 `code-group`，分别对应不同的风格。

<tabs mode="simple">
  <tab label="苹果">
    这是一个 🍎
  </tab>
  <tab label="橘子">
    这是一个 🍊
  </tab>
  <tab label="香蕉">
    这是一个 🍌
  </tab>
  <tab label="代码段">

```typescript
const value = 1;
```
  </tab>
</tabs>

```html
<tabs mode="simple">
  <tab label="苹果">
    这是一个 🍎
  </tab>
  <tab label="橘子">
    这是一个 🍊
  </tab>
  <tab label="香蕉">
    这是一个 🍌
  </tab>
  <tab label="代码段">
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
需要将多代码块合并成一个分组进行展示时，可以使用 CodeGroup 语法，例如：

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

将会被渲染为：

::: code-group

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

可以理解为这是 Tabs 的 Markdown 写法。

## Embed

Embed 组件可以在一个 Markdown 文档中嵌入另一个 Markdown 文档或源文件的内容：

```html
<embed src="./foo.md"></embed>
```

实测效果如下：

<embed src="./foo.md"></embed>

除完整引入外，还支持按行号、Markdown 标题或 region 引入，以及按 region 引入源文件片段：

```html
<!-- 引入 Markdown 文件全部内容 -->
<embed src="/path/to/some.md"></embed>

<!-- 引入指定行号或行号区间 -->
<embed src="/path/to/some.md#L1"></embed>
<embed src="/path/to/some.md#L5-L10"></embed>

<!-- 按标题或 region 引入 Markdown 片段 -->
<embed src="/path/to/some.md#install"></embed>
<embed src="/path/to/some.md#tips"></embed>

<!-- 引入源文件或源文件的 region 片段（按扩展名高亮） -->
<embed src="./snippet.ts"></embed>
<embed src="./snippet.ts#demo"></embed>
```

源文件 region 使用对应语言的注释标记，例如 `// #region demo` 与 `// #endregion demo`，标记行不会出现在输出中。完整语法与更多示例见 [Markdown 语法](/guides/basic/markdown#embed-内嵌文件)。

## 自定义内置组件
在默认的`.docgeni/components`文件夹下创建自定义内置组件，文件结构如下：

```html
.docgeni
└── components
    ├── color
    │   ├── color.component.ts    
    │   ├── color.component.html
    ├── module.ts
```
自定义组件需继承 `DocgeniBuiltInComponent`，**推荐使用 Signal `input()`**。更多目录与站点集成说明见 [自定义站点](/guides/advance/customize#自定义内置组件)。

<alert type="info">Markdown 中使用的渲染组件默认取文件中定义的第一个组件，使用的选择器为组件的 selector，如需自定义，可以通过 `export default { selector: '', component: xx}` 自定义设置。</alert>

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
在 Markdown 中使用组件的选择器`my-color`编写如下语法：
```html
<my-color color="red">Color</my-color>
```
展示效果：<my-color color="red">Color</my-color>

内置组件配置第三方依赖，在`.docgeni/components`文件夹中新建`module.ts`，输入如下代码即可:

```ts
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

export default {
    imports: [FormsModule, CommonModule],
    providers: []
};
```
这样就可以在自定义内置组件中使用`CommonModule`和`FormsModule`导出的组件和服务。
当然如果自定义组件是一个独立组件，无需定义`module.ts`，直接在独立组件中导入需要的模块即可。
