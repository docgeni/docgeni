import { createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH } from '../testing';
import { NavsBuilder } from '../builders/navs/navs-builder';
import { OpenApiBuilder } from './builder';
import SitemapPlugin from '../plugins/sitemap';
import { loadOpenApiDocument } from './model';
import { resolveRefTarget } from './resolver';
import { toolkit, fs } from '@docgeni/toolkit';
import { Subject } from 'rxjs';

const SPEC_PATH = `${DEFAULT_TEST_ROOT_PATH}/openapi.yaml`;

const SAMPLE_SPEC = `openapi: 3.0.3
info:
  title: Pet API
  version: 1.2.0
  description: |
    A sample **Pet** API.
servers:
  - url: https://{env}.example.com/v1
    description: Production
    variables:
      env:
        default: api
  - url: https://staging.example.com/v1
tags:
  - name: pets
    description: Pet operations
  - name: store
    description: Store operations
x-tagGroups:
  - name: 主分组
    tags: [pets]
  - name: 管理
    tags: [store]
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
    apiKeyAuth:
      type: apiKey
      in: header
      name: X-API-Key
  schemas:
    Pet:
      type: object
      description: Pet model
      required: [id, name]
      properties:
        id:
          type: integer
          format: int64
          description: Pet id
        name:
          type: string
          example: doggie
        category:
          $ref: '#/components/schemas/Category'
        parent:
          $ref: '#/components/schemas/Pet'
    Category:
      type: object
      properties:
        id:
          type: integer
        name:
          type: string
    Error:
      type: object
      properties:
        code:
          type: integer
        message:
          type: string
paths:
  /pets:
    get:
      operationId: listPets
      tags: [pets]
      summary: List pets
      description: List all pets in the store.
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
            default: 20
          description: How many items to return
        - name: X-Trace-Id
          in: header
          schema:
            type: string
          example: trace-1
      responses:
        '200':
          description: A list of pets
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Pet'
              example:
                - id: 1
                  name: doggie
        default:
          description: unexpected error
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    post:
      operationId: createPet
      tags: [pets]
      summary: Create a pet
      security:
        - bearerAuth: []
      requestBody:
        required: true
        description: Pet to add
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Pet'
      responses:
        '201':
          description: Created
  /pets/{petId}:
    parameters:
      - name: petId
        in: path
        required: true
        schema:
          type: string
        description: Pet identifier
    get:
      operationId: showPetById
      tags: [pets]
      summary: Info for a specific pet
      parameters:
        - name: verbose
          in: query
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: Expected response
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Pet'
  /store/orders:
    post:
      tags: [store]
      summary: Create order
      requestBody:
        $ref: '#/components/requestBodies/OrderBody'
      responses:
        '200':
          $ref: '#/components/responses/Ok'
  /health:
    get:
      summary: Health check
      responses:
        '200':
          description: ok
components_requestBodies_placeholder: null
`;

// Append reusable requestBodies/responses for the path references above.
const COMPLETE_SPEC = SAMPLE_SPEC.replace('components_requestBodies_placeholder: null', '').replace(
    'components:\n  securitySchemes:',
    `components:
  requestBodies:
    OrderBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Category'
  responses:
    Ok:
      description: ok
      content:
        application/json:
          schema:
            type: object
            properties:
              ok:
                type: boolean
  securitySchemes:`,
);

function extractPlainText(html: string): string {
    return html
        .replace(/<[^>]*>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

describe('#openapi', () => {
    describe('loading and validating specs', () => {
        it('should parse YAML, resolve refs and group operations by tag', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            const model = await loadOpenApiDocument(context.host, SPEC_PATH, 'tag');
            expect(model.info.title).toBe('Pet API');
            expect(model.info.version).toBe('1.2.0');
            expect(model.operations.map((operation) => operation.operationId || operation.key)).toEqual([
                'GET /health',
                'listPets',
                'createPet',
                'showPetById',
                'POST /store/orders',
            ]);
            expect(model.groups.map((group) => group.name)).toEqual(['pets', 'store', '其他']);
            expect(model.models.map((entry) => entry.name)).toEqual(['Category', 'Error', 'Pet']);
            const createPet = model.operations.find((operation) => operation.operationId === 'createPet')!;
            expect(createPet.requestBody?.required).toBe(true);
            expect(createPet.requestBody?.content[0].mediaType).toBe('application/json');
            const order = model.operations.find((operation) => operation.summary === 'Create order')!;
            expect(order.requestBody?.content[0].schema).toEqual({ $ref: '#/components/schemas/Category' });
            expect(order.responses[0].status).toBe('200');
            expect(order.responses[0].description).toBe('ok');
            const showPet = model.operations.find((operation) => operation.operationId === 'showPetById')!;
            expect(showPet.parameters.map((parameter) => `${parameter.in}:${parameter.name}`)).toEqual(['path:petId', 'query:verbose']);
        });

        it('should group operations by first path segment when groupBy is path', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            const model = await loadOpenApiDocument(context.host, SPEC_PATH, 'path');
            expect(model.groups.map((group) => group.name)).toEqual(['health', 'pets', 'store']);
            expect(model.groups.find((group) => group.name === 'pets')!.operations.length).toBe(3);
        });

        it('should support JSON specs', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [`${DEFAULT_TEST_ROOT_PATH}/openapi.json`]: JSON.stringify({
                        openapi: '3.1.0',
                        info: { title: 'JSON API', version: '1.0.0' },
                        paths: {
                            '/ping': {
                                get: {
                                    responses: { '200': { description: 'pong' } },
                                },
                            },
                        },
                    }),
                },
            });
            const model = await loadOpenApiDocument(context.host, `${DEFAULT_TEST_ROOT_PATH}/openapi.json`);
            expect(model.info.title).toBe('JSON API');
            expect(model.operations.length).toBe(1);
            expect(model.operations[0].title).toBe('GET /ping');
        });

        it('should support external file refs', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [`${DEFAULT_TEST_ROOT_PATH}/openapi.yaml`]: `openapi: 3.0.3
info: { title: External API, version: '1.0.0' }
paths:
  /pets:
    get:
      operationId: listPets
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema:
                $ref: './schemas.yaml#/Pet'
`,
                    [`${DEFAULT_TEST_ROOT_PATH}/schemas.yaml`]: `Pet:
  type: object
  properties:
    id:
      type: integer
`,
                },
            });
            const model = await loadOpenApiDocument(context.host, `${DEFAULT_TEST_ROOT_PATH}/openapi.yaml`);
            expect(model.operations[0].responses[0].content[0].schema).toEqual({ $ref: './schemas.yaml#/Pet' });
        });

        it('should normalize Windows-style file paths when resolving external refs', () => {
            const baseFilePath = 'C:\\project\\docs\\openapi.yaml';
            expect(resolveRefTarget('./schemas.yaml#/Pet', baseFilePath)).toEqual({
                filePath: '/C/project/docs/schemas.yaml',
                pointer: '#/Pet',
            });
            expect(resolveRefTarget('..\\shared\\schemas.yaml#/Pet', baseFilePath)).toEqual({
                filePath: '/C/project/shared/schemas.yaml',
                pointer: '#/Pet',
            });
            expect(resolveRefTarget('#/components/schemas/Pet', baseFilePath)).toEqual({
                filePath: '/C/project/docs/openapi.yaml',
                pointer: '#/components/schemas/Pet',
            });
        });

        it('should fail when the spec cannot be parsed', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: 'openapi: 3.0.0\ninfo: [unclosed' },
            });
            await expectAsync(loadOpenApiDocument(context.host, SPEC_PATH)).toBeRejectedWithError(/Failed to parse OpenAPI spec/);
        });

        it('should fail on duplicate operationId', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: `openapi: 3.0.3
info: { title: Dup, version: '1.0.0' }
paths:
  /a:
    get:
      operationId: sameId
      responses: { '200': { description: ok } }
  /b:
    post:
      operationId: sameId
      responses: { '200': { description: ok } }
`,
                },
            });
            await expectAsync(loadOpenApiDocument(context.host, SPEC_PATH)).toBeRejectedWithError(/Duplicate operationId "sameId"/);
        });

        it('should fail on unresolvable references', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: `openapi: 3.0.3
info: { title: Ref, version: '1.0.0' }
paths:
  /a:
    get:
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Missing'
`,
                },
            });
            await expectAsync(loadOpenApiDocument(context.host, SPEC_PATH)).toBeRejectedWithError(
                /Unable to resolve \$ref "#\/components\/schemas\/Missing"/,
            );
        });

        it('should fail on non OpenAPI 3.x documents', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: `swagger: '2.0'
info: { title: Old, version: '1.0.0' }
paths: {}
`,
                },
            });
            await expectAsync(loadOpenApiDocument(context.host, SPEC_PATH)).toBeRejectedWithError(/only OpenAPI 3.x is supported/);
        });
    });

    describe('builder and rendering', () => {
        it('should render overview, operation and model pages with menu, search and SSG content', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.defaultLocale = 'en-us';
            context.config.renderMode = 'ssg';
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs.map((doc) => doc.path)).toEqual([
                'api',
                'api/operations/get-health',
                'api/operations/listPets',
                'api/operations/createPet',
                'api/operations/showPetById',
                'api/operations/post-store-orders',
                'api/models/Category',
                'api/models/Error',
                'api/models/Pet',
            ]);
            const navs = context.openApiBuilder.getNavs('en-us');
            expect(navs.length).toBe(1);
            const channel = navs[0];
            expect(channel.path).toBe('api');
            expect(channel.title).toBe('Pet API');
            expect(channel.items!.map((item) => item.title)).toEqual(['Pet API', '主分组', '管理', 'Other', 'Models']);
            const mainGroup = channel.items![1];
            expect(mainGroup.items!.map((item) => item.title)).toEqual(['pets']);
            expect(mainGroup.items![0].items!.map((item) => item.title)).toEqual(['List pets', 'Create a pet', 'Info for a specific pet']);
            const operationMenuItems = mainGroup.items![0].items!;
            expect(operationMenuItems[0].method).toBe('GET');
            expect(operationMenuItems[1].method).toBe('POST');
            expect(operationMenuItems[0].title).toBe('List pets');
            expect(operationMenuItems[0].subtitle).toBeUndefined();
            expect(operationMenuItems.map((item) => item.title)).not.toContain('概览');
            expect(operationMenuItems.map((item) => item.title)).not.toContain('/pets');

            expect(docs.find((doc) => doc.path === 'api')?.description).toBe('A sample Pet API.');
            const listPets = docs.find((doc) => doc.title === 'List pets')!;
            const contents = context.openApiBuilder.getContents('en-us')!;
            const listPetsHtml = contents[listPets.id];
            expect(listPets.description).toBe('List all pets in the store.');
            expect(docs.find((doc) => doc.path === 'api/models/Pet')?.description).toBe('Pet model');
            expect(listPets.path).toBe('api/operations/listPets');
            expect(listPets.content).toBeUndefined();
            expect(listPets.contentPath).toBe('openapi/en-us/api/operation/listPets.html');
            expect(listPetsHtml).toContain('dg-openapi');
            expect(listPetsHtml).toContain('/pets');
            expect(listPetsHtml).toContain('<span class="dg-openapi-path">/pets</span>');
            expect(listPetsHtml).not.toContain('<code class="dg-openapi-path">');
            expect(listPetsHtml).toContain('<span class="dg-openapi-server-url">https://api.example.com/v1</span>');
            expect(listPetsHtml).not.toContain('<code class="dg-openapi-server-url">');
            expect(listPetsHtml).not.toContain('https://api.example.com/v1/pets</span>');
            expect(listPetsHtml).toContain('https://api.example.com/v1/pets?limit=20');
            expect(listPetsHtml).toContain('dg-openapi-operation-description');
            expect(listPetsHtml).not.toContain('dg-openapi-breadcrumb');
            expect(listPetsHtml).not.toContain('operationId：');
            expect(listPetsHtml).not.toContain('id="authentication"');
            expect(listPetsHtml).not.toContain('id="description"');
            expect(listPetsHtml).toContain('limit');
            expect(listPetsHtml).toContain('How many items to return');
            expect(listPetsHtml).toContain('X-Trace-Id');
            expect(listPetsHtml).toContain('cURL');
            expect(listPetsHtml).toContain('JavaScript');
            expect(listPetsHtml).toContain('fetch');
            expect(listPetsHtml).toContain('application/json');
            expect(listPetsHtml).toContain('dg-openapi-model-link');
            expect(listPetsHtml).toContain('Pet');
            expect(listPetsHtml).toContain('(circular reference)');
            expect(listPetsHtml).toContain('dg-openapi-schema-details');
            expect(listPetsHtml).toContain(
                '<pre class="language-bash"><span class="code-block-actions"><code-copy></code-copy></span><code class="language-bash">',
            );
            expect(listPetsHtml).not.toContain('</span><code-copy></code-copy></div>');
            expect(listPetsHtml).toContain('dg-openapi-layout-left-right');
            expect(listPetsHtml).toContain('dg-openapi-parameter-list');
            expect(listPetsHtml).not.toContain('dg-openapi-parameters');
            expect(listPetsHtml).toContain('dg-openapi-parameter-name');
            expect(listPetsHtml).not.toContain('dg-openapi-field-label">Type</span>');
            expect(listPetsHtml).toContain('dg-openapi-field-label">Default</span>');
            expect(listPetsHtml).toContain('dg-openapi-field-label">Example</span>');
            expect(listPetsHtml).toContain('dg-openapi-value-tag');
            expect(listPetsHtml).toContain('dg-openapi-parameter-location">Query</span>');
            expect(listPetsHtml).not.toContain('Query 参数');
            expect(listPetsHtml).not.toContain('无请求体');
            expect(listPetsHtml).not.toContain('id="request-body"');
            expect(listPetsHtml).toContain('<segment label="Schema">');
            expect(listPetsHtml).toContain('<segment label="Example">');
            expect(listPetsHtml).toContain('<segment label="JSON">');
            expect(listPetsHtml).toContain('<segment label="Type">');
            expect(listPetsHtml).not.toContain('示例（根据 Schema 生成）');
            expect(listPetsHtml).not.toContain('暂无示例');
            expect(listPetsHtml).not.toContain('无内容定义');
            expect(listPetsHtml).not.toContain('无 Schema');
            expect(listPetsHtml).toContain('Content-Type');
            expect(listPetsHtml).not.toContain('<span class="dg-openapi-label">Content-Type</span>');
            expect(listPetsHtml).toContain('dg-openapi-body-groups');
            expect(listPetsHtml).toContain('dg-openapi-schema-property--nested');
            expect(listPetsHtml).toContain('<span class="dg-openapi-required-star" title="Required">*</span>');
            expect(listPetsHtml).not.toContain('dg-openapi-property-required');
            expect(listPetsHtml).toContain('<span class="dg-openapi-property-name">');
            expect(listPetsHtml).not.toContain('<code class="dg-openapi-property-name">');
            expect(listPetsHtml).toContain('dg-openapi-arrow');
            expect(listPetsHtml).toContain('<tab label="cURL">');
            expect(listPetsHtml).toContain('<tab label="JavaScript">');
            expect(listPetsHtml).toContain('<tab label="Python">');
            expect(listPetsHtml).toContain('>Examples</h2>');
            expect(listPetsHtml).not.toContain('代码示例');
            const listPetsText = extractPlainText(listPetsHtml);
            expect(listPetsText).toContain('import requests');
            expect(listPetsText).toContain('type Response200 = Pet[];');
            expect(listPetsText).toContain('interface Pet');
            expect(listPetsText).toContain('id: number;');
            expect(listPets.searchText).toContain('listPets');
            expect(listPets.searchText).toContain('/pets');
            expect(listPets.searchText).toContain('List pets');
            expect(listPets.searchText).toContain('limit');
            expect(listPets.searchText).toContain('pets');
            expect(listPets.toc).toBe(false);
            expect(listPets.headings!.map((heading) => heading.id)).toEqual(['endpoint', 'parameters', 'responses', 'code-samples']);
            const listPetsTextForTypes = extractPlainText(listPetsHtml);
            expect(listPetsTextForTypes).toContain('"name": "string"');
            expect(listPetsTextForTypes).toContain('"id": 1');
            expect(listPetsTextForTypes).toContain('doggie');

            const createPet = docs.find((doc) => doc.title === 'Create a pet')!;
            const createPetHtml = contents[createPet.id];
            expect(createPet.headings!.map((heading) => heading.id)).toEqual(['endpoint', 'request-body', 'responses', 'code-samples']);
            expect(createPetHtml).toContain('Authorization');
            expect(createPetHtml).toContain('Bearer');
            expect(createPetHtml).toContain('curl -X POST');
            expect(createPetHtml).toContain('<span>Request body<span class="dg-openapi-required-star" title="Required">*</span></span>');
            expect(createPetHtml).not.toContain('dg-openapi-required"');
            expect(createPetHtml).not.toContain('>必填</span>');
            expect(createPetHtml).not.toContain('请求参数');
            expect(createPetHtml).not.toContain('无请求参数');
            expect(createPetHtml).not.toContain('无内容定义');
            expect(createPetHtml).toContain('Created');
            expect(createPetHtml).toContain('Pet');
            expect(createPetHtml).toContain('dg-openapi-body-groups');
            expect(createPetHtml).toContain('<segment label="Example">');
            expect(createPetHtml).toContain('<segment label="JSON">');
            expect(createPetHtml).toContain('<segment label="Type">');
            expect(createPetHtml).toContain('dg-openapi-heading-with-meta');
            expect(createPetHtml).toContain('application/json');
            expect(createPetHtml).toContain(
                '<span class="dg-openapi-property-name">name</span><span class="dg-openapi-type">string</span><span class="dg-openapi-required-star" title="Required">*</span>',
            );
            const createPetText = extractPlainText(createPetHtml);
            expect(createPetText).toContain('interface Pet');
            expect(createPetText).toContain('id: number;');
            expect(createPetText).toContain('category?: Category;');
            expect(createPetText).toContain('parent?: Pet;');
            expect(createPetText).toContain('"name": "string"');
            expect(createPetText).toContain('"parent": "Pet"');
            expect(createPetText).toContain('doggie');

            const health = docs.find((doc) => doc.title === 'Health check' || doc.path.endsWith('get-health'))!;
            expect(health.headings!.map((heading) => heading.id)).toEqual(['endpoint', 'responses', 'code-samples']);
            const healthHtml = contents[health.id];
            expect(healthHtml).not.toContain('请求参数');
            expect(healthHtml).not.toContain('无请求参数');
            expect(healthHtml).not.toContain('<segment label="Schema">');
            expect(healthHtml).toContain('ok');

            const showPet = docs.find((doc) => doc.title === 'Info for a specific pet')!;
            const showPetHtml = contents[showPet.id];
            expect(showPetHtml).toContain(
                '<span class="dg-openapi-parameter-name">petId</span><span class="dg-openapi-type">string</span><span class="dg-openapi-required-star" title="Required">*</span>',
            );
            expect(showPetHtml).toContain('dg-openapi-parameter-location">Path</span>');
            expect(showPetHtml).toContain('dg-openapi-parameter-location">Query</span>');
            expect(showPetHtml).not.toContain('Path 参数');
            expect(showPetHtml).not.toContain('Query 参数');
            expect(showPetHtml).toContain('dg-openapi-parameter-name-row');
            expect(showPetHtml).not.toContain('<table class="dg-openapi-table dg-openapi-parameters">');

            const overview = docs[0];
            const overviewHtml = contents[overview.id];
            expect(overview.title).toBe('Pet API');
            expect(overview.version).toBe('v1.2.0');
            expect(overviewHtml).not.toContain('dg-openapi-hero-title');
            expect(overviewHtml).not.toContain('dg-openapi-version');
            expect(overviewHtml).toContain('A sample');
            expect(channel.items![0].title).toBe('Pet API');
            expect(channel.items![0].version).toBe('v1.2.0');
            expect(overviewHtml).not.toContain('License');
            expect(overviewHtml).toContain('https://api.example.com/v1');
            expect(overviewHtml).toContain('Servers');
            expect(overviewHtml).toContain('dg-openapi-server-list');
            expect(overviewHtml).not.toContain('dg-openapi-table dg-openapi-servers');
            expect(overviewHtml).toContain('api/operations/listPets');
            expect(overviewHtml).not.toContain('api/groups/pets');
            expect(overviewHtml).toContain('api/models/Pet');
            expect(overviewHtml).toContain('bearerAuth');

            const modelPage = docs.find((doc) => doc.title === 'Pet')!;
            const modelPageHtml = contents[modelPage.id];
            expect(modelPageHtml).toContain('Pet model');
            expect(modelPageHtml).toContain('(circular reference)');
            expect(modelPageHtml).toContain('Category');

            const htmlRoot = `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api`;
            const html = await context.host.readFile(`${htmlRoot}/operation/listPets.html`);
            expect(html).toBe(listPetsHtml);

            expect((context.openApiBuilder.getModel()!.operations[0].routeSegment || '').length).toBeGreaterThan(0);

            const urls = new SitemapPlugin().generateUrls(context, { 'en-us': docs }).map((url) => url.loc);
            expect(urls).toContain('https://test.org/api');
            expect(urls).not.toContain('https://test.org/api/groups/pets');
            expect(urls).toContain('https://test.org/api/operations/listPets');
            expect(urls).toContain('https://test.org/api/models/Pet');
        });

        it('should reject when the configured spec fails validation', async () => {
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: `openapi: 3.0.3
info: { title: Broken, version: '1.0.0' }
paths:
  /a:
    get:
      operationId: dup
      responses: { '200': { description: ok } }
  /b:
    get:
      operationId: dup
      responses: { '200': { description: ok } }
`,
                },
            });
            context.config.openapi = { spec: 'openapi.yaml' };
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/Duplicate operationId/);
        });

        it('should emit navigation JSON with inline content only once for SSG', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'docs-api' };
            context.config.renderMode = 'ssg';
            await context.openApiBuilder.run();
            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();

            const assetsPath = context.paths.absSiteAssetsContentPath;
            const navJsonString = await context.host.readFile(`${assetsPath}/navigations-en-us.json`);
            const navJson = JSON.parse(navJsonString);
            expect(navJson.contentsPath).toBe('openapi-contents-en-us.json');
            expect(navJson.navs.some((nav: any) => nav.path === 'docs-api')).toBe(true);
            expect(navJson.docs.some((doc: any) => doc.path === 'docs-api/operations/listPets')).toBe(true);
            expect(navJsonString).not.toContain('dg-openapi');
            expect(navJsonString).not.toContain('How many items to return');

            const legacyNavJsonString = await context.host.readFile(`${context.paths.absSiteContentPath}/navigations.json`);
            expect(legacyNavJsonString).not.toContain('dg-openapi');
            expect(legacyNavJsonString).not.toContain('How many items to return');

            const contentsJsonString = await context.host.readFile(`${assetsPath}/openapi-contents-en-us.json`);
            expect(contentsJsonString.split('How many items to return').length - 1).toBe(1);
            const contents = JSON.parse(contentsJsonString);
            const listDoc = navJson.docs.find((doc: any) => doc.path === 'docs-api/operations/listPets');
            expect(contents[listDoc.id]).toContain('dg-openapi');
            expect(contents[listDoc.id]).toContain('How many items to return');

            const searchJson = JSON.parse(await context.host.readFile(`${assetsPath}/search-index-en-us.json`));
            const listEntry = searchJson.entries.find((entry: any) => entry.path === 'docs-api/operations/listPets');
            expect(listEntry).toBeTruthy();
            expect(listEntry.content).toContain('limit');
            expect(listEntry.content).toContain('listPets');
        });

        it('should load page content on demand in CSR builds', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.renderMode = 'csr';
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs.every((doc) => doc.content === undefined)).toBe(true);
            expect(context.openApiBuilder.getContents('en-us')).toBeUndefined();
            const listPets = docs.find((doc) => doc.title === 'List pets')!;
            expect(listPets.contentPath).toBe('openapi/en-us/api/operation/listPets.html');
            const html = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/listPets.html`);
            expect(html).toContain('dg-openapi');
            expect(html).toContain('How many items to return');

            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const navJsonString = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`);
            const navJson = JSON.parse(navJsonString);
            expect(navJson.contentsPath).toBeUndefined();
            expect(navJsonString).not.toContain('dg-openapi');
            await expectAsync(
                context.host.readFile(`${context.paths.absSiteAssetsContentPath}/openapi-contents-en-us.json`),
            ).toBeRejected();
        });

        it('should watch spec and external ref changes and rebuild in watch mode', async () => {
            const specWithExternalRef = `openapi: 3.0.3
info: { title: Watch API, version: '1.0.0' }
paths:
  /pets:
    get:
      operationId: listPets
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema:
                $ref: './schemas/pet.yaml#/Pet'
`;
            const context = createTestDocgeniContext({
                watch: true,
                initialFiles: {
                    [SPEC_PATH]: specWithExternalRef,
                    [`${DEFAULT_TEST_ROOT_PATH}/schemas/pet.yaml`]: `Pet:
  type: object
  properties:
    id:
      type: integer
`,
                },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            const subject = new Subject<fs.HostWatchEvent[]>();
            const watchSpy = spyOn(context.host, 'watchAggregated').and.callFake((paths, options) => {
                expect(paths).toContain(`${DEFAULT_TEST_ROOT_PATH}`);
                expect(paths).toContain(`${DEFAULT_TEST_ROOT_PATH}/schemas`);
                expect(options).toEqual({ ignoreInitial: true });
                return subject.asObservable();
            });
            const compileSpy = spyOn(context, 'compile');
            await context.openApiBuilder!.run();
            expect(watchSpy).toHaveBeenCalled();

            const specEvent = {
                type: fs.HostWatchEventType.Changed,
                path: toolkit.path.normalize(SPEC_PATH),
                time: new Date(),
            };
            const refEvent = {
                type: fs.HostWatchEventType.Changed,
                path: toolkit.path.normalize(`${DEFAULT_TEST_ROOT_PATH}/schemas/pet.yaml`),
                time: new Date(),
            };
            const markdownEvent = {
                type: fs.HostWatchEventType.Changed,
                path: toolkit.path.normalize(`${DEFAULT_TEST_ROOT_PATH}/docs/guide.md`),
                time: new Date(),
            };
            subject.next([markdownEvent]);
            expect(compileSpy).not.toHaveBeenCalled();
            subject.next([specEvent, refEvent]);
            expect(compileSpy).toHaveBeenCalledWith({ openapi: true, changes: [specEvent, refEvent] });
            (context.openApiBuilder as any).watchSubscription?.unsubscribe();
        });

        it('should not create artifacts when openapi config is absent', async () => {
            const context = createTestDocgeniContext({ initialFiles: {} });
            const builder: OpenApiBuilder = context.openApiBuilder!;
            await builder.run();
            expect(builder.getDocs('en-us')).toEqual([]);
            expect(builder.getNavs('en-us')).toEqual([]);
        });

        it('should use path grouping menu when configured', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api', groupBy: 'path' };
            await context.openApiBuilder.run();
            const channel = context.openApiBuilder.getNavs('en-us')[0];
            expect(channel.items!.map((item) => item.title)).toEqual(['Pet API', 'health', 'pets', 'store', 'Models']);
        });

        it('should insert openapi channel after the null docs placeholder by default', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.navs = [
                null,
                { title: '组件', path: 'components', lib: 'alib' },
                { title: 'GitHub', path: 'https://github.com/docgeni/docgeni', isExternal: true },
            ];
            context.config.openapi = { spec: 'openapi.yaml', path: 'api', title: 'Pet API', groupBy: 'tag' };
            await context.openApiBuilder.run();
            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const navJson = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`));
            expect(navJson.navs.map((nav: any) => nav.title)).toEqual(['Pet API', '组件', 'GitHub']);
            expect(navJson.navs[0].path).toBe('api');
            expect(navJson.navs[0].items.map((item: any) => item.title)).toEqual(['Pet API', '主分组', '管理', 'Other', 'Models']);
        });

        it('should use the configured openapi nav channel for path, title and menu position', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.navs = [
                null,
                { title: '组件', path: 'components', lib: 'alib' },
                { title: '内部接口', path: 'rest-api', openapi: true },
                { title: 'GitHub', path: 'https://github.com/docgeni/docgeni', isExternal: true },
            ];
            context.config.openapi = {
                spec: 'openapi.yaml',
                path: 'ignored-path',
                title: 'Ignored Title',
                groupBy: 'tag',
            };
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs[0].path).toBe('rest-api');
            expect(docs.some((doc) => doc.path === 'rest-api/operations/listPets')).toBe(true);
            expect(context.openApiBuilder.getNavs('en-us')[0].path).toBe('rest-api');
            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const navJson = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`));
            expect(navJson.navs.map((nav: any) => nav.title)).toEqual(['组件', '内部接口', 'GitHub']);
            const apiChannel = navJson.navs[1];
            expect(apiChannel.path).toBe('rest-api');
            expect(apiChannel.title).toBe('内部接口');
            expect(apiChannel.items.map((item: any) => item.title)).toEqual(['Pet API', '主分组', '管理', 'Other', 'Models']);

            const generated = await context.host.readFile(
                `${context.paths.absSiteAssetsContentPath}/openapi/en-us/rest-api/operation/listPets.html`,
            );
            expect(generated).toContain('dg-openapi');
        });

        it('should use the left-right layout when toc is hidden and show only the API path', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api', toc: false };
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            const listPets = docs.find((doc) => doc.title === 'List pets')!;
            expect(listPets.toc).toBe(false);
            expect(listPets.headings!.map((heading) => heading.id)).toEqual(['endpoint', 'parameters', 'responses', 'code-samples']);
            const html = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/listPets.html`);
            expect(html).toContain('dg-openapi-layout-left-right');
            expect(html).toContain('dg-openapi-operation-layout');
            const mainIndex = html.indexOf('dg-openapi-operation-main');
            const asideIndex = html.indexOf('dg-openapi-operation-aside');
            expect(mainIndex).toBeGreaterThan(-1);
            expect(asideIndex).toBeGreaterThan(mainIndex);
            const mainHtml = html.slice(mainIndex, asideIndex);
            const asideHtml = html.slice(asideIndex);
            expect(mainHtml).toContain('List all pets in the store.');
            expect(mainHtml).toContain('Parameters');
            expect(mainHtml).not.toContain('Request body');
            expect(mainHtml).toContain('Responses');
            expect(mainHtml).not.toContain('API path');
            expect(mainHtml).not.toContain('说明');
            expect(asideHtml).toContain('API path');
            expect(asideHtml).toContain('class="dg-openapi-path">/pets</span>');
            expect(asideHtml).not.toContain('<code class="dg-openapi-path">');
            expect(asideHtml).not.toContain('https://api.example.com/v1/pets</span>');
            expect(asideHtml).toContain('Examples');
            expect(asideHtml).toContain('<tab label="cURL">');
            expect(asideHtml).toContain('<tab label="Python">');
            expect(asideHtml).not.toContain('请求参数');
        });

        it('should use the default layout and show toc when openapi.toc is true', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api', toc: true };
            context.config.toc = 'content';
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            const listPets = docs.find((doc) => doc.title === 'List pets')!;
            expect(listPets.toc).toBe('content');
            const html = await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/listPets.html`);
            expect(html).toContain('dg-openapi-layout-default');
            expect(html).not.toContain('dg-openapi-operation-layout');
            expect(html).toContain('List all pets in the store.');
            expect(html).toContain('API path');
            expect(html).toContain('Parameters');
        });

        it('should reject unsupported openapi toc and servers values', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', toc: 'yes' as any };
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/Unsupported openapi.toc/);
            context.config.openapi = { spec: 'openapi.yaml', servers: 'no' as any };
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/Unsupported openapi.servers/);
        });

        it('should hide servers when openapi.servers is false', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api', servers: false };
            await context.openApiBuilder.run();
            const overviewHtml = await context.host.readFile(
                `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/overview/overview.html`,
            );
            const listPetsHtml = await context.host.readFile(
                `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/listPets.html`,
            );
            expect(overviewHtml).not.toContain('id="servers"');
            expect(overviewHtml).not.toContain('dg-openapi-server-list');
            expect(listPetsHtml).not.toContain('dg-openapi-server-list');
            expect(listPetsHtml).not.toContain('>Servers</h3>');
        });

        it('should render request body and response body groups with Schema, Example, JSON and Type segments', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            const createPet = docs.find((doc) => doc.title === 'Create a pet')!;
            const html = await context.host.readFile(
                `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/createPet.html`,
            );
            expect(html).toContain('<segment label="Schema">');
            expect(html).toContain('<segment label="Example">');
            expect(html).toContain('<segment label="JSON">');
            expect(html).toContain('<segment label="Type">');
            expect(html).not.toContain('示例（根据 Schema 生成）');
            expect(html).not.toContain('无请求参数');
            expect(html).not.toContain('无内容定义');
            expect(html).toContain('dg-openapi-heading-with-meta');
            expect(html).toContain('application/json');
            expect(html).not.toContain('dg-openapi-content-type');
            expect(html).toContain('dg-openapi-schema-property--nested');
            expect(html).toContain('dg-openapi-property-description');
            expect(html).toContain('dg-openapi-example');
            expect(html).toContain('language-json');
            const text = extractPlainText(html);
            expect(text).toContain('interface Pet');
            expect(text).toContain('category?: Category;');
            expect(text).toContain('parent?: Pet;');
            expect(text).toContain('"id": "integer (int64)"');
            expect(text).toContain('"name": "string"');
            expect(text).toContain('"parent": "Pet"');
            expect(text).toContain('doggie');
            const exampleSegment = html.slice(html.indexOf('<segment label="Example">'), html.indexOf('<segment label="JSON">'));
            const jsonSegment = html.slice(html.indexOf('<segment label="JSON">'), html.indexOf('<segment label="Type">'));
            expect(extractPlainText(exampleSegment)).toContain('doggie');
            expect(extractPlainText(exampleSegment)).toContain('"id": 0');
            expect(extractPlainText(exampleSegment)).not.toContain('"id": "integer (int64)"');
            expect(extractPlainText(jsonSegment)).toContain('"id": "integer (int64)"');
            expect(extractPlainText(jsonSegment)).toContain('"name": "string"');
            expect(extractPlainText(jsonSegment)).not.toContain('doggie');
            const listPetsHtml = await context.host.readFile(
                `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api/operation/listPets.html`,
            );
            expect(listPetsHtml).toContain('dg-openapi-response-description');
            expect(listPetsHtml).toContain('dg-openapi-content-type');
            expect(listPetsHtml).toContain('Content-Type');
            expect(listPetsHtml).toContain('<segment label="Schema">');
            expect(listPetsHtml).toContain('<segment label="JSON">');
            expect(listPetsHtml).not.toContain('示例（根据 Schema 生成）');
        });

        it('should render every configured spec with separate channels, search, sitemap and prerender content', async () => {
            const partnerSpec = `openapi: 3.0.3
info:
  title: Partner API
  version: 2.0.0
paths:
  /partners:
    get:
      operationId: listPets
      summary: List partners
      responses:
        '200':
          description: ok
`;
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: COMPLETE_SPEC,
                    [`${DEFAULT_TEST_ROOT_PATH}/partner.yaml`]: partnerSpec,
                },
            });
            context.config.openapi = [
                { spec: 'openapi.yaml', path: 'api', title: 'Pet API' },
                { spec: 'partner.yaml', path: 'partner', title: 'Partner API', groupBy: 'path' },
            ];
            context.config.renderMode = 'ssg';
            context.config.navs = [
                null,
                { title: '合作方接口', path: 'partner-docs', openapi: 'partner' },
                { title: '内部接口', path: 'rest-api', openapi: 'api' },
            ];
            await context.openApiBuilder.run();

            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs.some((doc) => doc.path === 'rest-api/operations/listPets')).toBe(true);
            expect(docs.some((doc) => doc.path === 'partner-docs/operations/listPets')).toBe(true);
            const petList = docs.find((doc) => doc.path === 'rest-api/operations/listPets')!;
            const partnerList = docs.find((doc) => doc.path === 'partner-docs/operations/listPets')!;
            expect(petList.contentPath).toBe('openapi/en-us/rest-api/operation/listPets.html');
            expect(partnerList.contentPath).toBe('openapi/en-us/partner-docs/operation/listPets.html');
            expect(petList.id).not.toBe(partnerList.id);

            const contents = context.openApiBuilder.getContents('en-us')!;
            expect(contents[petList.id]).toContain('List all pets in the store.');
            expect(contents[partnerList.id]).toContain('/partners');
            expect(contents[petList.id]).not.toContain('/partners');

            const navs = context.openApiBuilder.getNavs('en-us');
            expect(navs.map((nav) => nav.path)).toEqual(['rest-api', 'partner-docs']);
            expect(navs[1].items!.some((item) => item.title === 'partners')).toBe(true);

            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const assetsPath = context.paths.absSiteAssetsContentPath;
            const navJson = JSON.parse(await context.host.readFile(`${assetsPath}/navigations-en-us.json`));
            expect(navJson.navs.map((nav: any) => nav.title)).toEqual(['合作方接口', '内部接口']);
            expect(navJson.docs.some((doc: any) => doc.path === 'partner-docs/operations/listPets')).toBe(true);
            const contentsJson = JSON.parse(await context.host.readFile(`${assetsPath}/openapi-contents-en-us.json`));
            expect(contentsJson[partnerList.id]).toContain('/partners');

            const searchJson = JSON.parse(await context.host.readFile(`${assetsPath}/search-index-en-us.json`));
            expect(searchJson.entries.some((entry: any) => entry.path === 'rest-api/operations/listPets')).toBe(true);
            expect(searchJson.entries.some((entry: any) => entry.path === 'partner-docs/operations/listPets')).toBe(true);

            const urls = new SitemapPlugin().generateUrls(context, { 'en-us': docs }).map((url) => url.loc);
            expect(urls).toContain('https://test.org/rest-api');
            expect(urls).toContain('https://test.org/partner-docs');
            expect(urls).toContain('https://test.org/partner-docs/operations/listPets');

            const petHtml = await context.host.readFile(`${assetsPath}/openapi/en-us/rest-api/operation/listPets.html`);
            const partnerHtml = await context.host.readFile(`${assetsPath}/openapi/en-us/partner-docs/operation/listPets.html`);
            expect(petHtml).toContain('List all pets in the store.');
            expect(partnerHtml).toContain('/partners');
        });

        it('should reject duplicate paths, missing specs and unknown nav bindings', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = [
                { spec: 'openapi.yaml', path: 'api' },
                { spec: 'openapi.yaml', path: 'api' },
            ];
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/Duplicate OpenAPI path "api"/);

            context.config.openapi = [{ spec: '', path: 'partner' }];
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/non-empty "openapi\[0\].spec" path/);

            context.config.openapi = [{ spec: 'openapi.yaml', path: 'partner' }];
            context.config.navs = [{ title: 'Missing', path: 'missing', openapi: 'missing' }];
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/does not match any OpenAPI path/);

            context.config.openapi = [{ spec: 'openapi.yaml', path: 'partner' }];
            context.config.navs = [{ title: 'Legacy', path: 'api', openapi: true }];
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(
                /openapi: true requires "openapi" to be a single object/,
            );

            (context.config as { openapis?: unknown }).openapis = [{ spec: 'openapi.yaml', path: 'partner' }];
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.navs = [];
            await expectAsync(context.openApiBuilder!.run()).toBeRejectedWithError(/"openapis" is not supported/);
        });

        it('should watch every loaded spec and rebuild when a second spec changes', async () => {
            const partnerSpec = `openapi: 3.0.3
info: { title: Partner API, version: '1.0.0' }
paths:
  /partners:
    get:
      operationId: listPartners
      responses:
        '200':
          description: ok
`;
            const context = createTestDocgeniContext({
                watch: true,
                initialFiles: {
                    [SPEC_PATH]: COMPLETE_SPEC,
                    [`${DEFAULT_TEST_ROOT_PATH}/partner/partner.yaml`]: partnerSpec,
                },
            });
            context.config.openapi = [
                { spec: 'openapi.yaml', path: 'api' },
                { spec: 'partner/partner.yaml', path: 'partner' },
            ];
            const subject = new Subject<fs.HostWatchEvent[]>();
            const watchSpy = spyOn(context.host, 'watchAggregated').and.callFake((paths) => {
                expect(paths).toContain(`${DEFAULT_TEST_ROOT_PATH}`);
                expect(paths).toContain(`${DEFAULT_TEST_ROOT_PATH}/partner`);
                return subject.asObservable();
            });
            const compileSpy = spyOn(context, 'compile');
            await context.openApiBuilder!.run();
            expect(watchSpy).toHaveBeenCalled();

            const partnerEvent = {
                type: fs.HostWatchEventType.Changed,
                path: toolkit.path.normalize(`${DEFAULT_TEST_ROOT_PATH}/partner/partner.yaml`),
                time: new Date(),
            };
            subject.next([partnerEvent]);
            expect(compileSpy).toHaveBeenCalledWith({ openapi: true, changes: [partnerEvent] });
            (context.openApiBuilder as any).watchSubscription?.unsubscribe();
        });

        it('should parse webhooks and operation callbacks', async () => {
            const spec = `openapi: 3.1.0
info: { title: Event API, version: '1.0.0' }
paths:
  /orders:
    post:
      operationId: createOrder
      summary: Create order
      responses:
        '201':
          description: created
      callbacks:
        orderPaid:
          '{$request.body#/callbackUrl}':
            post:
              operationId: onOrderPaid
              summary: Order paid callback
              responses:
                '200':
                  description: received
webhooks:
  orderCreated:
    post:
      operationId: orderCreated
      summary: Order created
      responses:
        '200':
          description: received
`;
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: spec },
            });
            const model = await loadOpenApiDocument(context.host, SPEC_PATH);
            expect(model.webhooks.map((operation) => operation.operationId)).toEqual(['orderCreated']);
            expect(model.webhooks[0].kind).toBe('webhook');
            expect(model.webhooks[0].webhookName).toBe('orderCreated');
            expect(model.callbackOperations.map((operation) => operation.operationId)).toEqual(['onOrderPaid']);
            expect(model.callbackOperations[0].kind).toBe('callback');
            expect(model.callbackOperations[0].callbackName).toBe('orderPaid');
            expect(model.callbackOperations[0].callbackExpression).toBe('{$request.body#/callbackUrl}');
            expect(model.callbackOperations[0].parentOperationKey).toBe('POST /orders');
            expect(model.operations[0].callbacks?.[0].name).toBe('orderPaid');

            const invalid = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: `openapi: 3.1.0
info: { title: Bad, version: '1.0.0' }
webhooks: []
`,
                },
            });
            await expectAsync(loadOpenApiDocument(invalid.host, SPEC_PATH)).toBeRejectedWithError(/"webhooks" must be an object/);
        });

        it('should render webhook and callback pages into the menu, search and sitemap', async () => {
            const spec = `openapi: 3.1.0
info:
  title: Event API
  version: 1.0.0
paths:
  /orders:
    post:
      operationId: createOrder
      summary: Create order
      description: Create an order.
      responses:
        '201':
          description: created
      callbacks:
        orderPaid:
          '{$request.body#/callbackUrl}':
            post:
              operationId: onOrderPaid
              summary: Order paid callback
              description: Notify the subscriber.
              responses:
                '200':
                  description: received
webhooks:
  orderCreated:
    post:
      operationId: orderCreated
      summary: Order created
      description: Push a new order.
      responses:
        '200':
          description: received
`;
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: spec },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.defaultLocale = 'en-us';
            context.config.renderMode = 'ssg';
            await context.openApiBuilder.run();

            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs.map((doc) => doc.path)).toEqual([
                'api',
                'api/operations/createOrder',
                'api/webhooks/orderCreated',
                'api/callbacks/onOrderPaid',
            ]);
            const channel = context.openApiBuilder.getNavs('en-us')[0];
            expect(channel.items!.map((item) => item.title)).toEqual(['Event API', 'Other', 'Webhook', 'Callback']);
            expect(channel.items!.find((item) => item.title === 'Webhook')!.items!.map((item) => item.title)).toEqual(['Order created']);
            expect(channel.items!.find((item) => item.title === 'Callback')!.items!.map((item) => item.title)).toEqual([
                'Order paid callback',
            ]);

            const contents = context.openApiBuilder.getContents('en-us')!;
            const createOrder = docs.find((doc) => doc.path === 'api/operations/createOrder')!;
            const webhook = docs.find((doc) => doc.path === 'api/webhooks/orderCreated')!;
            const callback = docs.find((doc) => doc.path === 'api/callbacks/onOrderPaid')!;
            expect(contents[createOrder.id]).toContain('api/callbacks/onOrderPaid');
            expect(contents[createOrder.id]).toContain('{$request.body#/callbackUrl}');
            expect(contents[webhook.id]).toContain('Push a new order.');
            expect(contents[webhook.id]).toContain('orderCreated');
            expect(contents[webhook.id]).not.toContain('>Examples</h2>');
            expect(contents[webhook.id]).not.toContain('cURL');
            expect(contents[callback.id]).toContain('{$request.body#/callbackUrl}');
            expect(contents[callback.id]).toContain('api/operations/createOrder');
            expect(contents[callback.id]).toContain('Source operation');
            expect(contents[callback.id]).not.toContain('cURL');
            expect(webhook.searchText).toContain('orderCreated');
            expect(callback.searchText).toContain('onOrderPaid');
            expect(callback.searchText).toContain('{$request.body#/callbackUrl}');

            const htmlRoot = `${context.paths.absSiteAssetsContentPath}/openapi/en-us/api`;
            expect(await context.host.exists(`${htmlRoot}/webhook/orderCreated.html`)).toBe(true);
            expect(await context.host.exists(`${htmlRoot}/callback/onOrderPaid.html`)).toBe(true);

            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();
            const searchJson = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/search-index-en-us.json`));
            expect(searchJson.entries.some((entry: any) => entry.path === 'api/webhooks/orderCreated')).toBe(true);
            expect(searchJson.entries.some((entry: any) => entry.path === 'api/callbacks/onOrderPaid')).toBe(true);

            const urls = new SitemapPlugin().generateUrls(context, { 'en-us': docs }).map((url) => url.loc);
            expect(urls).toContain('https://test.org/api/webhooks/orderCreated');
            expect(urls).toContain('https://test.org/api/callbacks/onOrderPaid');
        });

        it('should load a locale spec and fall back to the default spec', async () => {
            const defaultSpec = `openapi: 3.0.3
info:
  title: Pet API
  version: 1.0.0
paths:
  /pets:
    get:
      operationId: listPets
      summary: List pets
      description: List all pets.
      responses:
        '200':
          description: ok
`;
            const localeSpec = defaultSpec
                .replace('title: Pet API', 'title: 宠物 API')
                .replace('summary: List pets', 'summary: 查询宠物')
                .replace('description: List all pets.', 'description: 查询全部宠物。');
            const context = createTestDocgeniContext({
                initialFiles: {
                    [SPEC_PATH]: defaultSpec,
                    [`${DEFAULT_TEST_ROOT_PATH}/openapi.zh-cn.yaml`]: localeSpec,
                },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.defaultLocale = 'en-us';
            context.config.renderMode = 'ssg';
            await context.openApiBuilder.run();

            const englishDocs = context.openApiBuilder.getDocs('en-us');
            const chineseDocs = context.openApiBuilder.getDocs('zh-cn');
            expect(englishDocs[0].title).toBe('Pet API');
            expect(chineseDocs[0].title).toBe('宠物 API');
            expect(chineseDocs.find((doc) => doc.path === 'api/operations/listPets')!.title).toBe('查询宠物');
            const chineseHtml =
                context.openApiBuilder.getContents('zh-cn')![chineseDocs.find((doc) => doc.path === 'api/operations/listPets')!.id];
            const englishHtml =
                context.openApiBuilder.getContents('en-us')![englishDocs.find((doc) => doc.path === 'api/operations/listPets')!.id];
            expect(chineseHtml).toContain('查询全部宠物。');
            expect(chineseHtml).toContain('>API 地址</h2>');
            expect(chineseHtml).toContain('>响应</h2>');
            expect(chineseHtml).toContain('>示例</h2>');
            expect(chineseHtml).not.toContain('>API path</h2>');
            expect(englishHtml).toContain('>API path</h2>');
            expect(englishHtml).toContain('>Responses</h2>');
            expect(englishHtml).toContain('>Examples</h2>');
            expect(englishHtml).not.toContain('>API 地址</h2>');
            expect(context.openApiBuilder.getNavs('zh-cn')[0].items!.map((item) => item.title)).toContain('其他');
            expect(context.openApiBuilder.getNavs('en-us')[0].items!.map((item) => item.title)).toContain('Other');

            await context.host.delete(`${DEFAULT_TEST_ROOT_PATH}/openapi.zh-cn.yaml`);
            await context.openApiBuilder.run();
            const fallbackDocs = context.openApiBuilder.getDocs('zh-cn');
            expect(fallbackDocs[0].title).toBe('Pet API');
            expect(fallbackDocs.find((doc) => doc.path === 'api/operations/listPets')!.title).toBe('List pets');
            const fallbackHtml =
                context.openApiBuilder.getContents('zh-cn')![fallbackDocs.find((doc) => doc.path === 'api/operations/listPets')!.id];
            expect(fallbackHtml).toContain('>API 地址</h2>');
            expect(fallbackHtml).toContain('>响应</h2>');
            expect(fallbackHtml).toContain('>示例</h2>');
        });
    });
});
