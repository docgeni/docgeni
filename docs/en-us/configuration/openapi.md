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
        layout: 'default',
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

## layout

- Type: `'default' | 'left-right'`
- Default: `default`

Layout of operation pages:

- `default`: single column shown from top to bottom
- `left-right`: two columns; the left column shows description, parameters and responses, and the right column shows the API URL and examples
