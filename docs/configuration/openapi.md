---
title: OpenAPI 配置
path: 'openapi'
order: 30
toc: menu
---

`openapi` 用于配置由 OpenAPI 3.x 规范生成的接口文档。

```ts
module.exports = {
    openapi: {
        spec: './docs/openapi.yaml',
        path: 'api',
        title: 'REST API',
        groupBy: 'tag',
        toc: false,
        servers: true,
    },
};
```

## spec

- 类型：`string`
- 默认：`null`

OpenAPI 3.x 规范文件路径（YAML 或 JSON），相对于项目根目录。

## path

- 类型：`string`
- 默认：`openapi`

生成页面的路由前缀。若在 [navs](/configuration/global#navs) 中配置了 `openapi: true` 的频道，则以该频道的 `path` 为准。

## title

- 类型：`string`
- 默认：规范中的 `info.title`

生成频道的标题。若在 [navs](/configuration/global#navs) 中配置了 `openapi: true` 的频道，则以该频道的 `title` 为准。

## groupBy

- 类型：`'tag' | 'path'`
- 默认：`tag`

左侧菜单的分组方式：

- `tag`：按接口的 `tags` 分组，没有 `tag` 的接口归入「其他」
- `path`：按接口 `path` 的首个路径段分组

分组下直接展示接口 summary，不再生成分组概览页。

## toc

- 类型：`boolean`
- 默认：`false`

是否展示接口页目录。

- `false`：不展示目录，接口页使用左右布局，左侧展示描述、参数与响应，右侧展示 API 地址与示例
- `true`：展示目录，接口页使用单栏自上而下布局

## servers

- 类型：`boolean`
- 默认：`true`

是否在概览页和接口页展示服务列表。设为 `false` 时隐藏服务。
