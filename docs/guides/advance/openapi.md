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

   本仓库在 `docs/openapi.yaml` 中提供了一个完整示例：按 `tags` 将接口分为「用户管理」「订单管理」「商品管理」，并为每个模块提供列表、详情、创建、更新和删除接口。示例还包含 `webhooks` 和接口上的 `callbacks`。英文描述放在 `docs/openapi.en-us.yaml`。

3. 执行 `docgeni serve` 或 `docgeni build`。顶部导航会生成 `REST API` 入口，点击后左侧展示分组与接口 summary，右侧展示规范概览、接口页和模型页。

## 规范与菜单

- 支持 OpenAPI 3.x 的 YAML 或 JSON 规范，支持本地 `#/...` 引用和相对路径的外部文件引用。
- 默认按接口的 `tags` 分组；没有 `tag` 的接口归入「其他」。
- 配置 `groupBy: 'path'` 时，按接口 path 的首个路径段分组。
- 规范包含 `x-tagGroups` 时会生成两级分组菜单；`components.schemas` 中的模型统一收纳在「模型」分组下。
- 左侧菜单的分组、接口与模型均可直接点击查看对应页面。
- 规范中的 `webhooks` 和接口 `callbacks` 会分别收纳在「Webhook」和「Callback」分组下。

## 生成的页面

- 规范概览：`/<path>`，展示标题、版本、描述、服务、认证方式、分组、Webhook、Callback 与模型入口
- 接口页：`/<path>/operations/<operationId>`，优先使用 `operationId`，缺少时回退为 `方法-path`
- Webhook 页：`/<path>/webhooks/<operationId>`，展示规范 `webhooks` 中的通知
- Callback 页：`/<path>/callbacks/<operationId>`，展示接口 `callbacks` 中的回调，并链接回来源接口
- 模型页：`/<path>/models/<模型名>`，展示 `components.schemas` 中的可复用模型

接口页会展示描述、请求方法与 path、服务、请求参数、Request Body、Responses、示例，以及构建期生成的 cURL 和 JavaScript 代码示例。接口定义了 `callbacks` 时，接口页会列出对应回调。Path 与 Query 参数合并展示在请求参数下，并在参数行右侧标明 Query 或 Path；Header 与 Cookie 参数仍单独分组。没有请求参数、请求体或响应内容时，对应区块不会展示。必填请求体在「请求体」后显示红色 *。请求体和响应体可用 Schema、Example、JSON、Type 切换：Example 展示实际示例数据，JSON 按 Schema 展示字段类型。嵌套模型可以展开查看，循环引用会渲染为指向模型页的链接。

Webhook 和 Callback 的地址由接收方提供，页面展示通知名称或回调表达式、请求与响应，不生成客户端调用示例。

## 规范描述多语言

默认语言读取 `spec` 指向的规范。其他语言读取同一目录下、扩展名前带语言 key 的规范文件，例如默认规范 `docs/openapi.yaml` 对应英文规范 `docs/openapi.en-us.yaml`。某个语言没有对应文件时，回退到默认规范。请求体、示例、来源接口、响应、API 地址、服务等页面文案和「其他」「模型」菜单标题会随站点语言切换。

## 搜索与静态发布

- 搜索索引收录 `operationId`、接口路径、摘要、参数名与 `tag`，Webhook 和 Callback 页面也会进入搜索。配置了多份规范时，每一份规范的页面都会进入搜索索引。
- sitemap 会收录每一份规范的概览、接口、Webhook、Callback 和模型页面。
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

`openapi` 可以是一份规范，也可以是规范数组。每份规范生成独立的导航频道和页面。在线调试和 Markdown 嵌入暂不包含在内；组件的 TypeScript API 页面保持不变。

完整配置字段与默认值见 [OpenAPI 配置](/configuration/openapi)。
