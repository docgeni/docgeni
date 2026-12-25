---
title: OpenAPI 配置
path: 'openapi'
order: 30
toc: menu
---

Docgeni 可以读取 OpenAPI 3.x 规范（YAML 或 JSON），在文档站中生成接口文档，并与指南、组件文档共用导航、主题、搜索、sitemap 和静态发布。

## 配置

在 `.docgenirc.ts` 中添加 `openapi`：

```ts
import type { DocgeniConfig } from '@docgeni/core';

export default {
    openapi: {
        spec: './openapi.yaml',
        path: 'api',
        groupBy: 'tag',
    },
} satisfies DocgeniConfig;
```

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `spec` | `string` | 必填 | OpenAPI 3.x 规范文件路径（YAML 或 JSON），相对于项目根目录 |
| `path` | `string` | `openapi` | 生成页面的路由前缀 |
| `groupBy` | `'tag' \| 'path'` | `tag` | 左侧菜单分组方式：按 tag 分组，或按 path 的首段前缀分组 |
| `title` | `string` | 规范的 `info.title` | 导航频道标题 |

## 生成的内容

配置后会生成四类页面，并加入左侧菜单、搜索索引与 sitemap：

- 规范概览：`/<path>`，展示标题、版本、描述、服务器、认证方式、分组与数据模型入口
- 分组页：`/<path>/groups/<分组>`，展示该分组下的接口列表
- 接口页：`/<path>/operations/<operationId>`，优先使用 `operationId`，缺少时回退为 `方法-path`
- 模型页：`/<path>/models/<模型名>`，展示 `components.schemas` 中可复用的模型

接口页展示请求方法、完整地址、servers、认证、按 `path` / `query` / `header` / `cookie` 分类的参数、Request Body、Responses、示例，以及构建期生成的 cURL 与 JavaScript 代码示例。嵌套模型可以展开查看，循环引用会渲染为指向模型页的链接。

### 菜单分组

- 默认按接口的 `tags` 分组；没有 `tag` 的接口归入「其他」
- `groupBy: 'path'` 时按接口 path 的首个路径段分组
- 规范包含 `x-tagGroups` 时，会生成两级分组菜单
- `components.schemas` 中的模型统一收纳在「模型」分组下

### 校验与失败

以下情况会导致构建失败，并输出对应的错误信息：

- 规范文件无法读取，或 YAML/JSON 解析失败
- `openapi` 版本缺失或不是 3.x
- 存在重复的 `operationId`
- 存在无法解析的 `$ref`（包括外部文件引用）

支持 `#/...` 本地引用和相对路径的外部文件引用。

## 搜索与 SSG

- 搜索索引收录 `operationId`、接口路径、摘要、参数名与 `tag`
- sitemap 收录概览、分组、接口和模型页面
- 接口页正文在构建期按页生成独立 HTML 文件：默认（CSR）在访问页面时按需加载当前页正文，导航数据只保留元数据；使用 `renderMode: 'ssg'` 时会生成独立的 `openapi-contents-<locale>.json` 内容映射，在预渲染时内联正文，使页面 HTML 包含完整接口正文，同时避免导航 JSON 重复序列化正文

## 开发监听

`docgeni serve` 会监听规范文件及通过 `$ref` 引入的外部文件变化，修改后自动重新生成页面、菜单、搜索索引与 sitemap。

## 本期范围

第一期仅支持单份规范。在线调试、Markdown 嵌入、多份规范以及规范描述的多语言暂不在本期范围内；组件的 TypeScript API 页保持不变。
