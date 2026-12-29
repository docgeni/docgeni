---
title: Markdown 语法
order: 25
---

Docgeni 使用 [Marked](https://marked.js.org/) 解析 Markdown，默认开启 GFM（GitHub Flavored Markdown）。本文介绍编写文档时常用的标准语法，以及 Docgeni 内置的扩展语法。

## 标题

使用 `#` 表示标题，数量对应级别（1–6）：

```markdown
# 一级标题
## 二级标题
### 三级标题
#### 四级标题
##### 五级标题
###### 六级标题
```

一级至六级标题都会自动生成稳定的锚点 ID，便于页内跳转。锚点 ID 由标题纯文本转换而来：英文转为小写，空格与标点替换为 `-`，中文等非拉丁文字保留原样且不做百分号编码；标题中的 HTML 标签不会进入锚点 ID；重复标题会依次追加 `-1`、`-2` 等后缀。点击标题会跳转到当前页面的对应锚点。

页面目录（TOC）默认展示一级至四级标题，可通过 [themeConfig.tocLevels](/configuration/global#themeconfigtoclevels) 或页面 [Front Matter 的 tocLevels](/configuration/front-matter#toclevels) 配置收录的标题层级范围，例如 `tocLevels: [2, 4]` 只显示二至四级标题，`[1, 6]` 可包含五级、六级标题。

需要在目录或分享链接中使用固定锚点时，可以在标题末尾添加 `{#自定义锚点}`，它会覆盖自动生成的 ID，并且不会显示在标题内容和目录中：

```markdown
## 安装指南 {#install}
```

自定义锚点支持字母、数字、中文、下划线和连字符。

## 链接

### 内部链接

引用站点内其他文档或相对资源时，可以使用相对于当前文件目录的路径（支持省略或保留 `.md` 后缀）：

```markdown
[快速开始](../intro/getting-started)
[导航与菜单](./nav-menu)
[导航与菜单（带后缀）](./nav-menu.md)
```

构建时 Docgeni 会把站内链接规范化为站点路由地址：

- 相对路径按当前 Markdown 文件所在目录解析为对应文档路由，锚点与查询参数原样保留；
- 以 `/` 开头的路径按站点根路由解析；配置 `baseHref` 时会自动补全前缀；
- 链接指向的文档路由或静态资源不存在时，构建会失败并列出失效链接（死链检查）；图片等资源放在 `publicDir/assets` 或通过 `build.assets` 发布；
- 页面内锚点（如 `[标题](#标题)`）不会重写。

### 外部链接

以 `http://` 或 `https://` 开头的链接会自动添加 `target="_blank"`，在新标签页打开：

```markdown
[Docgeni GitHub](https://github.com/docgeni/docgeni)
```

## 图片

Markdown 图片语法和正文中的 `<img>` 标签都会在渲染时自动添加原生 `loading="lazy"` 属性，由浏览器延后加载视口外的图片：

```markdown
![Docgeni Logo](assets/images/logo.png)

<img src="assets/images/logo.png" alt="Docgeni Logo" />
```

如需关闭站点级懒加载，可配置 [markdown.image.lazyLoading](/configuration/global#markdown) 为 `false`；单张图片可显式写 `loading="eager"` 跳过懒加载。图片资源放在 `publicDir/assets` 下，或通过 `build.assets` 发布。

## Front Matter

每个 Markdown 文件顶部可使用 YAML Front Matter 配置页面元数据，与正文之间用 `---` 分隔：

```markdown
---
title: 快速开始
path: getting-started
order: 10
hidden: false
toc: content
---

正文从这里开始……
```

常用字段包括 `title`、`path`、`order`、`hidden`、`toc`、`tocLevels`、`prev`、`next` 等；使用 `prev` / `next` 配置 `false` 或 `{ text, link }` 可隐藏或改写底部上一页 / 下一页链接（`3.1.0+`）。完整说明见 [Front Matter 配置](/configuration/front-matter#prev-next-3-1-0)。

Docgeni 在构建时会解析 Front Matter，用于生成导航、菜单、路由与页面标题；正文部分才参与 Markdown 渲染。

## 表格

GFM 表格语法：

```markdown
| 列 A | 列 B |
| --- | --- |
| 单元格 1 | 单元格 2 |
| 单元格 3 | 单元格 4 |
```

| 列 A | 列 B |
| --- | --- |
| 单元格 1 | 单元格 2 |
| 单元格 3 | 单元格 4 |

## 代码块

使用围栏代码块（fenced code block）并指定语言，便于语法高亮与复制：

````markdown
```typescript
const greeting = 'Hello Docgeni';
console.log(greeting);
```
````

渲染效果：

```typescript
const greeting = 'Hello Docgeni';
console.log(greeting);
```

代码块右上角会显示语言标签与复制按钮。支持的语言取决于 [Prism](https://prismjs.com/) 主题配置。

## 代码行高亮

在围栏代码块的语言后使用 `{...}` 指定要高亮的行号（从 1 开始），支持单行、逗号分隔和范围：

````markdown
```typescript{1,3-4}
const first = 1;
const second = 2;
const third = 3;
const fourth = 4;
```
````

渲染效果：

```typescript{1,3-4}
const first = 1;
const second = 2;
const third = 3;
const fourth = 4;
```

也可以在代码行尾添加标记注释，标记会在渲染时从代码中移除：

| 标记 | 效果 |
| --- | --- |
| `// [!code highlight]` | 高亮该行 |
| `// [!code focus]` | 聚焦该行，其余行弱化 |
| `// [!code warning]` | 警告样式该行 |
| `// [!code error]` | 错误样式该行 |
| `// [!code --]` | 标记为删除行 |
| `// [!code ++]` | 标记为新增行 |

```typescript
const highlighted = 1; // [!code highlight]
const warning = 2; // [!code warning]
const error = 3; // [!code error]
const removed = 4; // [!code --]
const added = 5; // [!code ++]
```

`focus` 会弱化其余行，鼠标悬停或键盘焦点进入代码块时恢复显示：

```typescript
function total(prices: number[]) {
    return prices.reduce((sum, price) => sum + price, 0); // [!code focus]
}
```

标记注释同样支持以下注释写法，效果与 `// [!code ...]` 相同：

| 注释写法 | 示例 |
| --- | --- |
| `#` | `# [!code highlight]` |
| `/* ... */` | `/* [!code warning] */` |
| `<!-- ... -->` | `<!-- [!code focus] -->` |

`{...}` 行号与标记注释可以同时使用，同一行也可以叠加多个标记（如 `// [!code ++] // [!code focus]`）。标记注释会被剥离，复制得到的代码不包含标记。这些能力同样适用于 `code-group` 和 [Embed](/guides/basic/markdown#embed-内嵌文件) 引入的源文件。

## 代码行号

行号默认关闭。可在 `.docgenirc.ts` 中通过 [markdown.lineNumbers](/configuration/global#markdown) 为所有 Markdown 代码块开启：

```ts
export default {
    markdown: {
        lineNumbers: true,
    },
};
```

单个代码块可在语言后使用与 VitePress 兼容的标记覆盖全局配置：

| 标记 | 效果 |
| --- | --- |
| `:line-numbers` | 显示行号，从 1 开始 |
| `:line-numbers=10` | 显示行号，从 10 开始 |
| `:no-line-numbers` | 隐藏行号 |

````markdown
```typescript:line-numbers=10
function greet(name: string) {
    return `Hello, ${name}`;
}
```
````

渲染效果：

```typescript:line-numbers=10
function greet(name: string) {
    return `Hello, ${name}`;
}
```

行号不会被选中或复制。与 `{...}` 同时使用时，高亮范围仍按代码块内的位置从 1 开始计算。下面的代码块起始行号为 10，并组合了高亮与聚焦（` ```typescript{2}:line-numbers=10 `，第二行带 `// [!code focus]`）：

```typescript{2}:line-numbers=10
const theme = 'default';
const locale = 'zh-cn'; // [!code focus]
const debug = false;
```

## Diff 差异

将代码块语言设为 `diff` 后，以 `+` 开头的行会自动标记为新增，以 `-` 开头的行会自动标记为删除，`--- ` 与 `+++ ` 文件头保持为头部样式：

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

渲染效果：

```diff
--- a/config.ts
+++ b/config.ts
@@ -1,3 +1,3 @@
 export default {
-    title: 'Old Title',
+    title: 'New Title',
 };
```

在其他语言中，可以使用 `// [!code ++]` 和 `// [!code --]` 标记增删行。

## 代码组（code-group）<label>3.0.0+</label>

需要将多段代码以 Tab 形式分组展示时，可使用 `code-group` 容器。语法为用 `::: code-group` 包裹多个围栏代码块，在语言标识后用 `[标签名]` 指定 Tab 标题：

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

渲染效果：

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

`code-group` 在内部会渲染为 `mode="code-group"` 的 Tabs 组件，与 [内置组件](/guides/basic/built-in-components) 中的 `<tabs mode="code-group">` 效果一致。

## 容器语法

使用 `:::` 容器语法可以快速书写提示块，内容支持标准 Markdown：

```markdown
::: tip
这是一个提示。
:::

::: info [自定义标题]
支持在类型后添加标题。
:::

::: warning
注意操作风险。
:::

::: danger
危险操作警告。
:::

::: details 展开查看
默认折叠的详细内容。
:::
```

渲染效果：

::: tip
这是一个提示。
:::

::: info [自定义标题]
支持在类型后添加标题。
:::

::: warning
注意操作风险。
:::

::: danger
危险操作警告。
:::

::: details 展开查看
默认折叠的详细内容。
:::

- `tip`、`info`、`warning`、`danger` 会渲染为对应样式的提示框（对应内置 `alert` 组件），`tip` 使用成功/提示样式；
- `details` 渲染为可折叠的 `<details>` 区块；
- 标题既可以使用 `[自定义标题]`，也可以直接写在类型后；省略标题时使用默认样式；
- 嵌套容器时，外层使用更长的冒号围栏（例如外层 `::::`、内层 `:::`）。

## GitHub Alerts <label>3.1.0+</label>

支持 GitHub 风格的 Alert 提示块：在引用块中写入 `[!类型]` 标记，支持 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION` 五种类型，内容支持标准 Markdown，可包含多段、列表与代码块。

```markdown
> [!NOTE]
> 补充说明，帮助读者理解上下文。

> [!TIP]
> 一个实用的小技巧。
```

渲染效果：

> [!NOTE]
> 补充说明，帮助读者理解上下文。

> [!TIP]
> 一个实用的小技巧。

类型分别映射到内置 `alert` 组件：`NOTE` → `info`、`TIP` → `success`、`IMPORTANT` → `primary`、`WARNING` → `warning`、`CAUTION` → `danger`，默认标题为 `Note`、`Tip`、`Important`、`Warning`、`Caution`。

## 脚注 <label>3.1.0+</label>

正文中使用 `[^id]` 引用脚注，使用 `[^id]: 脚注内容` 定义脚注。脚注会按首次引用的顺序自动编号，并在文末生成脚注区与回跳链接：

```markdown
Docgeni 支持脚注[^1]，也支持命名脚注[^note]。

[^1]: 这是脚注内容，支持 **Markdown** 行内语法。
[^note]: 命名脚注同样支持多行定义，
    续行需要缩进四个空格。
```

渲染效果：

Docgeni 支持脚注[^1]，也支持命名脚注[^note]。

[^1]: 这是脚注内容，支持 **Markdown** 行内语法。
[^note]: 命名脚注同样支持多行定义，
    续行需要缩进四个空格。

- 同一个脚注被多次引用时会生成多个引用标记，脚注区提供对应的多个回跳链接；
- 未定义的脚注引用（如 `[^missing]`）保持原文显示；
- 缩进四个空格的续行与多段落都会纳入脚注内容。

## Emoji 简码 <label>3.1.0+</label>

内置 GitHub 风格 Emoji 简码，无需额外配置即可使用 `:smile:`、`:tada:`、`:rocket:`、`:white_check_mark:`、`:heart:` 等简码：

```markdown
:tada: 新功能发布 :rocket:
```

渲染效果：

:tada: 新功能发布 :rocket:

- 内置映射来自 GitHub gemoji 短码表，覆盖常见 Emoji 与 `:+1:`、`:-1:`、`:100:` 等写法；
- 未知简码（例如 `:not_an_emoji:`）保持原文不变；
- 代码块与行内代码中的 `:emoji:` 不会被解析。

## Embed 内嵌文件

使用 `<embed>` 标签可将同目录或相对路径下的其他文件内容嵌入当前页面，路径相对于当前 Markdown 文件所在目录解析。

### 嵌入 Markdown

嵌入另一个 Markdown 文件时，默认渲染全部内容，也支持按行号、标题或 region 引入片段：

```html
<!-- 引入全部内容 -->
<embed src="./foo.md"></embed>

<!-- 仅第 1 行 -->
<embed src="./foo.md#L1"></embed>

<!-- 第 5–10 行 -->
<embed src="./foo.md#L5-L10"></embed>

<!-- 按标题引入（包含该标题及其子标题内容，直到下一个同级或更高级标题） -->
<embed src="./foo.md#install"></embed>

<!-- 按 region 引入 Markdown 片段 -->
<embed src="./foo.md#tips"></embed>
```

Markdown region 使用 HTML 注释标记，开始和结束标记本身不会出现在结果中：

```markdown
<!-- #region tips -->
这里是要被引入的内容。
<!-- #endregion tips -->
```

标题可以使用渲染后的锚点 ID（如 `install`）或标题文本（如 `Install`），支持 ATX 与 Setext 标题。按 region 引入时可使用 `#tips`，也可以使用显式语法 `#region:tips`；标题同样支持 `#heading:Install`。如果标题与 region 同名，Markdown 中默认优先按 region 解析，可以使用显式语法消除歧义。Markdown region 仅识别 HTML 注释标记，普通 Markdown 标题（即使以 Region 开头）不会被当作 region 标记。

效果示例：

<embed src="./foo.md"></embed>

### 嵌入源文件

非 Markdown 文件会按代码块渲染，并根据文件扩展名自动识别语言与高亮。支持引入整个文件、按行号引入，或按 region 引入片段：

```html
<!-- 引入整个源文件 -->
<embed src="./snippet.ts"></embed>

<!-- 仅第 2 行 -->
<embed src="./snippet.ts#L2"></embed>

<!-- 第 2–8 行 -->
<embed src="./snippet.ts#L2-L8"></embed>

<!-- 按 region 引入代码片段 -->
<embed src="./snippet.ts#demo"></embed>
```

源文件中的 region 使用所在语言支持的注释标记，例如 TypeScript / JavaScript：

```ts
// #region demo
export const demo = 'demo';
// #endregion demo
```

也支持 `/* #region demo */`、`<!-- #region demo -->`、`# #region demo` 等常见注释形式；引入时只保留 region 内的代码，开始和结束标记行会被移除。region 名称默认精确匹配，也可以使用 `#region:demo` 显式指定。嵌套 region 的结束标记名称必须与最近开始的 region 匹配，名称不匹配时页面会显示解析错误提示。

源文件中的 `[!code ...]` 标记注释同样生效，`.diff` / `.patch` 文件会按 diff 渲染；全局开启 `markdown.lineNumbers` 时，嵌入的代码块也会显示行号。嵌入的 Markdown 文件保留其中代码块自身的围栏配置。

<alert type="info">不能嵌入当前文件自身；目标文件或指定的标题 / region 不存在时，页面会显示对应的解析错误提示。</alert>

被嵌入 Markdown 文件的 Front Matter 会被剥离，只渲染正文部分。

## Markdown 自定义扩展

除内置的 `embed`、`code-group`、`tabs`、容器、GitHub Alerts、脚注与 Emoji 等扩展外，可在 `.docgenirc.js` / `.docgenirc.ts` 中通过 `markdown.config` 对 Marked 实例做进一步配置：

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

说明：

- `config` 回调在 Docgeni 初始化 Marked 时调用，参数为已启用 GFM 并注册内置扩展后的 `Marked` 实例。
- 可在回调中调用 `marked.use()` 安装 [marked 生态](https://www.npmjs.com/search?q=marked-) 的第三方包，或按 [Marked 扩展 API](https://marked.js.org/using_pro#extensions) 编写 `extensions`（`name`、`level`、`start`、`tokenizer`、`renderer` 等）。
- 自定义扩展请避免与内置扩展的语法冲突；复杂交互仍建议使用 [内置组件](/guides/basic/built-in-components) 或 `.docgeni/components` 下的 Angular 组件。
- Emoji 简码已由内置映射直接支持，常规场景无需再自行配置 `marked-emoji`。
