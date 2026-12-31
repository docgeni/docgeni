# Docgeni 整体架构与编译管线

本文档基于当前代码库详细说明 Docgeni 的整体系统架构、核心编译生命周期、Builder 分工、插件体系以及生成站点的产物结构。

---

## 1. 系统总体架构

Docgeni 将文档站构建拆分为 **构建期（Node / TypeScript）** 与 **运行期（Angular SPA / SSG / SSR）** 两大部分，通过生成的 `.docgeni/site` Angular 工程衔接：

1. **CLI 接入层（`@docgeni/cli`）**
   - `packages/cli/src/index.ts` 使用 `yargs` 注册 `build`、`serve`（别名 `dev`）与 `init` 三个子命令。
   - `packages/cli/src/configuration.ts` 基于 `cosmiconfig` 加载 `.docgenirc.{ts,js,json,yaml,yml}`（以及 `package.json` 中的 `docgeni` 字段），并与 CLI 参数合并。
   - `init` 命令委托 Angular Schematic（`packages/cli/src/schematics/ng-add`）完成交互式配置与 `.docgenirc.js` / `docs/` 初始化。
2. **核心编译层（`@docgeni/core` + `@docgeni/ngdoc` + `@docgeni/toolkit`）**
   - `Docgeni` 主控类（`packages/core/src/docgeni.ts`）管理路径（`DocgeniPaths`）、虚拟文件系统 Host（`DocgeniFsHost`）、主题解析器、四大 Builder 与 Tapable 生命周期钩子。
   - 将 Markdown 文档、Angular 组件库 API/示例、OpenAPI 规范、主题配置与导航元数据编译输出到 `.docgeni/site` 目录。
   - 最后通过 `AngularSitePlugin` 调用 `@angular/cli`（`ng build` / `ng serve`）打包或启动开发服务器。
3. **运行期渲染层（`@docgeni/template`）**
   - `.docgeni/site` 作为标准 Angular 应用引入 `@docgeni/template`，在应用初始化阶段读取生成的 `config.ts`、`theme.ts` 与 `assets/content/navigations-<locale>.json`，动态注册路由并渲染站点。

---

## 2. `Docgeni` 主控类与生命周期钩子

`Docgeni`（`packages/core/src/docgeni.ts`）在构造时完成配置规范化（`normalizeConfig`）、路径初始化、虚拟 Host 创建、默认插件加载与 `Markdown` 初始化。调用 `docgeni.run()` 时按如下顺序执行：

```text
new Docgeni(options)
  ├─ normalizeConfig()          // 合并默认配置、appearance/switchTheme、lib/libs、themeConfig、build
  ├─ loadPresets() / loadPlugins()
  └─ Markdown.initializeConfig()

docgeni.run()
  ├─ 1. resolveTheme()          // 解析内置/本地/npm 主题及继承链，回填主题默认 themeConfig
  ├─ 2. hooks.beforeRun         // [AsyncSeriesHook] AngularSitePlugin 生成/同步 .docgeni/site 脚手架
  ├─ 3. verifyConfig()          // 校验 mode、themeConfig、renderMode、build、locales、docsDir、theme
  ├─ 4. clearAndEnsureDirs()    // 清理并重建 .docgeni/site/src/app/content 与 src/assets/content
  ├─ 5. hooks.run               // [AsyncSeriesHook] BuiltInComponentPlugin 编译并监听自定义组件
  ├─ 6. createCompilation()     // 触发 hooks.compilation，创建 DocgeniCompilationImpl
  │     └─ compilation.run()    // 执行全量编译、写出所有产物并启动文件监听
  ├─ 6.1 hooks.contentReady     // [SyncHook] 生成站点文件与路由就绪后立即启动 ng build / ng serve，与剩余内容任务重叠
  └─ 7. hooks.done              // [AsyncSeriesHook] AngularSitePlugin 等待已启动的 ng build / ng serve 完成
```

### 2.1 `DocgeniHooks` 清单

| 钩子名 | 类型 | 触发时机 |
| --- | --- | --- |
| `beforeRun` | `AsyncSeriesHook` | 主题解析完成后、配置校验前；`AngularSitePlugin` 在此构建站点工程目录 |
| `run` | `AsyncSeriesHook` | 清理输出目录后、首次编译前；`BuiltInComponentPlugin` 在此构建 `.docgeni/components` |
| `compilation` | `SyncHook<DocgeniCompilation>` | 每次全量或增量 `DocgeniCompilationImpl` 创建时；插件可挂载到 `compilation.hooks` |
| `docBuild` / `docBuildSucceed` | `SyncHook<DocSourceFile>` | 单篇 Markdown 文档构建前 / 后 |
| `docsBuild` / `docsBuildSucceed` | `SyncHook<DocsBuilder, DocSourceFile[]>` | 文档集合构建前 / 后 |
| `componentBuild` / `componentBuildSucceed` | `SyncHook<LibraryComponent>` | 单个组件库组件构建前 / 后 |
| `libraryBuild` / `libraryBuildSucceed` | `SyncHook<LibraryBuilder, LibraryComponent[]>` | 整个组件库构建前 / 后 |
| `emit` | `AsyncSeriesHook` | 预留的产物输出钩子 |
| `navsEmitSucceed` | `SyncHook<NavsBuilder, Record<string, DocItem[]>>` | 多语言导航清单写出完成后触发（此时搜索索引可能尚未写出，需要等待索引的插件请使用 `searchIndexEmitSucceed`）；`SitemapPlugin` 在此生成 `sitemap.xml` |
| `contentReady` | `SyncHook` | 本次编译的站点模块、导航与路由文件写完、延迟内容任务（搜索索引）开始前；`AngularSitePlugin` 在此提前拉起 `ng build` 或 `ng serve`，使内容编译尾部与 Angular 构建阶段并行重叠 |
| `contentReadyFailed` | `AsyncSeriesHook` | 触发 `contentReady` 后发生致命编译错误时、抛出原始错误前；`AngularSitePlugin` 在此终止并等待已启动的 Angular 子进程 |
| `searchIndexEmitSucceed` | `SyncHook` | 搜索索引 JSON 写出完成后触发 |
| `done` | `AsyncSeriesHook` | 编译与延迟任务全部完成后；`AngularSitePlugin` 在此等待 `contentReady` 阶段启动的 `ng build` 或 `ng serve` 结束，并同步延迟内容产物与 `404.html` |

---

## 3. 编译单元（`DocgeniCompilationImpl`）

`packages/core/src/compilation.ts` 定义了单次编译执行器，同时支持**全量编译**与 **watch 模式增量编译**：

### 3.1 全量编译流程
1. 启动 `toolkit.git.preloadFileInfo()` 预加载 Git 历史，同时执行 `docsBuilder.initialize()` & `librariesBuilder.initialize()`：扫描 `docsDir` 下的 Markdown 文档与 `config.libs` 中的组件库目录。
2. `docsBuilder.build()` & `librariesBuilder.build()`：解析 Markdown、提取组件 API 与编译示例源码。
3. `openApiBuilder.run()`：若配置了 `openapi`，解析所有 OpenAPI 规范、渲染页面并注册 watch。
4. `navsBuilder.build()`：汇总 docs、libs、openapi 与 `config.navs`，构建多语言导航树、路由映射、内部链接规范化/死链检测与本地搜索索引。
5. `docsBuilder.emit()` → `librariesBuilder.emit()` → `navsBuilder.emitNavigation()`：写出 HTML、示例模块、API JSON 与导航 JSON，并触发 `navsEmitSucceed`。
6. `docsBuilder.watch()`：在 watch 模式下监听文档变更并触发 `docgeni.compile(increment)`。
7. 触发 `compilation.hooks.buildSucceed`（`ConfigPlugin` 在此通过 `addEmitFiles` 注入 `config.ts` 与 `theme.ts`），随后批量写入 `preparedEmitFiles`；此时站点模块、导航 JSON、文档/示例静态产物和路由均已就绪，触发 `hooks.contentReady` 让 Angular 构建/开发服务器提前启动。
8. 延迟内容任务（当前为搜索索引 `SearchIndexBuilder`）与 Angular 构建并行执行，完成后触发 `searchIndexEmitSucceed`；随后 `done` 等待 `contentReady` 阶段启动的 Angular 命令与编译都结束后，由 `SiteBuilder` 将延迟产出的 `search-index-*.json` 兜底同步到构建产物并生成静态 `404.html`，最后依次触发 `seal` 与 `finish`。
9. 若触发 `contentReady` 后编译/延迟任务失败（非 watch 增量容错场景），先触发 `contentReadyFailed` 终止并等待已启动的 Angular 子进程，再抛出原始错误。

### 3.2 Watch 增量编译与容错
- 当文档、组件库或 OpenAPI 文件变更时，通过 `CompilationIncrement`（`docs` / `libraryBuilder + libraryComponents` / `openapi`）仅重建变更子集，再统一重算 `navsBuilder.build()` 与 `navsBuilder.emit()`。
- **错误边界**：全量构建与非 watch（CI）构建遇到错误直接 fail-fast；watch 模式的增量编译报错仅记录日志，不中断 `ng serve` 开发服务器。

### 3.3 构建性能与缓存
跨构建缓存存放在项目的 `node_modules/.cache/docgeni/`（`packages/core/src/build-cache.ts`），项目没有 `node_modules` 时跳过磁盘缓存。缓存读写失败不会中断构建。

- **Git 元信息**：`toolkit.git.preloadFileInfo()` 用一次 `git log --cc --name-only` 建立 `docsDir` 与各 `lib.rootDir` 下 Markdown 文件的历史索引。`--cc` 会列出合并提交中相对所有父提交都有改动的文件，因此冲突解决提交的作者和时间与单文件 `git log` 一致。`fileInfo()` 优先读取该索引，范围外的文件仍按单文件查询。索引按 `HEAD` 缓存在 `git-history.json`。
- **GitHub 贡献者登录名**：Git 历史索引就绪后即在后台开始解析，与文档和组件库编译并行；`NavsBuilder.build()` 汇总全部文档与组件概览的贡献者并统一回填。先批量读取仓库近期提交，剩余邮箱再并发搜索；单个仓库的网络请求总预算为 3 秒，遇到限流或请求失败即停止。结果缓存在 `github-logins.json`，未找到的邮箱缓存 7 天。watch 模式只读取缓存。
- **API 解析**：`DefaultNgParserHost` 加载 TypeScript 内置 lib，并为每次创建 `Program` 使用模块解析缓存；watch 重建时复用内容未变化的 `SourceFile`。多个语言共享的 API 声明只渲染一次描述。
- **模板**：`toolkit.template` 按模板路径缓存编译后的 Handlebars 模板。

---

## 4. 四大核心 Builder 与辅助模块

均位于 `packages/core/src/builders/` 与 `packages/core/src/openapi/`：

| 模块 | 文件位置 | 核心职责 |
| --- | --- | --- |
| **`DocsBuilder`** | `builders/docs-builder.ts`, `builders/doc-file.ts` | 扫描多语言 `docs/` 目录，解析 Front Matter（`title`、`path`、`order`、`toc`、`hidden`、`hero`、`features` 等），使用 `Markdown`（`marked` + `prismjs` + 自定义扩展 `tabs`/`code-group`/`embed`）转换为 HTML，提取标题锚点与 Git 元信息（最后更新时间、贡献者） |
| **`LibrariesBuilder`** | `builders/libraries-builder.ts`, `library-builder.ts`, `library-component.ts`, `examples-module.ts`, `example-imports.ts`, `only-filter.ts` | 遍历 `config.libs`，按 `apiMode`（`compatible` / `automatic`）调用 `@docgeni/ngdoc` 解析组件/指令/服务/管道/接口 API；扫描各组件的 `doc/` 概览与 `examples/` 示例，生成懒加载示例模块（`example-modules.ts`、`component-examples.ts`、`example-loader.ts`）、语法高亮 HTML 与源码 bundle JSON。示例源码原地引用：生成站点只写入 `index.ts` / `module.ts`，通过相对路径导入仓库原示例源码，不再把 `examples/` 复制到 `.docgeni/site`；`--only` 选择器在扫描阶段过滤组件与示例 |
| **`OpenApiBuilder`** | `openapi/builder.ts`, `resolver.ts`, `model.ts`, `renderer.ts` | 支持单份或多份 OpenAPI 3.x YAML/JSON 规范及多语言覆盖，递归解析内部与外部 `$ref`，按 `tag` 或 `path` 分组生成概览页、Operation 页、Schema 模型页、Webhook 与 Callback 页；SSG 下支持内联内容文件（`openapi-contents-<locale>.json`）减少水合请求 |
| **`NavsBuilder`** | `builders/navs/navs-builder.ts`, `docs-nav-merger.ts` | 依据 `isChannelNavEnabled()`（由 `themeConfig.navbar.nav` 推导）将 `docs` 目录、组件库与 OpenAPI 频道与用户配置的 `navs` 合并（支持 `null` 占位符及下拉菜单导航合并）；串联 `DocLinkProcessor`（`builders/links/`）规范化站内链接与执行死链校验；调用 `SearchIndexBuilder`（`builders/search-index-builder.ts`）生成 `search-index-<locale>.json` |

---

## 5. 内置插件清单

`Docgeni` 构造函数默认按以下顺序注册 5 个内置插件（外部也可通过 `options.plugins` / `options.presets` 扩展）：

1. **`MarkdownPlugin`**（`packages/core/src/plugins/markdown.ts`）：历史遗留的 Markdown 钩子占位插件（当前 Markdown 编译逻辑已直接内聚在 `DocSourceFile` 与 `Markdown` 类中）。
2. **`ConfigPlugin`**（`packages/core/src/plugins/config.ts`）：监听 `compilation.hooks.buildSucceed`，生成 `.docgeni/site/src/app/content/config.ts`（站点运行期配置 `DocgeniSiteConfig`）与 `theme.ts`（主题注册与继承链 `provideDocgeniTheme`）。
3. **`AngularSitePlugin`**（`packages/core/src/angular/site-plugin.ts` + `site-builder.ts` + `site-build-config.ts`）：
   - `beforeRun` 阶段：基于 `packages/core/src/site-template/` 创建或同步 `.docgeni/site` 工程；复制 `publicDir` 与 `.docgeni/app` 自定义应用文件；根据 `renderMode`（`csr` / `ssg` / `ssr`）生成或清理 `app.config.server.ts`、`main.server.ts`、`server.ts`、`app.routes.server.ts`；将 `config.libs` 路径映射写入 `tsconfig.app.json`（配置了 `prebuiltDir` 的类库映射到预编译包目录，默认仍映射到 `rootDir` 源码）；同步主题样式、`publicDir` 样式（含 `styles.less`）以及 `build.styles` / `build.assets` / `build.budgets` / `build.inlineStyleLanguage` 到站点 `angular.json`。
   - `contentReady` / `done` 阶段：提取并透传 Angular CLI 参数，在 `contentReady` 时提前启动 `ng build` 或 `ng serve`；`contentReadyFailed` 时终止并等待 Angular 子进程；`done` 阶段等待同一个命令 Promise 及全部延迟任务完成后再把搜索索引同步到输出目录，并从预渲染的 `404` 路由产出静态 `404.html`。
   - CLI：`docgeni serve --only <selector>` 支持重复或逗号分隔，选择器可为 `<component>`、`<lib>/<component>`、`<lib>/<component>/<example>` 或 `<component>/<example>`，未匹配时会报错退出。
4. **`CustomComponentsPlugin`（`built-in-component`）**（`packages/core/src/plugins/built-in-component/plugin.ts`）：在 `run` 阶段扫描 `componentsDir`（默认 `.docgeni/components`），生成并监听用户自定义内置组件入口模块，使其可在 Markdown 中以自定义标签使用。
5. **`SitemapPlugin`**（`packages/core/src/plugins/sitemap.ts`）：配置了 `sitemap.host` 时监听 `navsEmitSucceed`，根据所有语言路由生成 `.docgeni/site/src/sitemap.xml`。

---

## 6. 生成站点产物结构（`.docgeni/site`）

执行编译后，生成的 Angular 站点核心输出集中在两个目录：

```text
.docgeni/site/
├── angular.json                        # 动态生成的站点构建配置（样式链、资源、SSR/SSG、Budgets）
├── tsconfig.app.json                   # 含 lib paths 映射与本地自定义主题 ts glob
└── src/
    ├── sitemap.xml                     # 可选，由 SitemapPlugin 生成
    ├── app/content/                    # 编译期 TypeScript 代码产物
    │   ├── config.ts                   # DocgeniSiteConfig 常量
    │   ├── theme.ts                    # 主题链与 DOCGENI_THEME / THEME_OUTLETS providers
    │   ├── index.ts                    # 聚合导出
    │   ├── navigations.json            # 导航结构（供 SSG 路由发现等使用）
    │   ├── component-examples.ts       # 组件示例元信息映射
    │   ├── example-modules.ts          # 示例懒加载模块表
    │   ├── example-loader.ts           # ExampleLoader 实现
    │   └── components/<lib>/<comp>/    # 仅生成 index.ts / module.ts，示例源码从仓库原位置相对引用
    └── assets/content/                 # 运行期按需加载的静态 JSON / HTML 产物
        ├── navigations-<locale>.json   # 按语言的导航树、docs 列表、homeMeta、contentsPath
        ├── search-index-<locale>.json  # 本地全文搜索索引
        ├── openapi-contents-<locale>.json # SSG 模式下的 OpenAPI 内联内容包
        ├── docs/**/*.html              # 编译后的 Markdown 文档 HTML
        ├── openapi/<locale>/**/*.html  # OpenAPI 渲染 HTML
        ├── overviews/<lib>/<comp>/*.html
        ├── api-docs/<lib>/<comp>/*.{json,html}
        ├── examples-highlighted/<lib>/<comp>/**/*.html
        └── examples-source-bundle/<lib>/<comp>/bundle.json
```

---

## 7. 渲染模式与站点构建配置

- **渲染模式（`renderMode`）**：
  - `csr`（默认）：纯客户端渲染。
  - `ssg`：基于 `@angular/ssr` 与 `app.routes.server.ts` 对文档、OpenAPI 页面及实际存在的组件子路由（`''` / `overview` / `examples` / `api`，无内容时回退 `empty`）执行构建期静态预渲染；默认语言只注册无前缀路由，不再生成重复的默认语言前缀路由；`/404/index.html` 复制为产物根目录 `404.html`，最终路由清单写入 `prerendered-routes.json`。
  - `ssr`：生成 Express 服务端入口 `server.ts`，支持服务端动态渲染。
  - `serverRoutes`：`ssg` 与 `ssr` 共用生成的 `app.routes.server.ts`。默认 `~examples/:name` 为客户端渲染，其余路由按渲染模式预渲染或服务端渲染；用户自定义路由写在内置路由之前，同 path 可覆盖默认行为。
- **样式与预处理器（`build`）**：
  - 支持通过 `build.styles` 注入相对路径或 `node_modules` 样式，通过 `build.inlineStyleLanguage` 指定组件内联样式语言（`css` / `scss` / `sass` / `less`）。
  - 使用 `.less` 样式或 `inlineStyleLanguage: 'less'` 时依赖可选 peerDependency `less`（未安装时给出明确错误提示）。
