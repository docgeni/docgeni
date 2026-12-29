---
title: Front Matter
order: 40
toc: menu
---

Front Matter 是 Markdown 文件头部的 YAML 元数据，用于控制一级导航、类别、页面或组件的标题、路由、排序与展示行为。

## title

- 类型：`string`
- 默认：文件夹名或文件名

一级导航、类别、页面或组件的标题。未设置时，Docgeni 会对文件夹名或文件名做 `titleCase` 转换。

## subtitle

- 类型：`string`
- 默认：`null`

一级导航、类别、页面或组件的副标题，显示在标题之后。

## description

- 类型：`string`
- 默认：回退到站点 `description`

页面级描述，用于生成 `<meta name="description">` 与 `og:description`，会覆盖站点级 `description`。适用于 Markdown 文档与组件概览文档。

## order

- 类型：`number`
- 默认：`null`

一级导航、类别、页面或组件的排序权重，按数值升序排列。

## path

- 类型：`string`
- 默认：文件夹名或文件名

一级导航、页面或组件的路由路径。未设置时，Docgeni 会对文件夹名或文件名做 `paramCase` 转换。文档的实际访问路径会包含所属类别与一级导航的 `path`。

如果该文件同时配置了 [rewrites](/configuration/global#rewrites-3-1-0)，则以 `rewrites` 指定的路由为准。

## hidden

- 类型：`boolean`
- 默认：`false`

是否隐藏当前一级导航、类别、组件或页面，常用于草稿文档。

## name

- 类型：`string`
- 默认：文件夹名

组件名称，Docgeni 据此生成组件标识，一般无需手动设置。

## category

- 类型：`string`
- 默认：`null`

组件所属类别，需与类库配置中 `categories` 的 `id` 对应。

## toc <label>1.1.0+</label>

- 类型：`content | menu | hidden | false`
- 默认：`content`

文档目录（TOC）的展示方式，可覆盖 [themeConfig.toc](/configuration/global#themeconfigtoc)。

- `content`：显示在内容区域右侧
- `menu`：显示在左侧菜单中
- `hidden` / `false`：不显示目录

## tocLevels <label>3.1.0+</label>

- 类型：`[number, number]`
- 默认：继承 `themeConfig.tocLevels`（`[1, 4]`）

当前页面目录（TOC）收录的标题层级范围，覆盖 [themeConfig.tocLevels](/configuration/global#themeconfigtoclevels)。

```yaml
---
title: 快速开始
tocLevels: [2, 3]
---
```

## prev / next <label>3.1.0+</label>

- 类型：`false | { text: string; link: string }`
- 默认：按当前频道页面顺序自动计算

控制当前页面底部的上一页 / 下一页链接。未配置时保持自动计算；配置仅影响当前页，不会改变相邻页面的自动上下页结果。

- `false`：隐藏对应链接
- `{ text, link }`：改写标题与目标链接。`link` 支持站内路径（如 `/guides/overview` 或 `guides/overview`）和 `http(s)` 外部链接，外链会在新窗口打开

```yaml
---
title: 快速开始
prev: false
next:
    text: GitHub 仓库
    link: https://github.com/docgeni/docgeni
---
```

构建期会校验非法值。

## label <label>1.1.0+</label>

- 类型：`string`
- 默认：`null`

组件标签，用于在文档中展示状态标识。内置支持：

- `new`：新组件
- `deprecated`：已废弃
- `experimental`：实验性组件

也可设置为类库 [labels](/configuration/lib#labels) 中自定义的任意 `id`。

## background <label>2.0+</label>

- 类型：`string`
- 默认：`null`

组件示例区域的背景色。

## compact <label>2.0+</label>

- 类型：`boolean`
- 默认：`false`

是否去除组件示例区域的内边距。

## className <label>2.0+</label>

- 类型：`string`
- 默认：`null`

组件示例区域的自定义 CSS 类名，用于特殊样式处理。
