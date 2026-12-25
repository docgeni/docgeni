---
title: OpenAPI
order: 30
---

Docgeni 可以读取 OpenAPI 3.x 规范（YAML 或 JSON），在文档站中生成接口文档，并与指南、组件文档共用现有的顶部导航、左侧菜单、主题、搜索、sitemap 和静态发布。本仓库的 `docs/openapi.yaml` 与 `.docgenirc.ts` 就是一个可直接运行的示例。

## 快速开始

1. 在仓库中新增 OpenAPI 3.x 规范文件，例如 `docs/openapi.yaml`：

   ```yaml
   openapi: 3.0.3
   info:
     title: 示例 API
     version: 1.0.0
   paths:
     /users:
       get:
         operationId: listUsers
         tags: [用户管理]
         summary: 查询用户列表
         responses:
           '200':
             description: 用户列表
   ```

2. 在 `.docgenirc.ts` 中配置 `openapi`：

   ```ts
   import type { DocgeniConfig } from '@docgeni/core';

   export default {
       openapi: {
           spec: './docs/openapi.yaml',
           path: 'api',
           title: 'REST API',
           groupBy: 'tag',
       },
   } satisfies DocgeniConfig;
   ```

   本仓库在 `docs/openapi.yaml` 中提供了一个完整示例：按 `tags` 将接口分为「用户管理」「订单管理」「商品管理」，并为每个模块提供列表、详情、创建、更新和删除接口。

3. 执行 `docgeni serve` 或 `docgeni build`。顶部导航会生成 `REST API` 入口，点击后左侧展示分组与接口 summary，右侧展示规范概览、接口页和模型页。

## 规范与菜单

- 支持 OpenAPI 3.x 的 YAML 或 JSON 规范，支持本地 `#/...` 引用和相对路径的外部文件引用。
- 默认按接口的 `tags` 分组；没有 `tag` 的接口归入「其他」。
- 配置 `groupBy: 'path'` 时，按接口 path 的首个路径段分组。
- 规范包含 `x-tagGroups` 时会生成两级分组菜单；`components.schemas` 中的模型统一收纳在「模型」分组下。
- 左侧菜单的分组、接口与模型均可直接点击查看对应页面。

## 生成的页面

- 规范概览：`/<path>`，展示标题、版本、描述、服务、认证方式、分组与模型入口
- 接口页：`/<path>/operations/<operationId>`，优先使用 `operationId`，缺少时回退为 `方法-path`
- 模型页：`/<path>/models/<模型名>`，展示 `components.schemas` 中的可复用模型

接口页会展示描述、请求方法与 path、服务、请求参数、Request Body、Responses、示例，以及构建期生成的 cURL 和 JavaScript 代码示例。Path 与 Query 参数合并展示在请求参数下，并在参数行右侧标明 Query 或 Path；Header 与 Cookie 参数仍单独分组。没有请求参数、请求体或响应内容时，对应区块不会展示。请求体和响应体可用 Schema、Example、JSON、Type 切换：Example 展示实际示例数据，JSON 按 Schema 展示字段类型。嵌套模型可以展开查看，循环引用会渲染为指向模型页的链接。

## 搜索与静态发布

- 搜索索引收录 `operationId`、接口路径、摘要、参数名与 `tag`。配置了多份规范时，每一份规范的页面都会进入搜索索引。
- sitemap 会收录每一份规范的概览、接口和模型页面。
- 接口页正文在构建期按页生成独立 HTML 文件：默认（CSR）按需加载当前页正文，使用 `renderMode: 'ssg'` 时通过独立内容映射在预渲染阶段内联，页面 HTML 中包含完整接口正文。多份规范的页面都会预渲染。
- `docgeni serve` 会监听每一份规范及外部 `$ref` 文件的变化并自动重新生成页面、菜单、搜索索引与 sitemap。

## 校验与失败

以下情况会导致构建失败并输出明确的错误信息：

- 规范文件无法读取，或 YAML / JSON 解析失败
- `openapi` 版本缺失或不是 3.x
- 存在重复的 `operationId`
- 存在无法解析的 `$ref`（包括外部文件引用）
- 多份规范使用了重复的 `path`，或导航里的 `openapi` 没有对应到任何规范

## 当前范围

`openapi` 可以是一份规范，也可以是规范数组。每份规范生成独立的导航频道和页面。在线调试、Markdown 嵌入以及规范描述的多语言暂不包含在内；组件的 TypeScript API 页面保持不变。

完整配置字段与默认值见 [OpenAPI 配置](/configuration/openapi)。
