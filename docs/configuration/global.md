---
title: 全局配置
path: 'global'
order: 10
toc: menu
---

## mode

- 类型：`lite`｜`full`
- 默认：`lite`
- 已废弃：请使用 `themeConfig` 配置布局与导航栏

兼容旧配置的布局预设，等价于：

- `lite`：`themeConfig.layout` 为 `sidebar`，`themeConfig.navbar` 为 `false`
- `full`：`themeConfig.layout` 为 `site`，`themeConfig.navbar` 为 `true`

已显式配置的 `themeConfig` 优先级高于 `mode`。首页是否展示取决于 `docs/index.md` 是否配置了 `hero` 或 `features`。

## theme

- 类型：`default`｜`angular`｜`vue`｜`react`｜`ai`｜`string`
- 默认：`default`

设置站点主题。支持内置主题，也支持传入本地主题路径或 npm 主题包名。未显式配置 `themeConfig` 时，会使用对应主题提供的默认布局预设。

- `default`：默认主题，导航背景为白色，页面沿用现有侧栏、目录和正文样式
- `angular`：Angular 官网文档风格，顶部导航、左侧菜单、目录、代码段、Tabs、提示块和标题链接均采用接近 Angular 官网文档页的视觉样式；代码字体内置 `DM Mono`，shell 命令前自动显示 `$`，`code-group` 与示例源码使用渐变高亮 Tab
- `vue`：VitePress / Vue 官方文档风格，采用 Vue 绿色品牌体系并内置浅色与深色模式，提供左侧独立侧栏、标题悬停 `#` 锚点、VitePress 风格代码组与提示块，以及适配的组件文档和 OpenAPI 样式；默认 `themeConfig` 为 `layout: 'sidebar'`、`navbar: { nav: true, actions: true }`、`toc: 'content'`（可通过 `themeConfig` 覆盖）
- `react`：React 官方文档（react.dev）风格，采用青蓝品牌色与浅色/深色双模式，提供半透明毛玻璃顶栏与胶囊搜索、右圆角侧栏菜单与无边框目录高亮、悬浮大圆角代码卡片与 Note / Pitfall 风格提示块，以及适配的组件文档和 OpenAPI 样式；默认 `themeConfig` 为 `layout: 'site'`、`navbar: { nav: true, actions: true }`、`toc: 'content'`（可通过 `themeConfig` 覆盖）
- `ai`：暗黑电影感 AI 主题，采用深色紫粉霓虹渐变背景、玻璃质感面板、衬线大标题与琥珀 / 青蓝高亮，适合 AI 产品与创意类文档站；默认 `themeConfig` 为 `layout: 'site'`、`navbar: { nav: true, actions: true }`、`toc: 'content'`
- 本地路径（如 `'./.docgeni/theme'`）或 npm 包名（如 `'@my-org/docgeni-theme'`）：加载自定义主题，支持继承内置主题并覆写样式、通过 `<dg-layout>` 与 `ThemeTemplateDef` 注入模板插槽、替换区域出口（`outlets`）或接管整页布局。详见 [主题](/guides/advance/theme)

## themeConfig

主题布局与展示配置。写出的字段覆盖 `mode` 推导出的默认值。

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
            { icon: 'discord', link: 'https://discord.gg/docgeni', ariaLabel: '加入 Discord' },
        ],
    },
};
```

### themeConfig.layout

- 类型：`sidebar`｜`site`
- 默认：`lite` 为 `sidebar`，`full` 为 `site`

- `sidebar`：左右结构。文档页的 Logo 和标题在左侧，右侧上方显示导航栏；`navbar: false`（或 `navbar.nav` 与 `navbar.actions` 都为 `false`）时文档页隐藏导航栏。搜索、语言切换和外观切换默认在导航栏右侧。首页等没有侧栏菜单的独立页面隐藏左侧栏，并在导航栏显示 Logo 和标题
- `site`：顶栏壳。Logo、标题、搜索和语言切换在顶部

### themeConfig.navbar

- 类型：`boolean | { nav?: boolean; actions?: boolean }`
- 默认：`lite` 为 `{ nav: false, actions: false }`，`full` 为 `{ nav: true, actions: true }`（主题可通过 `themeConfig` 提供自己的默认值）

控制顶部导航栏中一级导航与操作区的展示，支持布尔简写或对象细粒度配置：

- `false`：等价于 `{ nav: false, actions: false }`
- `true`：等价于 `{ nav: true, actions: true }`
- `navbar.nav`（默认：`lite` 为 `false`，`full` 为 `true`）：
  - `true`：一级导航显示在顶部，左侧只展示当前频道的菜单
  - `false`：一级目录作为类别显示在左侧
- `navbar.actions`（默认：`lite` 为 `false`，`full` 为 `true`）：
  - `true`：搜索、语言切换、外观切换、仓库链接和 `themeConfig.socialLinks` 显示在导航栏右侧
  - `false`：文档页导航栏隐藏这些操作。左侧栏显示搜索，语言切换、外观切换、仓库链接和社交链接图标排在菜单末尾同一行，滚动到菜单底部时显示

`navbar: false`（或 `navbar.nav` 与 `navbar.actions` 都为 `false`）时，文档页隐藏整个导航栏。首页不受这两项配置影响，始终显示一级导航和操作按钮。

`layout: 'sidebar'` 时，文档页左侧栏占满屏幕高度，右侧上方显示导航栏。首页这类没有子菜单的独立页面会隐藏左侧栏，导航栏显示 Logo 和标题。后续关于、下载等独立页面也使用同一套布局。`navbar.nav: true` 时，一级导航显示在这条导航栏里。`navbar: false`（或 `navbar.nav` 与 `navbar.actions` 都为 `false`）时，文档页不显示这条导航栏。

### themeConfig.toc <label>1.1.0+</label>

- 类型：`content | menu | false | hidden`
- 默认：`content`

文档目录（TOC）的展示方式。页面 Front Matter 中的 `toc` 可以覆盖它。

- `content`：显示在内容区域右侧
- `menu`：显示在左侧菜单中
- `false` / `hidden`：不显示目录

顶层 `toc` 仍然可用。同时配置时以 `themeConfig.toc` 为准。

### themeConfig.tocLevels <label>3.1.0+</label>

- 类型：`[number, number]`
- 默认：`[1, 4]`

控制文档目录（TOC）收录的标题层级范围，格式为 `[最小层级, 最大层级]`，层级范围为 1–6，且最小层级不能大于最大层级。页面 Front Matter 中的 `tocLevels` 可以覆盖此配置。

```ts
export default {
    themeConfig: {
        tocLevels: [2, 4], // 只显示 h2、h3、h4
    },
};
```

Markdown 中一级至六级标题都会生成锚点 ID；默认目录只展示一级至四级标题，配置 `tocLevels: [1, 6]` 后五级、六级标题也会出现在目录中。

顶层 `tocLevels` 仍然可用。同时配置时以 `themeConfig.tocLevels` 为准。

### themeConfig.footer <label>1.1.0+</label>

- 类型：`string`
- 默认：`null`

站点页脚内容，支持 HTML，例如：`Open-source MIT Licensed | Copyright © 2020-present Powered by PingCode`。

顶层 `footer` 仍然可用。同时配置时以 `themeConfig.footer` 为准。

### themeConfig.search

- 类型：`DocgeniSearchConfig`
- 默认：`{ disable: false, provider: 'local' }`

配置站点搜索行为：

- `disable`：是否禁用并隐藏搜索框，默认 `false`。设为 `true` 时导航栏和侧边栏都不显示搜索框，也不会初始化搜索服务。
- `provider`：搜索提供方，可选 `'local'` 或 `'algolia'`。默认启用内置本地全文搜索 `'local'`；若配置了 `algolia` 且未显式指定 `provider`，则沿用 Algolia 以兼容旧配置。指定 `'algolia'` 但缺少 `apiKey` / `indexName` 时自动回退到本地全文搜索。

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

- 类型：`DocgeniSocialLink[]`
- 默认：`[]`

在导航栏右侧操作区渲染社交图标链接。每一项支持：

- `icon`：内置图标名或 `{ svg: '<svg ...>' }` 自定义 SVG；内置图标包含 `github`、`x`、`twitter`、`discord`、`facebook`、`instagram`、`linkedin`、`youtube`、`slack`、`telegram`；
- `link`：目标地址，新窗口打开并带 `target="_blank"` 与 `rel="noopener noreferrer"`；
- `ariaLabel`：可选无障碍名称，未设置时使用图标名。

现有 `repoUrl` 的 GitHub 图标行为保持不变。当 `repoUrl` 与 `socialLinks` 中使用 `github` 图标的项指向相同地址时（忽略首尾空白和末尾 `/`），只渲染 `repoUrl` 的图标；地址不同时两个图标都会保留。`locales.<key>.themeConfig.socialLinks` 可覆盖根配置中的列表。

```ts
export default {
    themeConfig: {
        socialLinks: [
            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
            { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
            {
                icon: { svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>' },
                link: 'https://example.com/community',
                ariaLabel: '社区',
            },
        ],
    },
};
```

## appearance

- 类型：`boolean`
- 默认：`false`

是否启用明暗主题切换。开启后支持亮色、暗色与跟随系统三种模式。Docgeni 会在 `index.html` 的 `<head>` 中注入一段内联脚本，在首屏绘制前恢复已保存的外观模式，避免深色模式闪烁。使用 `siteProjectName` 的自定义 Angular 站点项目不会自动注入该脚本。

`switchTheme` 仍然可用。同时配置时以 `appearance` 为准。

## title

- 类型：`string`
- 默认：`package.name`

文档站点标题，通常为组件库名称，例如 `Docgeni`。

## description

- 类型：`string`
- 默认：空字符串

站点级描述，作为页面未单独设置描述时的默认值，用于生成 `<meta name="description">` 与 `og:description`。

## titleTemplate

- 类型：`string | false`
- 默认：`:title - :siteTitle`

页面标题模板，支持 `:title`（页面标题）与 `:siteTitle`（站点标题）占位符。例如配置 `':title | :siteTitle'` 会生成 `Intro | Docgeni`；设为 `false` 时直接使用页面标题，不再拼接站点标题。

## siteUrl

- 类型：`string`
- 默认：回退到 `sitemap.host`

站点访问地址（例如 `https://example.com`），用于生成 canonical 链接与 `og:url`。未配置时使用 `sitemap.host`；两者都未配置且运行在浏览器端时回退到当前页面来源。

## logoUrl

- 类型：`string`
- 默认：Docgeni 默认 Logo 地址

组件库 Logo 的图片地址。

## repoUrl

- 类型：`string`
- 默认：`null`

组件库的仓库地址。未配置时，文档页不展示贡献者和「编辑此页」链接。配置后会在构建期按仓库地址与源文件路径生成编辑链接；GitHub 仓库还会按提交邮箱解析贡献者账号并生成头像。最后更新时间始终从本地 Git 历史读取。

## editBranch

- 类型：`string`
- 默认：`master`

生成「编辑此页」链接时使用的分支名。仓库默认分支不是 `master` 时（例如 `main`）可通过该配置指定。

## docsDir

- 类型：`string`
- 默认：`docs`

Markdown 文档所在目录。Docgeni 会扫描其中的文件夹与 Markdown 文件，并按规则生成一级导航、侧边菜单与页面内容。

## siteDir

- 类型：`string`
- 默认：`.docgeni/site`

自动生成的站点工作目录。Docgeni 会将组件示例与文档同步到该目录。若已配置 `siteProjectName`，则以自定义站点目录为准，此项不生效。

## outputDir

- 类型：`string`
- 默认：`dist/docgeni-site`

站点构建产物输出目录。若已配置 `siteProjectName`，则以自定义站点的输出目录为准，此项不生效。

## htmlPages <label>3.1.0+</label>

- 类型：`Array<{ file: string; path?: string }>`
- 默认：`[]`

随站点一起发布的独立 HTML 页面。页面按原内容输出，不包含站点的头部和侧边栏。

`file` 是相对仓库根目录的 HTML 文件路径。`path` 是访问该页面的路由，未填写时使用去掉扩展名的文件名。页面输出为构建产物中的 `<path>/index.html`，通过 `/<path>/` 访问。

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

此项只对 Docgeni 自动生成的站点生效。修改 HTML 文件后，需要重新执行 `docgeni serve` 或 `docgeni build`。

## build <label>3.1.0+</label>

- 类型：`DocgeniBuildConfig`
- 默认：见下方

生成站点的构建配置。这些选项只写入 Docgeni 自动生成的站点；若已配置 `siteProjectName`，自定义站点继续使用自己的 `angular.json`。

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

- 类型：`Array<{ input: string; output: string; glob?: string; ignore?: string[] }>`
- 默认：`[]`

把仓库中的静态目录发布到生成站点。`input` 相对仓库根目录，`output` 是站点 URL 路径，例如 `assets/icons`。`glob` 默认为 `**/*`。适合发布 `node_modules` 中需要固定文件名的资源，不必先拷贝到 `publicDir`。

### build.styles

- 类型：`string[]`
- 默认：`[]`

追加到生成站点的全局样式文件列表，支持 `.css`、`.scss`、`.sass` 和 `.less`。可以填写相对仓库根目录的文件路径（如 `src/styles/app.less`），也可以填写 `node_modules` 中的包样式路径（如 `@my-org/ui/styles/index.less`）。使用 `.less` 样式时，需先在项目中安装 `less` 开发依赖（如 `npm install -D less`）。

### build.styleIncludePaths

- 类型：`string[]`
- 默认：`[]`

Sass / Less 额外查找路径，按仓库根目录填写。Docgeni 写入站点 `angular.json` 时会换算成相对站点目录的路径。若 `publicDir` 或 `publicDir/styles` 存在，会自动加入查找路径，便于示例使用 `@use 'variables.scss'` 或 `@import 'variables.less'`。

### build.inlineStyleLanguage

- 类型：`css`｜`scss`｜`sass`｜`less`
- 默认：未设置（沿用 Angular 默认行为）

设置组件内联 `styles: [...]` 的默认样式语言，写入生成站点 `angular.json` 的 `inlineStyleLanguage`。设为 `'less'` 时需在项目中安装 `less` 开发依赖。

### build.allowedCommonJsDependencies

- 类型：`string[]`
- 默认：`[]`

追加到生成站点的 CommonJS 白名单。Docgeni 会把这组依赖与内置值合并后写入站点 `angular.json`，不会替换内置值。

### build.budgets

- 类型：`{ initial?: { maximumWarning?: string; maximumError?: string }; anyComponentStyle?: { maximumWarning?: string; maximumError?: string } }`
- 默认：`initial` 为 warning `5mb`、error `10mb`；`anyComponentStyle` 为 warning `6kb`、error `10kb`

生成站点生产构建的体积预算。只需填写要覆盖的字段。

## markdown <label>3.1.0+</label>

- 类型：`DocgeniMarkdownOptions`
- 默认：`{ image: { lazyLoading: true }, lineNumbers: false }`

Markdown 渲染选项：

- `markdown.config`：接收已初始化的 `Marked` 实例，用于注册自定义扩展或第三方插件，详见 [Markdown 语法](/guides/basic/markdown#markdown-自定义扩展)
- `markdown.image.lazyLoading`：是否为正文中的图片添加原生 `loading="lazy"` 懒加载属性，默认 `true`。对 Markdown 图片语法与正文内嵌的 `<img>` 标签均生效；设为 `false` 可关闭，或在单张图片上显式写 `loading="eager"` 跳过懒加载
- `markdown.lineNumbers`：是否为 Markdown 代码块显示行号，默认 `false`。单个代码块可用 `:line-numbers` / `:no-line-numbers` 覆盖，详见 [代码行号](/guides/basic/markdown#代码行号)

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

- 类型：`csr` | `ssg` | `ssr`
- 默认：`csr`

设定文档站点的渲染模式。Docgeni 会根据该配置生成对应的 Angular 构建选项：

- `csr`：客户端渲染（Client-Side Rendering），页面在浏览器端渲染，构建产物为纯静态文件，适合 CDN 部署
- `ssg`：静态站点生成（Static Site Generation），构建时预渲染文档页面为 HTML，有利于 SEO 与首屏加载；文档中嵌入的组件示例也会将示例标题、源码 Tab 与高亮源码写入预渲染 HTML
- `ssr`：服务端渲染（Server-Side Rendering），需在 Node.js 环境中运行服务端，适合需要动态服务端能力的场景

```ts
module.exports = {
    renderMode: 'ssg',
};
```

> 切换 `renderMode` 后需重新执行 `docgeni build`，Docgeni 会自动同步站点模板与 Angular 构建配置。

## publicDir

- 类型：`string`
- 默认：`.docgeni/public`

自定义站点资源的配置目录。Docgeni 会将该目录下的 `index.html`、`favicon.ico`、`styles.scss`、`styles.less`、`styles.sass`、`styles.css`、`assets`、`.browserslistrc` 和 `tsconfig.json` 拷贝并同步到站点目录，用于自定义站点外观与配置。详见 [自定义站点](/guides/advance/customize)。

## componentsDir <label>1.1.0+</label>

- 类型：`string`
- 默认：`.docgeni/components`

自定义内置组件的存放目录。详见 [自定义内置组件](/guides/basic/built-in-components#自定义内置组件)。

## siteProjectName

- 类型：`string`
- 默认：`null`

Angular 自定义站点的项目名称。除默认的文档与示例展示外，若还需扩展站点功能，可在仓库中新建 site 项目并填写其名称，Docgeni 会将生成的文档与示例同步到该项目。更多信息见 [自定义站点](/guides/advance/customize)。

## defaultLocale

- 类型：`string`
- 默认：`en-us`

默认语言 locale，例如 `zh-cn`、`en-us`。

## locales

- 类型：`Array<{key: string, name: string, lang?: string, dir?: 'ltr' | 'rtl', title?: string, description?: string, titleTemplate?: string | false, themeConfig?: DocgeniThemeConfig}>`
- 默认：`[]`

站点支持的语言列表。若不需要多语言，可留空，此时仅生成 `defaultLocale` 对应的内容。

每个语言项可通过 `title`、`description`、`titleTemplate` 和 `themeConfig` 覆盖该语言的站点级配置，未配置的字段回退到根配置。详见 [国际化](/guides/basic/i18n#语言级站点配置)。

`lang` 用于设置 `<html lang>`（默认为 `key`），`dir` 用于设置文字方向（未配置时按语言代码自动识别 RTL）。详见 [HTML lang 与 RTL](/guides/basic/i18n#html-lang-与-rtl)。

## navs

- 类型：`Array<NavigationItem>`
- 默认：`[]`

用于自定义顶部导航栏与菜单，通常配置外部链接或组件库的一级导航，例如：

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
            title: '组件',
            path: 'components',
            lib: 'alib'
        },
    ],
    ...
}
```

> `docs` 目录下自动生成的一级导航默认追加到 `navs` 数组末尾。如需调整顺序，可在数组中插入 `null` 占位。如上例所示，自动生成的导航会出现在 GitHub 链接之前。
>
> 导航项还可通过 `lib: '<类库名称>'` 关联组件库频道。OpenAPI 频道在 `openapi` 为单个对象时可以用 `openapi: true` 绑定，也可以用 `openapi: '<path>'` 绑定对应 `path` 的规范。未绑定导航的规范频道默认生成在 `null` 占位的文档导航之后。
>
> 外链可显式设置 `isExternal: true`，也可以直接填写 `http(s)://` 或协议相对 `//` 地址，Docgeni 会自动识别、在新窗口打开并显示外链图标。下拉导航还支持配置多个外链分组（`title` + `items`），详见 [导航与菜单](/guides/basic/nav-menu#分组下拉外链-3-1-0)。

## rewrites <label>3.1.0+</label>

- 类型：`Record<string, string>`
- 默认：`undefined`

把 Markdown 源文件映射到自定义路由，无需移动源文件。

```ts
export default {
    rewrites: {
        'guide/old.md': 'start/new',
        'guide/intro.md': 'start/index.md',
        'en-us/guide/old.md': 'start/new.md',
    },
};
```

- **键**：相对 `docsDir` 的 POSIX 路径，必须包含 `.md` 扩展名。放在语言目录下的文件需要带上语言目录，例如 `en-us/guide/old.md`。
- **值**：目标路由，可以写成 `start/new` 或 `start/new.md`；以 `index.md` 结尾时归一化为所在目录的路由，例如 `start/index.md` 对应 `start`。
- 目标路由不包含语言前缀。非默认语言的页面会由运行时自动加上语言前缀，例如 `/en-us/start/new`。
- **与 Front Matter `path` 的优先级**：当某个文件配置了 `rewrites` 时，`rewrites` 优先生效，并替代该文件 Front Matter 中的 `path`。
- 目录入口文件（如 `guide/index.md`）被重写后，该目录的导航项也会指向新路由，目录下的其他页面保持原路由。
- 导航、正文相对链接、死链检查、搜索索引、sitemap、canonical 与上下页都会使用重写后的路由。原路由不再生效，引用原路由的绝对链接会被视为死链。
- 页面仍保留在原来的导航分组中。监听模式下增量编译会继续应用 `rewrites`。如果运行中删除了被 `rewrites` 引用的源文件，增量编译会报校验错误并保留上一次的页面结果，监听进程继续运行；恢复该文件后自动重新编译。
- 非法路径、不存在的源文件、重复的目标路由、与已有页面或导航分组冲突的路由，都会导致构建校验失败。

## lib

- 类型：`DocgeniLibrary | Array<DocgeniLibrary>`
- 默认：`[]`

组件库配置，可以是一个类库对象，也可以是类库数组。各字段说明见 [configuration/lib](configuration/lib)。旧配置 `libs` 仍然可用，不要和 `lib` 同时配置。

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

- 类型：`{ host?: string }`
- 默认：`null`

启用后，构建时会自动生成 `sitemap.xml`。`host` 用于指定生成链接的域名前缀。

生成规则：

- 每个文档只生成一条规范 URL，默认语言不带语言前缀，其他语言带 `/{locale}/` 前缀，不再为默认语言重复生成带前缀的地址；
- 会包含 `baseHref` 前缀、首页根路径（以 `/` 结尾），并对路径片段进行 URL 编码；
- 重复 URL 会自动去重，生成的地址与页面的 canonical 链接保持一致；
- 会为已知更新时间的页面输出 `<lastmod>`：文档页取源文件最后一次 Git 提交时间，首页取该语言下所有页面的最新时间，无法获取时省略；
- 组件页面除入口路径外，还会收录实际存在的 `overview`、`examples`、`api` 子页面。

## algolia <label>2.0+</label>

- 类型：`DocgeniAlgoliaConfig`
- 默认：`null`

配置 Algolia [DocSearch](https://docsearch.algolia.com) 作为可选增强。Docgeni 使用当前 `@docsearch/js`（v5）渲染 DocSearch 弹窗，需要填写 `apiKey` 与 `indexName`。`appId` 可选，未填写时沿用 DocSearch 旧版默认应用 ID `BH4D9OD16A`，以兼容旧配置；建议按 Algolia 控制台补全实际 `appId`。

```js
{
  algolia: {
    appId: 'Your app id',   // Algolia Application ID
    apiKey: 'Your api key', // 申请 DocSearch 通过后，邮件中会提供站点专属 Key
    indexName: 'docgeni',   // 索引名称
  }
}
```

配置后使用 DocSearch 提供的 Algolia 搜索体验；未配置或缺少 `apiKey`/`indexName` 时，自动使用内置本地全文搜索。若网站不符合 DocSearch [免费申请条件](https://docsearch.algolia.com/docs/who-can-apply/)，可自行 [部署爬虫](https://docsearch.algolia.com/docs/legacy/run-your-own/) 抓取站点内容并上传至 Algolia。

## hooks <label>3.1.0+</label>

- 类型：`DocgeniBuildHooks`
- 默认：`undefined`

构建生命周期钩子，仅支持在 `.docgenirc.js` 或 `.docgenirc.ts` 中配置。每个钩子接收 `DocgeniBuildHookContext`，可以返回 `Promise`，Docgeni 会等待其完成。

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

- `beforeBuild`：在配置校验通过后、清理输出与编译之前执行。构建和监听模式启动时各执行一次，增量编译不会重复执行。
- `afterBuild`：在完整构建（包括 Angular 站点构建）结束后执行一次。`docgeni serve` 和监听模式不会触发。
- 上下文：`config`（归一化后的配置）、`cwd`、`docsDir`、`siteDir`、`outputDir`（均为绝对路径）以及 `watch` 标记。
- 钩子抛出异常时构建会失败，并保留原始错误信息。
