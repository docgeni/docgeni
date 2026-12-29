# 运行期模板与主题系统架构

本文档说明 `@docgeni/template` 在生成站点中的运行期启动流程、状态与路由管理、布局配置模型、内置/自定义主题解析与扩展机制，以及内置 Markdown 组件体系。

---

## 1. 应用启动与路由机制

生成的 `.docgeni/site` 应用在引导阶段挂载 `DOCGENI_INITIALIZER_PROVIDERS`（`packages/template/src/initializer.ts`），以及由 `ConfigPlugin` 生成的 `CONFIG_TOKEN`（`content/config.ts`）和主题 providers（`content/theme.ts`）：

1. **`GlobalContext`（`services/global-context.ts`）**：
   - 构造阶段同步执行 `setup()`：解析当前语言（URL 前缀 → `localStorage` → 浏览器语言 → `defaultLocale`）并同步 `<html lang>` 与 `dir`、恢复浅色/深色外观模式（设置 `html[theme="dark"]` 与 `color-scheme`）、解析 `themeConfig` 并同步 `document.body` 类名（`dg-layout-site` / `dg-layout-sidebar`、`dg-has-topbar`、`dg-theme-*`）。
   - `initialize()` 通过 `HttpClient` 加载 `assets/content/navigations-<locale>.json`，填充 `homeMeta`、`navs` 与排序后的扁平 `docItems`；若存在 `contentsPath`（如 SSG 的 OpenAPI 内联内容包），自动拉取并回填到 `docItems`。
2. **`RouterResetService`（`services/router-reset.service.ts`）**：
   - 在 `GlobalContext.initialize()` 完成后动态构建并重置 Angular 路由表：
     - 根据 `locales` 生成默认语言路径与 `/<locale>/...` 前缀路由。
     - `enableLocaleNavigation()` 在浏览器端接管语言切换：先加载目标语言导航，再重建路由并前端跳转；`canMatch` 守卫会在进入其他语言前缀或前进/后退到其他语言的历史记录时同步切换。当前语言随每次导航写入历史记录状态的 `docgeniLocale`，刷新页面后仍可恢复；守卫加载目标语言失败时会取消本次导航，停留在当前页面。
     - 将首页、普通文档页（`DocPage`）、组件文档页（`ComponentPage`，含 Overview / Examples / API 子路由）、独立示例页（`ExampleViewer`）及兜底 404（`NotFound`）统一挂在根壳 `Layout`（`pages/root/root.component.ts`）下。
3. **`NavigationService`（`services/navigation.service.ts`）**：
   - 基于 Signal 维护当前激活的频道（`channel`）、当前文档项（`docItem`）、上下页（`docPages`）、是否独立页（`standalonePage`，如首页或无侧栏的独立页）、侧栏菜单（`sidebarMenus`）与移动端侧栏抽屉开关（`showSidebar`）。
4. **`DocgeniViewContext`（`services/view-context.ts`）**：
   - 通过 `injectViewContext()` 暴露给自定义主题与扩展组件的统一只读/操作门面（Signal 集合），屏蔽内部多个 Service 的耦合，覆盖站点配置、主题/布局/导航状态、多语言切换、外观切换、侧栏控制、TOC 链接与锚点滚动。

---

## 2. 布局与导航配置模型（`themeConfig`）

`themeConfig` 是 Docgeni v3 统一的布局与展示配置入口（兼容旧顶层 `mode`、`toc`、`footer` 字段）：

```ts
interface DocgeniThemeConfig {
    layout?: 'sidebar' | 'site';
    navbar?: boolean | { nav?: boolean; actions?: boolean };
    toc?: 'content' | 'menu' | 'hidden' | false;
    footer?: string;
    search?: {
        disable?: boolean;
        provider?: 'local' | 'algolia';
    };
}
```

### 2.1 `layout` 与 `navbar` 映射规则
- **`layout`** 控制页面骨架：
  - `'site'`：顶栏固定（`position: fixed`），左侧栏在顶栏下方固定，正文区留出侧栏宽度；`document.body` 挂载 `dg-layout-site`。
  - `'sidebar'`：左右分栏（左侧全高侧栏，右侧为顶栏 + 滚动正文区）；首页等独立页自动隐藏侧栏并在顶栏展示品牌 Logo/标题；`document.body` 挂载 `dg-layout-sidebar`。
- **`navbar`** 控制顶部导航栏内容：
  - 支持布尔简写：`false` 等价于 `{ nav: false, actions: false }`，`true` 等价于 `{ nav: true, actions: true }`。
  - `navbar.nav`：为 `true` 时，一级目录作为顶部频道导航显示，左侧栏仅显示当前频道子菜单；为 `false` 时，所有目录作为分组展示在左侧栏。
  - `navbar.actions`：为 `true` 时，搜索、语言切换、外观切换与仓库链接位于顶栏右侧；为 `false` 时隐藏顶栏操作区并在左侧栏展示搜索与底部图标行。
  - 在 `sidebar` 布局下，`navbar.nav` 与 `navbar.actions` 同时为 `false`（或 `navbar: false`）时，文档页隐藏顶栏（`body` 不含 `dg-has-topbar`）。
- **`mode` 兼容推导**：未显式配置对应字段时，`mode: 'lite'` 推导为 `layout: 'sidebar', navbar.nav: false`，`mode: 'full'` 推导为 `layout: 'site', navbar.nav: true`。

### 2.2 移动端响应式行为
- 在断点 `dg-media-breakpoint-down('md')`（`< 768px`）下：
  - 侧栏转为可滑出的抽屉（`dg-sidebar-show` + 遮罩层 `.dg-doc-viewer-backdrop`）。
  - 顶栏按钮 `.navbar-toggler` 与 `.sidebar-toggler` 按各内置主题风格独立定制，展开态（`.dg-navbar.show`）纵向依次排列搜索栏、频道导航（下拉子导航转为内联手风琴）与横向操作图标栏。

---

## 3. 主题解析、继承与扩展体系

### 3.1 构建期静态解析（`packages/core/src/theme-resolver.ts`）
`resolveDocgeniTheme()` 支持三类 `config.theme` 写法：
1. **内置主题名**：`'default'` | `'angular'` | `'vue'` | `'react'`。
2. **本地主题路径**：目录（自动查找 `index.{ts,mts,js,mjs}` 及约定样式 `styles.{scss,less,sass,css}`）或单文件。
3. **npm 主题包名**：按 `package.json` 的 `docgeni.theme` → `exports` → `fesm2022` / `esm2022` / `module` / `main` → `index.*` 解析入口，按 `docgeni.styles` / `style` / 约定样式解析样式。

解析器通过 TypeScript AST 静态读取入口文件 `export default`（含 `defineTheme({...})`）中的 `name`、`extends`、`styles`、`themeConfig`，递归解析多层继承链并检测循环继承，最终：
- 将主题样式链按**父主题 → 子主题**顺序追加到生成站点 `angular.json` 的全局样式末尾；
- 生成 `.docgeni/site/src/app/content/theme.ts`，把继承链上的主题定义通过 `ɵprovideDocgeniTheme(...)` 注册到 Angular DI 容器（`DOCGENI_THEME`、`DOCGENI_THEME_CHAIN`、`THEME_OUTLETS`、`THEME_LAYOUT`）。

### 3.2 内置 4 套主题默认配置

| 主题 | 视觉风格 | 默认 `themeConfig` | 样式文件 |
| --- | --- | --- | --- |
| `default` | Docgeni 默认浅色/深色风格 | 随 `mode` 推导 | `styles/navbar.scss`, `styles/layout.scss` 等基础样式 |
| `angular` | `angular.dev` 风格（`DM Mono`、渐变 Tab/目录、半透明顶栏） | 随 `mode` 推导 | `styles/theme-angular.scss` |
| `vue` | VitePress / Vue 官方文档风格（翡翠绿、独立左侧栏） | `layout: 'sidebar'`, `navbar: { nav: true, actions: true }`, `toc: 'content'` | `styles/theme-vue.scss` |
| `react` | `react.dev` 风格（青蓝胶囊导航与搜索、磨砂顶栏、悬浮代码卡） | `layout: 'site'`, `navbar: { nav: true, actions: true }`, `toc: 'content'` | `styles/theme-react.scss` |

### 3.3 `themeConfig` 合并优先级（从高到低）
1. `.docgenirc.*` 中显式配置的 `themeConfig`（及显式顶层 `toc` / `footer`）
2. `.docgenirc.*` 中显式指定的 `mode`（仅影响 `layout` 与 `navbar.nav`）
3. 当前自定义主题声明的 `themeConfig`
4. 继承链上父主题声明的 `themeConfig`
5. Docgeni 默认值

### 3.4 三层主题定制扩展点（`packages/template/src/theme/`）
1. **样式覆写**：通过 `body.dg-theme-<name>`（及 `:root[theme='dark']`）覆写 CSS 变量与组件样式。
2. **模板插槽（`ThemeTemplateDef` / `dgName`）**：在 `<dg-layout>` 或各页面组件内部通过 `<ng-template dgName="...">` 注入内容（如 `layout-before/after`、`navbar-brand-before/after`、`navbar-nav-before/after`、`navbar-actions-before/after`、`sidebar-header/menu/actions-before/after`、`doc-header-before`、`doc-content-before/after`、`doc-after`、`toc-before/after`、`footer-before/after`、`home-hero-actions-before/after`、`home-features/content-before/after`、`component-header/content-before/after`、`component-after`），支持沿 DI 层级向子出口透传且局部定义优先。
3. **区域出口与整页布局替换**：
   - `outlets`（`ThemeOutlet`）：按区域名独立替换 6 个默认组件（`navbar`、`sidebar`、`footer`、`home`、`docPage`、`componentPage`），未替换的区域自动回退到父主题/默认组件。
   - `layout`：提供自定义根布局组件完全接管整页骨架。

---

## 4. 搜索与内置 Markdown 组件

- **双引擎搜索（`services/search.service.ts` + `shared/search/`）**：
  - `provider: 'local'`：按语言懒加载 `assets/content/search-index-<locale>.json`，在浏览器端完成全文匹配、排序与关键词摘要高亮。
  - `provider: 'algolia'`：接入 `@docsearch/js`（配置了 `algolia.apiKey` 与 `algolia.indexName` 时自动作为默认 provider）。
- **内置组件与扩展（`packages/template/src/built-in/`）**：
  - 内置 `alert`、`label`、`tabs`、`segments`、`code-copy` 组件，由 `ContentViewer` + `DomPortalOutlet` 在文档 HTML 渲染完成后动态挂载为 Angular 组件实例。
  - 支持通过 `addBuiltInComponents()` 与 `.docgeni/components`（`CustomComponentsPlugin`）注册用户自定义 Markdown 组件。
