# AGENTS.md

本文件为 AI Agent 与开发者提供 Docgeni 仓储的结构概览、整体架构、包依赖关系以及日常开发与提交规范。更深入的技术设计文档存放在 [`tech/`](./tech/) 目录。

## 1. 项目概览

Docgeni 是专为 Angular 组件库与文档站点设计的文档生成工具（当前主版本 `3.x`，基于 Angular 22、TypeScript 6、pnpm 9 Monorepo）。核心能力包括：

- **Markdown 文档站生成**：基于 `docs/` 目录与 Front Matter 自动构建多语言导航、菜单、路由、目录（TOC）、本地全文搜索索引与 Algolia DocSearch 接入。
- **Angular 组件库文档**：通过 `@docgeni/ngdoc`（`ts-morph`）静态解析组件/指令/服务/管道/接口的 API 声明，并编译组件实时示例（Live Examples）与源码高亮包。
- **OpenAPI 3.x 文档**：支持单份或多份 YAML/JSON OpenAPI 规范（含 `$ref`、Webhooks、Callbacks、多语言规范）自动生成接口概览、操作页与模型页。
- **可定制主题与布局系统**：内置 `default`、`angular`、`vue`、`react` 四套主题，支持通过 `defineTheme` 继承主题、覆写样式、替换区域出口（`outlets`）与模板插槽（`ThemeTemplateDef`）。
- **多渲染模式**：支持 `csr`、`ssg`（预渲染静态 HTML 与 404.html）、`ssr`。

---

## 2. 仓储目录结构

```text
docgeni/
├── AGENTS.md                   # AI Agent 与开发者总览入口（本文件）
├── tech/                       # 深入技术架构与设计文档
│   ├── architecture.md               # 整体架构、编译管线、Builder 与插件体系
│   ├── packages-and-dependencies.md  # 仓储结构、包职责、内外依赖关系与发布流程
│   └── runtime-and-theme.md          # 运行期 @docgeni/template 架构、布局与主题系统
├── packages/                   # Monorepo 子包
│   ├── toolkit/                # @docgeni/toolkit：底层工具库（文件系统、模板、日志、Git、字符串等）
│   ├── ngdoc/                  # @docgeni/ngdoc：基于 ts-morph 的 Angular API AST 解析器
│   ├── core/                   # @docgeni/core：编译主控、Builders、Plugins、OpenAPI、主题解析与站点生成
│   ├── cli/                    # @docgeni/cli：命令行入口（build / serve / init）与 ng-add Schematic
│   ├── template/               # @docgeni/template：运行期 Angular 站点组件库、服务与内置主题样式
│   ├── create-docgeni/         # create-docgeni：脚手架入口包（包装 @docgeni/cli）
│   └── a-lib/                  # @docgeni/alib：用于文档站演示与测试的示例 Angular 组件库（不纳入 pnpm-workspace）
├── docs/                       # Docgeni 官方中/英文文档源（zh-cn 在根目录，en-us 在 docs/en-us/）
├── .docgeni/                   # 官方文档站的自定义主题（.docgeni/theme）、静态资源（public）及生成的 site
├── .docgenirc.ts               # Docgeni 官方文档站配置文件
├── examples/                   # 示例工程（full / lite）
├── scripts/                    # 构建、接口同步、版本同步与发布脚本
├── test/                       # Node/Jasmine 测试启动入口（test/bootstrap.ts）
├── angular.json                # Angular CLI 工作区（配置 template 与 a-lib 两个项目）
├── pnpm-workspace.yaml         # pnpm 工作区定义（6 个发布/脚手架包）
├── tsconfig.json               # 根 TypeScript 配置与 @docgeni/* paths 映射
└── commitlint.config.js        # Conventional Commits 校验规则
```

---

## 3. 整体架构

Docgeni 采用**双阶段架构（构建期元数据与站点代码生成 + Angular CLI 构建/运行期渲染）**：

```text
用户配置 (.docgenirc.*) + docs/ + Angular Libs + OpenAPI Specs + Custom Theme
                                  │
                                  ▼
                ┌──────────────────────────────────────┐
                │   @docgeni/cli (build / serve / init)│
                └─────────────────┬────────────────────┘
                                  │ 调用 new Docgeni(options).run()
                                  ▼
    ┌──────────────────────────────────────────────────────────────┐
    │                    @docgeni/core (Node 构建期)                │
    │                                                              │
    │  1. resolveTheme()   ── 静态解析内置/本地/npm 主题及继承链    │
    │  2. beforeRun hook   ── AngularSitePlugin 生成 .docgeni/site │
    │  3. verifyConfig()   ── 校验配置、目录、渲染模式与主题         │
    │  4. run hook         ── BuiltInComponentPlugin 处理自定义组件 │
    │  5. DocgeniCompilationImpl (支持全量 & watch 增量编译)：      │
    │     • DocsBuilder       (Markdown → HTML, 链接规范化/死链检测) │
    │     • LibrariesBuilder  (@docgeni/ngdoc 解析 API + 示例编译)  │
    │     • OpenApiBuilder    (解析 OpenAPI 3.x → 概览/接口/模型页) │
    │     • NavsBuilder       (合并导航、输出 navigations & 搜索索引)│
    │     • ConfigPlugin      (输出 content/config.ts & theme.ts)  │
    │     • SitemapPlugin     (按配置输出 src/sitemap.xml)          │
    │  6. done hook        ── AngularSitePlugin 执行 ng build/serve│
    └─────────────────────────────┬────────────────────────────────┘
                                  │ 生成源码 & 静态资源到 .docgeni/site/
                                  ▼
    ┌──────────────────────────────────────────────────────────────┐
    │         .docgeni/site (生成的 Angular 应用)                   │
    │         运行期依赖 @docgeni/template                          │
    │  • APP_INITIALIZER: GlobalContext + RouterResetService       │
    │  • Layout / ThemeOutlet / ThemeTemplateDef 渲染壳与主题插槽    │
    │  • DocPage / ComponentViewer / Home / NotFound / Search      │
    └──────────────────────────────────────────────────────────────┘
```

详细生命周期、Tapable 钩子列表、Builder 职责与插件清单见 [`tech/architecture.md`](./tech/architecture.md)；运行期服务、布局类名与主题继承机制见 [`tech/runtime-and-theme.md`](./tech/runtime-and-theme.md)。

---

## 4. 类库依赖关系

### 4.1 内部包依赖拓扑

```text
                      create-docgeni
                            │
                            ▼
                      @docgeni/cli ──────────────────────┐
                       ╱         ╲                       │
                      ▼           ▼                      ▼
              @docgeni/core   @docgeni/toolkit    @docgeni/template
               ╱         ╲        ▲               (Angular 运行期库，
              ▼           ╲      ╱                 供生成站点消费)
       @docgeni/ngdoc ─────┴────┘
```

> 说明：
> - `@docgeni/template` 在 `packages/template/package.json` 中不依赖任何 Node 侧的 `@docgeni/*` 包，与 `@docgeni/core` 通过 `packages/core/src/interfaces` ↔ `packages/template/src/interfaces` 共享配置与数据结构定义（可通过 `pnpm run sync-interfaces` 同步）。
> - `@docgeni/alib`（`packages/a-lib`）是示例与测试用 Angular 组件库，未列入 `pnpm-workspace.yaml`，仅由 `angular.json` 与 `.docgenirc.ts` 引用。

### 4.2 包职责与构建方式速查

| 包名 | 目录 | 角色 | 直接依赖的内部包 | 构建命令 / 方式 |
| --- | --- | --- | --- | --- |
| `@docgeni/toolkit` | `packages/toolkit` | 虚拟文件系统 Host、文件监听、Handlebars 模板、Git 元信息、日志/终端工具 | 无 | `pnpm run build:toolkit` (`tsc -b`) |
| `@docgeni/ngdoc` | `packages/ngdoc` | 基于 `ts-morph` 的 Angular 源码解析与 API 声明提取 | `@docgeni/toolkit` | `pnpm run build:ngdoc` (`tsc -b`) |
| `@docgeni/core` | `packages/core` | 编译主控、Builders、Plugins、Markdown、OpenAPI、主题解析器、Angular 站点生成器 | `@docgeni/toolkit`, `@docgeni/ngdoc` | `pnpm run build:core` (`tsc -b` + 复制模板) |
| `@docgeni/cli` | `packages/cli` | `docgeni` CLI（`build` / `serve` / `init`）与 `ng-add` Angular Schematic | `@docgeni/core`, `@docgeni/template`, `@docgeni/toolkit` | `pnpm run build:cli` (`tsc -b` + 复制 schematics) |
| `@docgeni/template` | `packages/template` | Angular 运行期站点组件、服务、主题系统与 4 套内置主题 SCSS | 无（与 `core` 同步 `interfaces/`） | `pnpm run build:template` (`ng-packagr` + `sass`) |
| `create-docgeni` | `packages/create-docgeni` | `npm create docgeni` 脚手架包装器 | `@docgeni/cli` | 纯 JS 入口，无编译步骤 |
| `@docgeni/alib` | `packages/a-lib` | 仓库内置示例组件库（供文档站与测试使用） | 无 | `pnpm run build:a-lib` (`ng-packagr`) |

完整依赖关系（含关键三方依赖、开发期 `tsconfig.json` paths 映射与发布产物 `dist/` 组装流程）见 [`tech/packages-and-dependencies.md`](./tech/packages-and-dependencies.md)。

---

## 5. 常用开发与验证命令

本仓库**强制使用 `pnpm`（`>=9.0.0`，Node `>=18.19.1`）**，不要使用 `npm` 或 `yarn`。

```bash
# 安装依赖
pnpm install

# 按依赖顺序构建核心 Node 包（toolkit → ngdoc → core）
pnpm run build:deps

# 单独构建 CLI 或运行期模板（含 SCSS 编译）
pnpm run build:cli
pnpm run build:template

# 完整构建并组装发布产物到 dist/
pnpm run build

# 运行 Node/Jasmine 单元测试（覆盖 toolkit / ngdoc / core / cli）
pnpm test

# 运行 @docgeni/template 的 Angular + Vitest 单元测试
pnpm test-template --no-watch --no-progress

# 代码规范与格式校验
pnpm run lint
npx prettier --check <changed-files>

# 本地启动 / 构建官方文档站（同时验证内部链接、死链检查与 SSG 预渲染）
pnpm run start-docs
pnpm run build-docs:dev

# 同步 core 与 template 的接口定义（当全量一致复制时使用）
pnpm run sync-interfaces
```

> 提示：`pnpm test` 中存在 3 个既有的 `xit` pending 用例（`#parser perf compare`、`#parser parse TETHYS`、`#ng-source-file should generate example module source success by ts-morph`），属预期状态。

---

## 6. 关键开发规范与注意事项

1. **接口双端一致性**：修改配置或导航数据结构（如 `DocgeniConfig`、`DocgeniThemeConfig`、`NavigationItem`）时，需同步维护：
   - `packages/core/src/interfaces/`
   - `packages/template/src/interfaces/`
   - `packages/core/src/index.ts` 与 `packages/template/src/public-api.ts` 的导出
   - `packages/cli/cli.schema.json`（如涉及用户配置字段）
2. **Angular 组件与状态规范**：`@docgeni/template` 使用 Angular 22 Standalone 组件、新控制流语法（`@if` / `@for`）、`inject()` 与 Signal（`signal` / `computed` / `input`），面向外部暴露的状态统一通过 `injectViewContext()`（`DocgeniViewContext`）收口。
3. **布局与主题类名约定**：
   - `document.body` 上只维护布局类 `dg-layout-site` / `dg-layout-sidebar`、`dg-has-topbar` 以及主题继承链类 `dg-theme-<name>`，不要重新引入已废弃的 `dg-mode-*` 类名。
   - 主题样式入口集中在 `packages/template/src/styles/index.scss`，内置主题样式分别位于 `theme-angular.scss`、`theme-vue.scss`、`theme-react.scss`（`default` 复用基础样式），需同时兼容浅色与 `:root[theme='dark']` 深色模式以及移动端断点（`dg-media-breakpoint-down('md')`）。
4. **文档双语同步**：修改用户可见功能或配置时，需同步更新 `docs/`（中文）与 `docs/en-us/`（英文），并执行 `pnpm run build-docs:dev` 验证文档构建与链接完整性。
5. **Commit 与 PR 规范**：
   - 受 `commitlint`（`@commitlint/config-angular`）与 Husky 钩子约束：`header-max-length` 为 `140`，允许的 `scope` 枚举为 `cli`、`core`、`template`、`alib`、`ngdoc`、`toolkit`、`deps`、`examples`（也可省略 scope；不要使用未在枚举中的 scope 如 `docs`）。
   - `pre-commit` 会自动对暂存文件运行 `pretty-quick --staged`。
   - Commit Message 与 PR 标题使用英文 Conventional Commits 格式。

---

## 7. 技术文档索引（`tech/`）

| 文档 | 内容说明 |
| --- | --- |
| [`tech/architecture.md`](./tech/architecture.md) | 整体架构、构建期与运行期边界、`Docgeni` 生命周期与 Tapable 钩子、四大 Builder、五大内置插件及生成站点产物结构 |
| [`tech/packages-and-dependencies.md`](./tech/packages-and-dependencies.md) | Monorepo 目录与工作区配置、内部包依赖拓扑、各包模块拆解、核心外部依赖与 `dist/` 发布构建流程 |
| [`tech/runtime-and-theme.md`](./tech/runtime-and-theme.md) | `@docgeni/template` 启动与路由重置、核心服务与 `DocgeniViewContext`、布局与 `themeConfig` 模型、内置/自定义主题解析与扩展点、内置 Markdown 组件 |
