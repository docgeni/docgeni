---
title: OpenAPI 配置
path: 'openapi'
order: 30
toc: menu
---

`openapi` 用于配置由 OpenAPI 3.x 规范生成的接口文档。它可以是一份规范，也可以是多份规范的数组。

```ts
module.exports = {
    openapi: [
        {
            spec: './docs/openapi.yaml',
            path: 'api',
            title: 'REST API',
            groupBy: 'tag',
            toc: false,
            servers: true,
        },
        {
            spec: './docs/partner.yaml',
            path: 'partner',
            title: 'Partner API',
            groupBy: 'path',
        },
    ],
};
```

单份规范可以直接写成对象。数组按书写顺序生成。每份规范的 `path` 必须唯一。

## spec

- 类型：`string`
- 默认：`null`

OpenAPI 3.x 规范文件路径（YAML 或 JSON），相对于项目根目录。

默认语言读取这份规范。其他语言会在同一目录查找同名规范，并在扩展名前插入语言 key，例如 `./docs/openapi.yaml` 的英文规范是 `./docs/openapi.en-us.yaml`。对应语言的规范文件不存在时，回退到默认规范。

## path

- 类型：`string`
- 默认：`openapi`

生成页面的路由前缀。若在 [navs](/configuration/global#navs) 中把频道绑定到这份规范，则以该频道的 `path` 为准。

- `openapi: true` 只在 `openapi` 是单个对象时绑定这份规范
- `openapi: '<path>'` 绑定 `path` 与该值相同的规范

未绑定导航的规范会作为独立频道，插入到 `null` 占位的文档导航之后。

## title

- 类型：`string`
- 默认：规范中的 `info.title`

生成频道的标题。若该规范已绑定导航频道，则以该频道的 `title` 为准。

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
