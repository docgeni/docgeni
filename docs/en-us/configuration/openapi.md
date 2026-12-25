---
title: OpenAPI Configuration
path: 'openapi'
order: 30
toc: menu
---

The `openapi` option configures API documentation generated from an OpenAPI 3.x spec. It accepts one spec object or an array of specs.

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

A single spec can be written as an object. An array is generated in order. Every spec `path` must be unique.

## spec

- Type: `string`
- Default: `null`

Path to the OpenAPI 3.x spec file (YAML or JSON), relative to the project root.

The default locale reads this spec. Other locales look beside it for the same basename with the locale key inserted before the extension, so `./docs/openapi.yaml` uses `./docs/openapi.en-us.yaml` for English. When that locale file is missing, the default spec is used.

## path

- Type: `string`
- Default: `openapi`

Route prefix for generated pages. When a nav channel is bound to this spec in [navs](/en-us/configuration/global#navs), the channel's `path` takes precedence.

- `openapi: true` binds the spec only when `openapi` is a single object
- `openapi: '<path>'` binds the spec whose `path` matches that value

A spec that is not bound to a nav channel is inserted as its own channel after the docs navigation at the `null` placeholder.

## title

- Type: `string`
- Default: `info.title` from the spec

Title of the generated channel. When this spec is bound to a nav channel, the channel's `title` takes precedence.

## groupBy

- Type: `'tag' | 'path'`
- Default: `tag`

How operations are grouped in the left menu:

- `tag`: group by operation `tags`; untagged operations are placed under "Other"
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
