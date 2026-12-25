import { createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH } from '../testing';
import { NavsBuilder } from '../builders/navs/navs-builder';
import { OpenApiBuilder } from './builder';
import SitemapPlugin from '../plugins/sitemap';
import { loadOpenApiDocument } from './model';
import { resolveRefTarget } from './resolver';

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
        it('should render overview, group, operation and model pages with menu, search and SSG content', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'api' };
            context.config.defaultLocale = 'en-us';
            await context.openApiBuilder.run();
            const docs = context.openApiBuilder.getDocs('en-us');
            expect(docs.map((doc) => doc.path)).toEqual([
                'api',
                'api/groups/pets',
                'api/groups/store',
                'api/groups/group-3',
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
            expect(channel.items!.map((item) => item.title)).toEqual(['Pet API', '主分组', '管理', '其他', '模型']);
            const mainGroup = channel.items![1];
            expect(mainGroup.items!.map((item) => item.title)).toEqual(['pets']);
            expect(mainGroup.items![0].items!.map((item) => item.title)).toEqual([
                '概览',
                'List pets',
                'Create a pet',
                'Info for a specific pet',
            ]);

            const listPets = docs.find((doc) => doc.title === 'List pets')!;
            expect(listPets.path).toBe('api/operations/listPets');
            expect(listPets.content).toContain('dg-openapi');
            expect(listPets.content).toContain('listPets');
            expect(listPets.content).toContain('/pets');
            expect(listPets.content).toContain('https://api.example.com/v1/pets?limit=20');
            expect(listPets.content).toContain('limit');
            expect(listPets.content).toContain('How many items to return');
            expect(listPets.content).toContain('X-Trace-Id');
            expect(listPets.content).toContain('cURL');
            expect(listPets.content).toContain('JavaScript');
            expect(listPets.content).toContain('fetch');
            expect(listPets.content).toContain('application/json');
            expect(listPets.content).toContain('dg-openapi-model-link');
            expect(listPets.content).toContain('Pet');
            expect(listPets.content).toContain('（循环引用）');
            expect(listPets.content).toContain('dg-openapi-schema-details');
            expect(listPets.searchText).toContain('listPets');
            expect(listPets.searchText).toContain('/pets');
            expect(listPets.searchText).toContain('List pets');
            expect(listPets.searchText).toContain('limit');
            expect(listPets.searchText).toContain('pets');
            expect(listPets.headings!.map((heading) => heading.id)).toEqual([
                'endpoint',
                'authentication',
                'parameters',
                'request-body',
                'responses',
                'code-samples',
            ]);

            const createPet = docs.find((doc) => doc.title === 'Create a pet')!;
            expect(createPet.content).toContain('Authorization');
            expect(createPet.content).toContain('Bearer');
            expect(createPet.content).toContain('curl -X POST');
            expect(createPet.content).toContain('请求体');
            expect(createPet.content).toContain('Pet');

            const overview = docs[0];
            expect(overview.content).toContain('Pet API');
            expect(overview.content).toContain('v1.2.0');
            expect(overview.content).toContain('https://api.example.com/v1');
            expect(overview.content).toContain('api/groups/pets');
            expect(overview.content).toContain('api/models/Pet');
            expect(overview.content).toContain('bearerAuth');

            const modelPage = docs.find((doc) => doc.title === 'Pet')!;
            expect(modelPage.content).toContain('Pet model');
            expect(modelPage.content).toContain('（循环引用）');
            expect(modelPage.content).toContain('Category');

            const htmlRoot = `${context.paths.absSiteAssetsContentPath}/openapi/en-us`;
            const html = await context.host.readFile(`${htmlRoot}/operation/listPets.html`);
            expect(html).toBe(listPets.content);

            expect((context.openApiBuilder.getModel()!.operations[0].routeSegment || '').length).toBeGreaterThan(0);

            const urls = new SitemapPlugin().generateUrls(context, { 'en-us': docs });
            expect(urls).toContain('https://test.org/api');
            expect(urls).toContain('https://test.org/api/groups/pets');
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

        it('should emit navigation JSON and search index through NavsBuilder', async () => {
            const context = createTestDocgeniContext({
                initialFiles: { [SPEC_PATH]: COMPLETE_SPEC },
            });
            context.config.openapi = { spec: 'openapi.yaml', path: 'docs-api' };
            await context.openApiBuilder.run();
            const navsBuilder = new NavsBuilder(context);
            await navsBuilder.run();

            const navJson = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-en-us.json`));
            expect(navJson.navs.some((nav: any) => nav.path === 'docs-api')).toBe(true);
            expect(navJson.docs.some((doc: any) => doc.path === 'docs-api/operations/listPets')).toBe(true);

            const searchJson = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/search-index-en-us.json`));
            const listEntry = searchJson.entries.find((entry: any) => entry.path === 'docs-api/operations/listPets');
            expect(listEntry).toBeTruthy();
            expect(listEntry.content).toContain('limit');
            expect(listEntry.content).toContain('listPets');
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
            expect(channel.items!.map((item) => item.title)).toEqual(['Pet API', 'health', 'pets', 'store', '模型']);
        });
    });
});
