---
title: 自定义主题
path: 'custom-theme'
order: 15
toc: content
---

除内置的 `default`、`angular`、`vue`、`react`、`ai` 主题外，Docgeni 支持通过本地目录、单文件或 npm 包编写自定义主题。你可以继承内置主题（或其他自定义主题），按需覆盖样式、通过模板插槽插入局部内容、替换单个区域出口，或接管整页布局，同时复用现有的文档正文、组件示例与 OpenAPI 路由页面。

## 配置入口

在 `.docgenirc.ts`（或 `.docgenirc.js`）中通过 `theme` 指定主题来源：

```ts
import type { DocgeniConfig } from '@docgeni/core';

export default {
    // 1. 内置主题：'default' | 'angular' | 'vue' | 'react' | 'ai'
    // theme: 'vue',

    // 2. 本地目录或单文件（相对仓库根目录，以 ./、../ 或绝对路径开头）
    theme: './.docgeni/theme',

    // 3. npm 包名（支持 scoped 包与子路径，如 '@my-org/docgeni-theme'、'@my-org/docgeni-theme/compact'）
    // theme: 'docgeni-theme-brand',
} satisfies DocgeniConfig;
```

- **本地目录**：优先读取目录下的 `package.json`（`docgeni.theme` → `exports` → `fesm2022` / `esm2022` / `module` / `main`），未配置时自动查找 `index.ts`、`index.mts`、`index.js`、`index.mjs`。若目录内存在 `styles.scss`、`styles.less`、`styles.sass` 或 `styles.css` 且主题定义未显式指定 `styles`，会自动加载该样式文件。
- **本地单文件**：直接指向 `.ts` / `.mts` / `.js` / `.mjs`（可省略扩展名），例如 `./.docgeni/theme/index.ts`。
- **npm 包**：从 `node_modules` 解析包入口（支持 `package.json` 的 `docgeni.theme`、`exports`、`fesm2022`、`esm2022`、`module`、`main` 以及根目录 `index.*`），并支持通过 `package.json` 的 `docgeni.styles` 或 `style` 声明主题样式。

## 主题定义结构（`defineTheme`）

主题入口文件必须使用 `export default` 导出一个静态主题定义对象，推荐使用 `@docgeni/template` 提供的 `defineTheme` 获得完整类型提示：

```ts
import { defineTheme } from '@docgeni/template';

export default defineTheme({
    name: 'brand',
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

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 主题名称，用于生成 `body` 上的 `dg-theme-<name>` 类名；缺省时由目录名、文件名或包名推导 |
| `extends` | `string` | 继承的父主题，可以是内置主题名（`'default'` / `'angular'` / `'vue'` / `'react'` / `'ai'`）、相对路径或 npm 包名，支持多层继承 |
| `styles` | `string \| string[]` | 样式文件路径（相对入口文件或主题根目录）。样式会按继承链顺序追加到生成站点的全局样式之后，确保覆盖内置样式 |
| `themeConfig` | `Partial<DocgeniThemeConfig>` | 该主题提供的默认布局、导航、目录、页脚与搜索配置 |
| `outlets` | `Partial<DocgeniThemeOutlets>` | 按区域出口名替换的 Angular Standalone 组件 |
| `layout` | `Type<unknown>` | 替换整页根布局的 Angular Standalone 组件 |
| `providers` | `Array<Provider \| EnvironmentProviders>` | 主题附加的 Angular providers |

<alert type="info">构建阶段会静态分析入口文件的默认导出对象以解析 `extends`、`styles`、`themeConfig` 等元数据，因此这些字段请直接写成静态字面量，不要在入口中动态拼装或展开变量。</alert>

## 场景一：继承内置主题，只覆盖样式

最常见的方式是继承内置主题（例如 `vue` 或 `angular`），只覆盖品牌色、字体或局部样式。

目录结构：

```
.docgeni/theme/
├── index.ts
└── styles.scss
```

`.docgeni/theme/index.ts`：

```ts
import { defineTheme } from '@docgeni/template';

export default defineTheme({
    name: 'brand',
    extends: 'vue',
    styles: ['./styles.scss'],
});
```

`.docgeni/theme/styles.scss`：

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

继承内置主题时，Docgeni 会自动在 `<body>` 上同时保留父主题和子主题的类名（例如 `dg-theme-vue dg-theme-brand`），因此内置 `vue` / `angular` 主题的视觉样式与深色模式规则会完整保留，你只需针对 `body.dg-theme-brand` 增量覆写即可。

## 场景二：使用模板插槽扩展内置布局与组件（`ThemeTemplateDef`）

当只想在导航栏、侧边栏、文档页或全站顶部/底部插入额外内容（例如版本徽标、公告条、自定义按钮、评论区），无需重写整块组件，直接使用 `@docgeni/template` 导出的 `Layout`（`<dg-layout>`）或各内置组件，配合 `ThemeTemplateDef`（`<ng-template dgName="...">`）即可。

`<dg-layout>` 与每个内置 outlet 组件使用**完全一致的插槽名和写法**：

- **全局注入**：在自定义 `layout` 中包裹 `<dg-layout>`，通过 `<ng-template dgName="...">` 声明的模板会自动沿 Angular DI 树穿透 `<dg-theme-outlet>` 与 `<router-outlet>`，注入到目标内置组件中。
- **局部注入**：在自定义 `outlets.*` 中包裹对应内置组件（如 `<dg-navbar>`、`<dg-doc-page>`），直接传入 `<ng-template dgName="...">`；当与 `<dg-layout>` 存在同名插槽时，**局部插槽优先**，未覆盖的插槽继续继承 `<dg-layout>`。

### 在 `<dg-layout>` 中全局注入插槽

`.docgeni/theme/brand-layout.component.ts`：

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

### 在单个内置组件中局部注入插槽

例如仅在导航栏操作区插入自定义按钮（无需自定义 `layout`）：

`.docgeni/theme/brand-navbar.component.ts`：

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

<alert type="info">在自定义 `outlets.*` 中包裹内置组件（如 `<dg-navbar>`、`<dg-sidebar>`、`<dg-footer>`）时，建议为包裹组件添加 `host: { style: 'display: contents' }`，避免外层自定义宿主元素破坏 `<dg-layout>` 现有的 Flex / Grid 布局与样式选择器。如果插入文本按钮，请使用自定义样式类，不要复用固定 32×32 尺寸的 `.action-icon`。</alert>

### 支持的模板插槽清单（`DocgeniThemeTemplateName`）

| 归属组件 | 插槽名（`dgName`） | 位置说明 |
| --- | --- | --- |
| `Layout` (`<dg-layout>`) | `layout-before` / `layout-after` | 整页最前 / 最后（布局容器之外） |
| `Navbar` (`<dg-navbar>`) | `navbar-brand-before` / `navbar-brand-after` | 品牌区域（Logo 与标题）前后 |
| | `navbar-nav-before` / `navbar-nav-after` | 频道导航列表前后 |
| | `navbar-actions-before` / `navbar-actions-after` | 右侧操作图标区首尾 |
| `Sidebar` (`<dg-sidebar>`) | `sidebar-header-before` / `sidebar-header-after` | 侧边栏头部（Logo 与标题）前后；仅 `layout: 'sidebar'` 渲染 |
| | `sidebar-menu-before` / `sidebar-menu-after` | 侧边栏菜单列表前后 |
| | `sidebar-actions-before` / `sidebar-actions-after` | 侧边栏底部操作区前后 |
| `Footer` (`<dg-footer>`) | `footer-before` / `footer-after` | 页脚内容前后（即使未配置 `themeConfig.footer` 也会显示页脚） |
| `Home` (`<dg-home>`) | `home-hero-before` / `home-hero-after` | 首页 Hero 区域前后 |
| | `home-hero-actions-before` / `home-hero-actions-after` | Hero 按钮组前后；仅配置了 `hero` 时渲染 |
| | `home-features-before` / `home-features-after` | 首页 Features 区域前后 |
| | `home-content-before` / `home-content-after` | 首页底部 extra-content 内容前后 |
| `DocPage` (`<dg-doc-page>`) | `doc-header-before` / `doc-content-before` / `doc-content-after` / `doc-after` | 文档标题前、正文前、正文后、元信息后 |
| `TableOfContents` (`<dg-toc>`) | `toc-before` / `toc-after` | 目录列表前后（作用于默认目录组件，支持在 `<dg-toc>`、`<dg-doc-page>` 或 `<dg-layout>` 中透传） |
| `ComponentPage` (`<dg-component-page>`) | `component-header-before` / `component-header-after` / `component-content-before` / `component-content-after` / `component-after` | 组件页标题前后、组件子页面内容（概览 / 示例 / API）前后、页面底部（元信息后） |

> **渲染前提说明**：
> - `layout-before` / `layout-after` 始终渲染，位于整个布局容器外层。
> - `navbar-brand-*` 在 `layout: 'site'` 或独立页面（如首页）渲染；`layout: 'sidebar'` 的普通文档页品牌区在侧栏头部，请使用 `sidebar-header-*`。
> - `navbar-nav-*` 仅在 `navbar.nav: true`（或独立页）显示频道导航时渲染；`navbar-actions-*` 仅在导航栏操作区可见时渲染。
> - `sidebar-header-*` 仅在 `layout: 'sidebar'` 下渲染；`site` 布局没有侧栏头部，顶部品牌请使用 `navbar-brand-*`。
> - `sidebar-actions-*` 位于侧栏底部，始终渲染；底部内置操作区本身仅在 `navbar.actions: false` 时显示。
> - `home-hero-*`、`home-hero-actions-*` 仅在配置了 `hero` 时渲染；`home-features-*`、`home-content-*` 始终渲染。
> - `component-header-*` 仅在解析到组件文档项时渲染；`component-content-*` 围绕 `<router-outlet>` 渲染；`component-after` 始终渲染。
> - `toc-before` / `toc-after` 仅在当前页面存在可见目录时渲染，且只作用于默认 `TableOfContents`；如果通过 `outlets.toc` 替换了目录组件，请使用自定义组件自身的内容。

## 场景三：按需替换区域出口组件（`outlets`）

自定义主题可以通过 `outlets` 替换单个或多个页面区域。**未提供的区域出口会自动回退到父主题及 Docgeni 内置的默认组件**。

支持的 7 个区域出口：

| 区域出口名 | 默认组件 | 作用区域 |
| --- | --- | --- |
| `navbar` | `Navbar` | 顶部导航栏 |
| `sidebar` | `Sidebar` | 左侧菜单栏 |
| `toc` | `TableOfContents` | 文档目录组件（文档页右侧目录、侧边栏菜单目录、组件文档目录） |
| `footer` | `Footer` | 文档页与首页底部页脚 |
| `home` | `Home` | 首页（配置了 `hero` 或 `features` 时） |
| `docPage` | `DocPage` | 普通文档页主体（含标题、正文、目录、上下页） |
| `componentPage` | `ComponentPage` | 组件文档页主体（含概览 / 示例 / API Tab 与 `<router-outlet>`） |

在自定义区域出口组件中，可通过 `injectViewContext()` 获取站点配置、频道、菜单、当前文档、目录、语言、外观模式等响应式 Signal，也可直接复用 `@docgeni/template` 导出的基础组件（如 `Logo`、`Search`、`LocalesSelector`、`AppearanceSwitcher`、`Footer`、`ContentViewer`、`TableOfContents`、`DocHeader`、`DocMeta`、`DocPagesLinks` 以及 `TranslatePipe` 等）。

例如，只替换顶部导航栏，其余区域出口继续沿用 `vue` 主题默认实现：

`.docgeni/theme/brand-navbar.component.ts`：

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

`.docgeni/theme/index.ts`：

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

<alert type="info">若替换 `componentPage` 区域出口，请务必在模板中保留 `<router-outlet></router-outlet>`，以承接组件文档的概览、示例和 API 子路由。</alert>

## 场景四：完全替换整页 Layout

当需要彻底调整页面骨架（如三栏结构或完全自定义页壳）而不复用 `<dg-layout>` 时，可以通过 `layout` 替换默认根布局组件。

在自定义 Layout 中只需放置 `<router-outlet></router-outlet>`，所有文档正文、组件示例（含实时预览与 API 页）以及 OpenAPI 接口文档页面仍由 Docgeni 现有路由组件正常渲染。同时你也可以通过 `<dg-theme-outlet name="navbar" />` / `<dg-theme-outlet name="sidebar" />` / `<dg-theme-outlet name="footer" />` 复用当前主题的区域出口组件。

`.docgeni/theme/brand-layout.component.ts`：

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

`.docgeni/theme/index.ts`：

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

- 给主滚动容器添加 `.dg-scroll-container` 类名，可让目录（TOC）滚动高亮绑定到该容器；若页面使用浏览器窗口滚动而未设置 `.dg-scroll-container`，目录服务会自动回退监听 `window` 滚动。
- 即使替换了整页 `layout`，`<dg-root>` 依然会在路由切换时自动同步 `view.channel()`、`view.sidebarMenus()` 和 `view.isStandalonePage()`。

## 打包与发布 npm 主题包

如需在多个文档仓库之间复用自定义主题，可将其发布为 npm 包（建议使用 `ng-packagr` 编译为标准 Angular 包）：

`package.json` 示例：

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

在业务仓库中安装后，直接在 `.docgenirc.ts` 配置包名即可：

```ts
export default {
    theme: '@my-org/docgeni-theme-brand',
};
```

> 若在 `defineTheme({ styles: [...] })` 中显式声明了 `styles`，会优先使用 `defineTheme` 中的配置；未声明时按顺序回退到 `package.json` 的 `docgeni.styles`、`style`，以及主题根目录下的 `styles.scss` / `styles.less` / `styles.sass` / `styles.css`。

## 配置优先级说明

当父主题、子主题和站点 `.docgenirc.ts` 同时配置了 `themeConfig` 时，合并优先级从高到低为：

1. 站点配置中的 `themeConfig`（以及 `toc` / `footer` 等显式顶层字段）
2. 站点配置中显式指定的 `mode`（仅影响 `layout` 与 `navbar.nav`）
3. 当前自定义主题的 `themeConfig`
4. 继承链上父主题的 `themeConfig`
5. Docgeni 默认值

样式加载顺序为：内置站点样式（`src/styles.scss`）→ `publicDir` 额外样式（如 `styles.less`）→ `build.styles` → 继承链中从父主题到子主题的 `styles`，保证子主题样式优先级高于父主题与内置样式。

## 常用公开 API（`@docgeni/template`）

### 视图上下文（`injectViewContext()` → `DocgeniViewContext`）

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `config` / `locales` / `showLocales` / `appearanceEnabled` | 静态只读属性 | 站点配置、多语言列表、是否显示语言切换、是否启用外观切换 |
| `theme` / `themeConfig` / `layout` | `Signal` | 当前主题名、解析后的 `themeConfig`、当前布局（`'site' \| 'sidebar'`） |
| `channelNav` / `actionNav` / `searchEnabled` / `footerHtml` | `Signal` | 频道导航开关、顶栏操作区开关、搜索开关、页脚 HTML |
| `locale` / `isDefaultLocale` / `appearance` / `isDark` | `Signal` | 当前语言、是否默认语言、外观模式与暗色状态 |
| `homeMeta` | `Signal<HomeDocMeta \| undefined>` | 首页元数据（`hero`、`features`、`contentPath`） |
| `navs` / `channels` / `docItems` / `channel` / `sidebarMenus` | `Signal` | 导航树、一级频道、扁平文档列表、当前频道、侧栏菜单 |
| `docItem` / `componentDocItem` / `docPages` | `Signal` | 当前文档项、当前组件文档项、上一篇 / 下一篇链接 |
| `isStandalonePage` / `hasContentToc` / `showSidebar` | `Signal<boolean>` | 是否独立页、是否有正文目录、移动端侧栏抽屉状态 |
| `tocLinks` / `activeTocLink` | `Signal` | 当前文档目录列表与滚动高亮项 |
| `setAppearance(mode)` / `setTheme(name)` / `setThemeConfig(patch)` | 方法 | 运行时切换外观、主题（切回继承链内主题时保留父主题类名）与布局配置 |
| `setLocale(locale, options?)` | 方法 | 切换语言并同步 URL 前缀与刷新站点导航（传入 `{ reload: false }` 可跳过刷新） |
| `toggleSidebar()` / `closeSidebar()` / `scrollToAnchor(id)` | 方法 | 切换/关闭移动端侧栏抽屉、滚动至指定标题锚点 |
| `getAssetsContentPath(path)` | 方法 | 将文档相对路径解析为 `assets/content/...` URL |

### 可复用基础组件与管道

| 导出符号 | 选择器 / 管道名 | 输入与说明 |
| --- | --- | --- |
| `DocHeader` | `<dg-doc-header>` | 可选 `title` / `subtitle` / `version`，缺省自动读取当前 `docItem` |
| `ContentViewer` | `<dg-content-viewer>` | 可选 `docItem` / `url` / `content`，缺省自动渲染当前 `docItem` |
| `DocPagesLinks` | `<dg-doc-pages-links>` | 可选 `docPages`，缺省自动读取当前 `docPages()` 并响应路由变化 |
| `DocMeta` | `<dg-doc-meta>` | 可选 `docItem`，缺省自动读取当前 `docItem`，展示构建期采集的贡献者、最后更新时间与编辑此页链接 |
| `TableOfContents` | `<dg-toc>` | 可选 `container`（默认 `'.dg-scroll-container'`），支持 `toc-before` / `toc-after` |
| `Footer` | `<dg-footer>` | 响应式渲染 `themeConfig.footer`，支持 `footer-before` / `footer-after` |
| `Logo` / `Search` / `LocalesSelector` / `AppearanceSwitcher` | `<dg-logo>` / `<dg-search>` / `<dg-locales-selector>` / `<dg-appearance-switcher>` | 零输入基础积木，直接读取站点上下文 |
| `Navbar` / `Sidebar` / `Footer` / `TableOfContents` / `Home` / `DocPage` / `ComponentPage` / `Layout` | `<dg-navbar>` 等 | 默认区域出口与根布局组件，均支持零输入与 `ThemeTemplateDef` 模板插槽 |
| `TranslatePipe` | `dgTranslate` | 内置多语言文案翻译管道（如 `'PRE_PAGE' \| dgTranslate`） |

### 主题定义与类型导出

`defineTheme`、`ThemeOutlet`、`ThemeTemplateDef`、`DocgeniThemeDefinition`、`DocgeniThemeOutletName`、`DocgeniThemeOutlets`、`DocgeniThemeTemplateName`、`DocgeniViewContext`、`DocgeniDocPages`、`TocLink`。

如需了解更多全局配置项，请参考 [全局配置](/configuration/global#theme)。
