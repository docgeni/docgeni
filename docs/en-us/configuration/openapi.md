---
title: OpenAPI Configuration
path: 'openapi'
order: 30
toc: menu
---

The `openapi` option configures API documentation generated from an OpenAPI 3.x spec.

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

- Type: `string`
- Default: `null`

Path to the OpenAPI 3.x spec file (YAML or JSON), relative to the project root.

## path

- Type: `string`
- Default: `openapi`

Route prefix for generated pages. When a channel with `openapi: true` is configured in [navs](/en-us/configuration/global#navs), the channel's `path` takes precedence.

## title

- Type: `string`
- Default: `info.title` from the spec

Title of the generated channel. When a channel with `openapi: true` is configured in [navs](/en-us/configuration/global#navs), the channel's `title` takes precedence.

## groupBy

- Type: `'tag' | 'path'`
- Default: `tag`

How operations are grouped in the left menu:

- `tag`: group by operation `tags`; untagged operations are placed under "其他"
- `path`: group by the first segment of the operation `path`

Each group lists operation summaries directly. Group overview pages are not generated.

## toc

- Type: `boolean`
- Default: `false`

Whether operation pages show the table of contents.

- `false`: hide the table of contents and use a left-right layout. The left column shows the description, parameters and responses, and the right column shows the API path and examples
- `true`: show the table of contents and use the single-column layout

## servers

- Type: `boolean`
- Default: `true`

Whether overview and operation pages show the server list. Set to `false` to hide servers.
