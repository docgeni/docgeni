# 仓储结构与类库依赖关系

本文档梳理 Docgeni Monorepo 的工作区布局、各个子包的模块职责、内部与外部依赖关系，以及本地开发与发布构建流水线。

---

## 1. Monorepo 工作区配置

仓储使用 **pnpm Workspaces + Angular CLI Workspace** 混合管理：

1. **`pnpm-workspace.yaml`**（管理 6 个对外发布的包）：
   - `packages/toolkit`（`@docgeni/toolkit`）
   - `packages/ngdoc`（`@docgeni/ngdoc`）
   - `packages/core`（`@docgeni/core`）
   - `packages/cli`（`@docgeni/cli`）
   - `packages/template`（`@docgeni/template`）
   - `packages/create-docgeni`（`create-docgeni`）
2. **`angular.json`**（管理 2 个 Angular 库工程）：
   - `template`（`packages/template`）：使用 `@angular/build:ng-packagr` 构建，使用 `@angular/build:unit-test`（`vitest` + `v8` 覆盖率）执行单元测试。
   - `a-lib`（`packages/a-lib` → `@docgeni/alib`）：内置示例组件库，用于官方文档站组件演示与集成测试，不对外发布。
3. **`tsconfig.json` paths 映射**（开发期与测试期直接指向源码）：
   - `@docgeni/template` → `./packages/template/src/public-api.ts`
   - `@docgeni/toolkit` → `./packages/toolkit/src/index.ts`
   - `@docgeni/core` → `./packages/core/src/index.ts`
   - `@docgeni/alib` → `./packages/a-lib/public-api.ts`

---

## 2. 内部包依赖拓扑与构建顺序

### 2.1 依赖关系图

```text
                    ┌──────────────────┐
                    │  create-docgeni  │  (脚手架 bin)
                    └────────┬─────────┘
                             │ workspace:*
                             ▼
                    ┌──────────────────┐
                    │   @docgeni/cli   │  (CLI & ng-add Schematic)
                    └──┬─────┬──────┬──┘
           workspace:* │     │      │ workspace:*
       ┌───────────────┘     │      └────────────────────┐
       ▼                     │ workspace:*               ▼
┌──────────────┐             │                 ┌───────────────────┐
│@docgeni/core │             │                 │ @docgeni/template │
└──┬────────┬──┘             │                 │  (Angular 运行期)  │
   │        │ workspace:*    │                 └───────────────────┘
   │        ▼                │                           ▲
   │ ┌──────────────┐        │                  接口同步  │ (scripts/sync-interfaces.ts)
   │ │@docgeni/ngdoc│        │                  运行期消费│ (.docgeni/site)
   │ └──────┬───────┘        │                           │
   │        │ workspace:*    │                           │
   ▼        ▼                ▼                           │
┌────────────────────────────────┐          ┌────────────┴────────────┐
│        @docgeni/toolkit        │          │  生成的 .docgeni/site    │
└────────────────────────────────┘          └─────────────────────────┘
```

### 2.2 严格构建依赖顺序

完整构建命令 `pnpm run build` 按以下依赖拓扑顺序执行：

```text
1. build:toolkit   (packages/toolkit → packages/toolkit/lib)
2. build:ngdoc     (packages/ngdoc   → packages/ngdoc/lib)
3. build:core      (packages/core    → packages/core/lib + 复制 templates/site-template/*.json)
   └─ 以上三步合称为 pnpm run build:deps
4. build:cli       (packages/cli     → packages/cli/lib + 复制 schematics 模板与 schema)
5. build:template  (ng build template → dist/template + 复制 *.scss + sass 编译 styles/index.css)
6. build:dist      (scripts/build-dist.ts → 组装最终可发布的 dist/{toolkit,ngdoc,core,cli,template})
```

---

## 3. 各子包详细拆解

### 3.1 `@docgeni/toolkit`（`packages/toolkit`）
- **定位**：底层无业务逻辑的 Node 工具库，所有 Node 侧包共享。
- **内部依赖**：无。
- **核心模块**：
  - `filesystem.ts` & `fs/`：基于 `@angular-devkit/core` `virtualFs` 封装的 `DocgeniFsHost`、`DocgeniNodeJsAsyncHost`、`DocgeniScopedHost` 与基于 `chokidar` 的 `FsWatcher`（支持文件/目录聚合监听）。
  - `template.ts`：基于 `handlebars` 的模板编译与渲染器。
  - `git.ts`：通过 Git 命令提取文档的 `lastUpdatedTime` 与 `contributors`。
  - `strings.ts`、`path.ts`、`utils.ts`：命名转换（`paramCase` / `snakeCase` / `titleCase` / `headerCase` / 单复数）、路径规范化、Glob 匹配（`minimatch`）与数组/排序工具。
  - `print.ts`、`colors.ts`、`spinner.ts`、`debug.ts`、`timestamp.ts`、`shell.ts`：终端输出与交互辅助。
  - `testing/`：供其他包单测使用的内存虚拟文件系统 `createTestDocgeniFsHost`。
- **主要外部依赖**：`@angular-devkit/core`、`chokidar`、`fs-extra`、`handlebars`、`glob`、`minimatch`、`front-matter`、`lodash`、`tapable`、`ora`、`chalk`、`shelljs`。

### 3.2 `@docgeni/ngdoc`（`packages/ngdoc`）
- **定位**：Angular TypeScript AST 解析器，从组件库源码中提取公共 API 文档模型。
- **内部依赖**：`@docgeni/toolkit`。
- **核心模块**：
  - `ng-parser.ts` & `ng-parser-host.ts`：封装 `ts-morph` Project 与监听缓存，支持解析 `@Component`、`@Directive`、`@Pipe`、`@Injectable`（Service）、`interface` 与 `class`。
  - `ng-source-file.ts`：分析 Angular 源文件导出的组件、NgModule、默认导出与 import 结构（也供示例模块生成使用）。
  - `parser/`：支持继承链（`heritageClauses`）递归展开、方法重载、信号/装饰器输入输出、JSDoc 标签（`@publicApi` / `@default` 等）解析。
- **主要外部依赖**：`ts-morph`、`typescript`、`@angular-devkit/core`。

### 3.3 `@docgeni/core`（`packages/core`）
- **定位**：Docgeni 核心引擎，负责配置规范化/校验、主题解析、编译调度、文档/组件/OpenAPI 构建与 Angular 站点工程生成。
- **内部依赖**：`@docgeni/toolkit`、`@docgeni/ngdoc`。
- **可选 Peer 依赖**：`less`（仅在使用 Less 样式时需要）。
- **核心模块**：
  - 主控与配置：`docgeni.ts`、`compilation.ts`、`defaults.ts`、`docgeni-paths.ts`、`theme-config.ts`、`theme-resolver.ts`、`interfaces/`。
  - 构建器：`builders/`（`docs-builder`、`libraries-builder`、`library-builder`、`library-component`、`examples-module`、`navs/`、`links/`、`search-index-builder`）。
  - Markdown 引擎：`markdown/`（`marked` 定制渲染器、`tabs`、`code-group`、`embed`、标题锚点生成与代码高亮）。
  - OpenAPI 引擎：`openapi/`（YAML/JSON 解析、`$ref` 解析、模型构建、HTML 渲染、多规范与多语言监听）。
  - Angular 站点与源码操作：`angular/`（`site-plugin`、`site-builder`、`site-build-config`、`architect`）、`site-template/`、`ast-utils.ts`、`ng-source-updater.ts`。
  - 插件：`plugins/`（`config`、`markdown`、`sitemap`、`built-in-component`）。
- **主要外部依赖**：`@angular-devkit/core`、`@angular-devkit/schematics`、`@angular/build`、`@schematics/angular`、`marked`、`prismjs`、`yaml`、`tapable`、`ts-morph`、`rxjs`、`semver`、`cosmiconfig`、`chokidar`、`handlebars`。

### 3.4 `@docgeni/cli`（`packages/cli`）
- **定位**：用户侧 CLI 二进制入口（`docgeni`）与 Angular CLI `ng add @docgeni/cli` Schematic。
- **内部依赖**：`@docgeni/core`、`@docgeni/template`、`@docgeni/toolkit`。
- **核心模块**：
  - `bin/docgeni` → `src/index.ts`：命令行入口。
  - `src/build.ts` & `src/serve.ts`：加载配置、透传 `ng-build-options.json` / `ng-serve-options.json` 参数并启动 `Docgeni`。
  - `src/init.ts` & `src/schematics/ng-add/`：交互式选择文档目录、`theme`、`layout` 并生成 `.docgenirc.js`、`docs/`、更新 `package.json` 与 `.gitignore`。
  - `cli.schema.json`：`.docgenirc` JSON Schema 定义。
- **主要外部依赖**：`yargs`、`cosmiconfig`、`@angular-devkit/schematics`、`@angular-devkit/schematics-cli`、`@schematics/angular`、`stringify-object`。

### 3.5 `@docgeni/template`（`packages/template`）
- **定位**：运行期 Angular 站点框架，提供根布局、主题系统、导航、侧栏、文档查看器、组件查看器、示例渲染、本地与 Algolia 搜索、多语言与暗黑模式。
- **内部依赖**：无（避免打包任何 Node 依赖到浏览器端）。
- **外部依赖**：`@docsearch/css`、`@docsearch/js`、`@fontsource/dm-mono`；宿主 Angular 依赖由生成的站点提供（Angular 22）。
- **导出方式**（`package.json` `exports`）：
  - JS/TS 公共 API：`packages/template/src/public-api.ts`（经 `ng-packagr` 编译为 FESM2022 + `.d.ts`）。
  - 样式导出：`@docgeni/template`（Sass 入口 `./styles/index.scss`）、`./styles/index.css`、`./styles/variables`、`./styles/*`。

### 3.6 `create-docgeni`（`packages/create-docgeni`）
- **定位**：`npm create docgeni` / `pnpm create docgeni` 脚手架入口，内部直接依赖并调用 `@docgeni/cli`。
- **内部依赖**：`@docgeni/cli`。

### 3.7 `@docgeni/alib`（`packages/a-lib`）
- **定位**：仓库自带的示例组件库（包含 `button`、`dialog`、`foo`、`layout`、`zoo` 等示例组件），用于 `.docgenirc.ts` 官方文档站与测试场景，不发布到 npm。

---

## 4. 接口共享与发布构建脚本（`scripts/`）

| 脚本 | 命令 | 作用 |
| --- | --- | --- |
| `scripts/sync-interfaces.ts` | `pnpm run sync-interfaces` | 将 `packages/core/src/interfaces` 复制同步到 `packages/template/src/interfaces` |
| `scripts/build-dist.ts` | `pnpm run build:dist` | 将 `cli`、`core`、`ngdoc`、`toolkit` 的 `lib/` 及元文件复制到 `dist/<pkg>`，补齐 `exports` 与 `types`，将 `workspace:*` 替换为实际版本号，并将 `dist/template/package.json` 的 `private` 设为 `false` |
| `scripts/pub-lib.ts` | `pnpm run pub-only` / `pub-next-only` | 发布 `dist/` 下各包到 npm |
| `scripts/transform-angular-builder-schema.ts` | `pnpm run sync-ng-cli-schema` | 同步 Angular CLI `build`/`serve` schema 选项 |
| `scripts/sync-template-version.ts` | `pnpm run sync-template-version` | 同步 `@docgeni/template` 版本号 |

---

## 5. 测试与 CI 体系

- **Node 侧测试（`pnpm test`）**：通过 `test/bootstrap.ts` 启动 Jasmine，运行 `toolkit`、`ngdoc`、`core`、`cli` 下的全部 `*.spec.ts`；覆盖率通过 `pnpm test-coverage`（`nyc`）统计。
- **Angular 模板测试（`pnpm test-template --no-watch --no-progress`）**：通过 `@angular/build:unit-test`（Vitest + jsdom + `@ngneat/spectator` + `v8` 覆盖率）运行 `packages/template` 全部组件与服务单测。
- **CI（`.circleci/config.yml`）**：在 `cimg/node:24.19.0-browsers` 镜像中依次执行 `pnpm install --frozen-lockfile` → `pnpm lint` → `pnpm test-coverage` → `pnpm test-template --no-watch --no-progress` → `pnpm report-coverage`。
