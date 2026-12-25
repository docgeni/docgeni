---
title: OpenAPI Configuration
path: 'openapi'
order: 30
toc: menu
---

Docgeni can read an OpenAPI 3.x spec (YAML or JSON), generate API documentation pages, and share the site navigation, theme, search, sitemap and static publishing with guides and component docs.

## Configuration

Add `openapi` to `.docgenirc.ts`:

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

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `spec` | `string` | required | Path to the OpenAPI 3.x spec file (YAML or JSON), relative to the project root |
| `path` | `string` | `openapi` | Route prefix for generated pages |
| `groupBy` | `'tag' \| 'path'` | `tag` | Menu grouping: by operation tag, or by the first path segment |
| `title` | `string` | spec `info.title` | Navigation channel title |

## Generated Pages

Four page types are generated and included in the left menu, search index and sitemap:

- Overview: `/<path>`, with title, version, description, servers, authentication, groups and models
- Group page: `/<path>/groups/<group>`, listing operations in the group
- Operation page: `/<path>/operations/<operationId>`, preferring `operationId` and falling back to `method-path`
- Model page: `/<path>/models/<model>`, for reusable schemas in `components.schemas`

Operation pages render the HTTP method, full URL, servers, authentication, parameters grouped by `path` / `query` / `header` / `cookie`, request body, responses, examples, and build-time generated cURL and JavaScript code samples. Nested models can be expanded, and circular references are rendered as links to model pages.

### Menu Grouping

- Operations are grouped by `tags` by default; untagged operations are placed under "其他"
- `groupBy: 'path'` groups operations by the first path segment
- `x-tagGroups` in the spec produces a two-level menu
- Schemas in `components.schemas` are listed under the "模型" group

### Validation Failures

The build fails with a readable error when:

- The spec file cannot be read, or YAML/JSON parsing fails
- `openapi` is missing or is not a 3.x version
- Duplicate `operationId` values exist
- Any `$ref` cannot be resolved (including external file references)

Both local `#/...` references and relative external file references are supported.

## Search and SSG

- The search index includes `operationId`, operation paths, summaries, parameter names and `tag`
- The sitemap includes overview, group, operation and model pages
- Operation page HTML is generated as separate files at build time: CSR loads only the current page on demand and navigation data keeps metadata only; with `renderMode: 'ssg'`, a separate `openapi-contents-<locale>.json` map is generated and inlined during prerendering so the rendered HTML contains the full operation page body without duplicating content in navigation JSON

## Development Watch

`docgeni serve` watches the spec file and external files referenced through `$ref`, then regenerates pages, menus, the search index and the sitemap when they change.

## Scope

Phase 1 supports a single spec. Online try-it, Markdown embedding, multiple specs and localized spec descriptions are out of scope for this phase. Component TypeScript API pages are unchanged.
