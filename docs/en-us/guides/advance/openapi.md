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

   The example spec at `docs/openapi.yaml` groups operations by `tags` into "用户管理", "订单管理" and "商品管理", with list, detail, create, update and delete operations for each module. It also includes `webhooks` and operation `callbacks`. English descriptions live in `docs/openapi.en-us.yaml`.

3. Run `docgeni serve` or `docgeni build`. A `REST API` top navigation entry is generated; clicking it shows grouped operation summaries on the left, with the spec overview, operation and model pages on the right.

## Spec and Menu

- Supports OpenAPI 3.x specs in YAML or JSON, with local `#/...` references and relative external file references.
- Operations are grouped by `tags` by default; operations without a tag go under "Other".
- Set `groupBy: 'path'` to group operations by the first path segment.
- `x-tagGroups` in the spec generates a two-level menu; reusable schemas in `components.schemas` are listed under the "Models" group.
- Groups, operations and models in the left menu are all clickable.
- Spec `webhooks` and operation `callbacks` are listed under the "Webhook" and "Callback" groups.

## Generated Pages

- Overview: `/<path>`, showing title, version, description, servers, authentication, groups, webhooks, callbacks and model links
- Operation page: `/<path>/operations/<operationId>`, preferring `operationId` and falling back to `method-path`
- Webhook page: `/<path>/webhooks/<operationId>`, documenting a notification from the spec `webhooks`
- Callback page: `/<path>/callbacks/<operationId>`, documenting an operation callback and linking back to the source operation
- Model page: `/<path>/models/<model>`, documenting reusable schemas from `components.schemas`

Operation pages show the description, HTTP method and path, servers, request parameters, request body, responses, examples, and build-time generated cURL and JavaScript code samples. When an operation defines `callbacks`, the operation page lists those callbacks. Path and query parameters are listed together under request parameters, with Query or Path marked on the right of each row. Header and cookie parameters stay in their own groups. Sections without data, including request parameters, request body, and response content, are omitted. A required request body shows a red * after the request-body heading. Request and response bodies switch among Schema, Example, JSON, and Type: Example shows the actual example data, and JSON shows field types from the schema. Nested models can be expanded, and circular references render as links to model pages.

Webhook and callback URLs are supplied by the receiver. Those pages show the notification name or callback expression, the request and the responses, and they omit client call samples.

## Localized spec descriptions

The default locale reads the spec named by `spec`. Other locales read a spec in the same directory with the locale key inserted before the extension, so the default `docs/openapi.yaml` pairs with `docs/openapi.en-us.yaml`. When a locale file is missing, the default spec is used. Page labels such as Request body, Examples, Source operation, Responses, API path and Servers, and the Other and Models menu titles, follow the site language.

## Search and Static Publishing

- The search index includes `operationId`, operation paths, summaries, parameter names and `tag`. Webhook and callback pages are indexed as well. When several specs are configured, pages from every spec are indexed.
- The sitemap includes overview, operation, webhook, callback and model pages from every spec.
- Operation page content is generated as separate HTML files at build time: CSR loads only the current page on demand, and with `renderMode: 'ssg'` a separate content map is inlined during prerendering so the rendered HTML contains the full operation page body. Pages from every spec are prerendered.
- `docgeni serve` watches every spec and its external `$ref` files and regenerates pages, menus, the search index and the sitemap automatically.

## Validation Failures

The build fails with a clear error when:

- The spec file cannot be read, or YAML / JSON parsing fails
- The `openapi` version is missing or is not 3.x
- Duplicate `operationId` values exist
- Any `$ref` cannot be resolved (including external file references)
- Two specs use the same `path`, or a nav `openapi` value does not match any spec

## Current Scope

`openapi` accepts one spec or an array of specs, and each spec gets its own navigation channel and pages. Online try-it and Markdown embedding are not included; component TypeScript API pages are unchanged.

See [OpenAPI Configuration](/en-us/configuration/openapi) for all configuration fields and defaults.
