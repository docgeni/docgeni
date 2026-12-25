---
title: OpenAPI
order: 40
---

Docgeni can read an OpenAPI 3.x spec (YAML or JSON) and generate API documentation that shares the site's top navigation, left menu, theme, search, sitemap and static publishing with guides and component docs. This repository's `docs/openapi.yaml` and `.docgenirc.ts` form a runnable example.

## Quick Start

1. Add an OpenAPI 3.x spec file to the repository, for example `docs/openapi.yaml`:

   ```yaml
   openapi: 3.0.3
   info:
     title: Example API
     version: 1.0.0
   paths:
     /users:
       get:
         operationId: listUsers
         tags: [Users]
         summary: List users
         responses:
           '200':
             description: User list
   ```

2. Add `openapi` to `.docgenirc.ts`:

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

   The example spec at `docs/openapi.yaml` uses `x-tagGroups` to group "用户管理", "订单管理" and "商品管理" under "业务模块" and "基础数据", with list, detail, create, update and delete operations for each module.

3. Run `docgeni serve` or `docgeni build`. A `REST API` top navigation entry is generated; clicking it shows the grouped navigation and API pages on the left, with the spec overview, group, operation and model pages on the right.

## Spec and Menu

- Supports OpenAPI 3.x specs in YAML or JSON, with local `#/...` references and relative external file references.
- Operations are grouped by `tags` by default; operations without a tag go under "其他".
- Set `groupBy: 'path'` to group operations by the first path segment.
- `x-tagGroups` in the spec generates a two-level menu; reusable schemas in `components.schemas` are listed under the "模型" group.
- Groups, operations and models in the left menu are all clickable.

## Generated Pages

- Overview: `/<path>`, showing title, version, description, servers, authentication, groups and model links
- Group page: `/<path>/groups/<group>`, listing the operations in that group
- Operation page: `/<path>/operations/<operationId>`, preferring `operationId` and falling back to `method-path`
- Model page: `/<path>/models/<model>`, documenting reusable schemas from `components.schemas`

Operation pages show the HTTP method, full URL, servers, authentication, parameters grouped by `path` / `query` / `header` / `cookie`, request body, responses, examples, and build-time generated cURL and JavaScript code samples. Nested models can be expanded, and circular references render as links to model pages.

## Search and Static Publishing

- The search index includes `operationId`, operation paths, summaries, parameter names and `tag`.
- The sitemap includes overview, group, operation and model pages.
- Operation page content is generated as separate HTML files at build time: CSR loads only the current page on demand, and with `renderMode: 'ssg'` a separate content map is inlined during prerendering so the rendered HTML contains the full operation page body.
- `docgeni serve` watches the spec and external `$ref` files and regenerates pages, menus, the search index and the sitemap automatically.

## Validation Failures

The build fails with a clear error when:

- The spec file cannot be read, or YAML / JSON parsing fails
- The `openapi` version is missing or is not 3.x
- Duplicate `operationId` values exist
- Any `$ref` cannot be resolved (including external file references)

## Current Scope

Phase 1 supports a single spec. Online try-it, Markdown embedding, multiple specs and localized spec descriptions are not included; component TypeScript API pages are unchanged.

See [OpenAPI Configuration](/en-us/configuration/openapi) for all configuration fields and defaults.
