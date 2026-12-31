import { DocgeniContext } from '../docgeni.interface';
import {
    writeFilesToHost,
    assertExpectedFiles,
    createTestDocgeniContext,
    DEFAULT_TEST_ROOT_PATH,
    FixtureResult,
    loadFixture,
    updateContext,
    updateContextConfig,
} from '../testing';
import AngularSitePlugin from './site-plugin';
import { toolkit, fs } from '@docgeni/toolkit';
import * as systemPath from 'path';
import { of, Subject } from 'rxjs';
import { EventEmitter } from 'stream';
import { SpawnOptions } from 'child_process';
import { parse as parseJsonc } from 'jsonc-parser';
import { readFileSync } from 'fs';

const SITE_TEMPLATE_PATH = toolkit.path.resolve(__dirname, '../site-template');
const SITE_TEMPLATE_SERVER_ROUTES = readFileSync(systemPath.resolve(__dirname, '../site-template/src/app/app.routes.server.ts'), 'utf-8');
const SITE_TEMPLATE_MAIN_SERVER = readFileSync(systemPath.resolve(__dirname, '../site-template/src/main.server.ts'), 'utf-8');
const SITE_TEMPLATE_SERVER = readFileSync(systemPath.resolve(__dirname, '../site-template/src/server.ts'), 'utf-8');
const SITE_TEMPLATE_APP_CONFIG_SERVER = readFileSync(
    systemPath.resolve(__dirname, '../site-template/src/app/app.config.server.ts'),
    'utf-8',
);

const PUBLIC_PATH = `${DEFAULT_TEST_ROOT_PATH}/.docgeni/public`;
const DEFAULT_SITE_PATH = `${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`;
const SRC_APP_PATH = `${DEFAULT_TEST_ROOT_PATH}/.docgeni/app`;

describe('#site-plugin', () => {
    let ngSitePlugin: AngularSitePlugin;
    let context: DocgeniContext;
    let fixture: FixtureResult;

    beforeAll(async () => {
        toolkit.initialize({
            baseDir: systemPath.resolve(__dirname, '../'),
        });
        fixture = await loadFixture('default-site');
    });

    beforeEach(() => {
        context = createTestDocgeniContext({
            initialFiles: {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/@angular/core/package.json`]: fixture.src['package.json'],
                [`${DEFAULT_TEST_ROOT_PATH}/angular.json`]: fixture.src['angular.json'],
                [`${SITE_TEMPLATE_PATH}/src/main.ts`]: 'main.ts',
                [`${SITE_TEMPLATE_PATH}/src/main.server.ts`]: SITE_TEMPLATE_MAIN_SERVER,
                [`${SITE_TEMPLATE_PATH}/src/server.ts`]: SITE_TEMPLATE_SERVER,
                [`${SITE_TEMPLATE_PATH}/src/app/app.config.ts`]: fixture.getOutputContent('app/app.config.ts'),
                [`${SITE_TEMPLATE_PATH}/src/app/app.config.server.ts`]: SITE_TEMPLATE_APP_CONFIG_SERVER,
                [`${SITE_TEMPLATE_PATH}/src/app/app.routes.server.ts`]: SITE_TEMPLATE_SERVER_ROUTES,
            },
        });
        ngSitePlugin = new AngularSitePlugin();
        ngSitePlugin.apply(context);
    });

    it('should create site success', async () => {
        await context.hooks.beforeRun.promise();
        await assertExpectedFiles(
            context.host,
            {
                [`${DEFAULT_SITE_PATH}/angular.json`]: fixture.getOutputContent('angular.json'),
                [`${DEFAULT_SITE_PATH}/tsconfig.app.json`]: fixture.getOutputContent('tsconfig.app.json'),
                [`${DEFAULT_SITE_PATH}/src/main.ts`]: 'main.ts',
                [`${DEFAULT_SITE_PATH}/src/app/app.config.ts`]: fixture.getOutputContent('app/app.config.ts'),
            },
            true,
        );
        expect(context.paths.absSitePath).toEqual(`${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`);
        expect(context.paths.absSiteContentPath).toEqual(`${DEFAULT_SITE_PATH}/src/app/content`);
        expect(context.enableIvy).toBeTruthy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/app/app.config.server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`)).toBeFalsy();
    });

    it('should create site with ssg renderMode', async () => {
        updateContextConfig(context, { renderMode: 'ssg' });
        await context.hooks.beforeRun.promise();
        const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
        const buildOptions = angularJson.projects.site.architect.build.options;
        expect(buildOptions.server).toBe('src/main.server.ts');
        expect(buildOptions.outputMode).toBe('static');
        expect(buildOptions.ssr).toBeUndefined();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeTruthy();
        const serverRoutes = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`);
        expect(serverRoutes).toContain(`path: '~examples/:name'`);
        expect(serverRoutes).toContain('RenderMode.Client');
        expect(serverRoutes).toContain('RenderMode.Prerender');
    });

    it('should write custom server routes for ssg and ssr', async () => {
        updateContextConfig(context, {
            renderMode: 'ssg',
            serverRoutes: [{ path: 'guides/playground', renderMode: 'client' }],
        });
        await context.hooks.beforeRun.promise();
        const ssgRoutes = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`);
        expect(ssgRoutes.indexOf(`path: 'guides/playground'`)).toBeLessThan(ssgRoutes.indexOf(`path: '~examples/:name'`));
        expect(ssgRoutes).toContain('RenderMode.Client');
        expect(ssgRoutes).toContain('RenderMode.Prerender');

        updateContextConfig(context, {
            renderMode: 'ssr',
            serverRoutes: [
                { path: 'guides/playground', renderMode: 'client' },
                { path: '~examples/:name', renderMode: 'server' },
            ],
        });
        await context.hooks.beforeRun.promise();
        const ssrRoutes = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`);
        expect(ssrRoutes).toContain(`path: 'guides/playground'`);
        expect(ssrRoutes).toContain(`path: '~examples/:name'`);
        expect(ssrRoutes).toContain('RenderMode.Server');
        expect(ssrRoutes).not.toContain('RenderMode.Prerender');
    });

    it('should create site with ssr renderMode', async () => {
        updateContextConfig(context, { renderMode: 'ssr' });
        await context.hooks.beforeRun.promise();
        const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
        const buildOptions = angularJson.projects.site.architect.build.options;
        expect(buildOptions.server).toBe('src/main.server.ts');
        expect(buildOptions.outputMode).toBe('server');
        expect(buildOptions.outputPath.browser).toBe('browser');
        expect(buildOptions.ssr.entry).toBe('src/server.ts');
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeTruthy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeTruthy();
        const serverRoutes = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`);
        expect(serverRoutes).toContain(`path: '~examples/:name'`);
        expect(serverRoutes).toContain('RenderMode.Client');
        expect(serverRoutes).toContain('RenderMode.Server');
        expect(serverRoutes).not.toContain('__WILDCARD_RENDER_MODE__');
    });

    it('should remove stale server template files when renderMode changes', async () => {
        updateContextConfig(context, { renderMode: 'ssr' });
        await context.hooks.beforeRun.promise();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeTruthy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeTruthy();

        updateContextConfig(context, { renderMode: 'csr' });
        await context.hooks.beforeRun.promise();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/app/app.config.server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/app/app.routes.server.ts`)).toBeFalsy();

        updateContextConfig(context, { renderMode: 'ssg' });
        await context.hooks.beforeRun.promise();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/server.ts`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/main.server.ts`)).toBeTruthy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/app/app.config.server.ts`)).toBeTruthy();
    });

    it('should write generated site build options', async () => {
        await writeFilesToHost(context.host, {
            [`${PUBLIC_PATH}/styles/variables.scss`]: '$color: red;',
            [`${DEFAULT_TEST_ROOT_PATH}/src/styles/theme.scss`]: '$theme: blue;',
            [`${DEFAULT_TEST_ROOT_PATH}/node_modules/@tethys/icons/glyphs.json`]: '{}',
        });
        updateContextConfig(context, {
            build: {
                assets: [
                    {
                        input: 'node_modules/@tethys/icons',
                        output: 'assets/icons',
                        ignore: ['**/*.map'],
                    },
                ],
                styleIncludePaths: ['src/styles'],
                allowedCommonJsDependencies: ['some-cjs-lib'],
                budgets: {
                    initial: {
                        maximumWarning: '6mb',
                    },
                },
            },
        });

        await context.hooks.beforeRun.promise();
        const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
        const build = angularJson.projects.site.architect.build;
        expect(build.options.allowedCommonJsDependencies).toEqual(['some-cjs-lib']);
        expect(build.options.stylePreprocessorOptions.includePaths).toEqual(['../public', '../public/styles', '../../src/styles']);
        expect(build.options.assets.find((asset: { output: string }) => asset.output === '/assets/icons/')).toEqual({
            glob: '**/*',
            input: '.docgeni-assets/0',
            output: '/assets/icons/',
            ignore: ['**/*.map'],
        });
        expect(await context.host.readFile(`${DEFAULT_SITE_PATH}/.docgeni-assets/0/glyphs.json`)).toEqual('{}');
        expect(build.configurations.production.budgets).toEqual([
            {
                type: 'initial',
                maximumWarning: '6mb',
                maximumError: '10mb',
            },
            {
                type: 'anyComponentStyle',
                maximumWarning: '6kb',
                maximumError: '10kb',
            },
        ]);
    });

    it('should publish htmlPages to their route paths', async () => {
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/docs/docgeni-3.1.html`]: '<html>3.1</html>',
            [`${DEFAULT_TEST_ROOT_PATH}/docs/report.html`]: '<html>report</html>',
            [`${DEFAULT_SITE_PATH}/.docgeni-html-pages/stale/index.html`]: 'stale',
        });
        updateContextConfig(context, {
            htmlPages: [{ file: './docs/docgeni-3.1.html' }, { file: 'docs/report.html', path: '/reports/weekly/' }],
        });

        await context.hooks.beforeRun.promise();
        const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
        expect(angularJson.projects.site.architect.build.options.assets).toContain({
            glob: '**/*',
            input: '.docgeni-html-pages',
            output: '/',
        });
        const pagesPath = `${DEFAULT_SITE_PATH}/.docgeni-html-pages`;
        expect(await context.host.readFile(`${pagesPath}/docgeni-3.1/index.html`)).toEqual('<html>3.1</html>');
        expect(await context.host.readFile(`${pagesPath}/reports/weekly/index.html`)).toEqual('<html>report</html>');
        expect(await context.host.exists(`${pagesPath}/stale/index.html`)).toBeFalsy();
    });

    it('should throw when htmlPages entry is invalid', async () => {
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/docs/page.html`]: '<html></html>',
        });
        const cases = [
            { htmlPages: {} as any, message: 'htmlPages must be an array' },
            { htmlPages: [{ file: '' }], message: 'htmlPages[0].file is required' },
            { htmlPages: [{ file: 'docs/missing.html' }], message: 'htmlPages[0].file(docs/missing.html) does not exist' },
            { htmlPages: [{ file: 'docs' }], message: 'htmlPages[0].file(docs) does not exist' },
            { htmlPages: [{ file: 'docs/page.html', path: '/' }], message: 'htmlPages[0].path must be a non-empty route' },
        ];
        for (const { htmlPages, message } of cases) {
            updateContextConfig(context, { htmlPages });
            await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(message);
        }
    });

    it('should throw when generated site build input does not exist', async () => {
        updateContextConfig(context, {
            build: {
                styleIncludePaths: ['missing-styles'],
            },
        });
        await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError('style include path(missing-styles) does not exist');

        updateContextConfig(context, {
            build: {
                assets: [{ input: 'node_modules/missing-icons', output: 'assets/icons' }],
            },
        });
        await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
            'build asset input(node_modules/missing-icons) does not exist',
        );
    });

    it('should use custom site', async () => {
        context.config.siteProjectName = 'customSite';
        await context.hooks.beforeRun.promise();
        expect(await context.host.exists(`${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`)).toBeFalsy();
        expect(context.paths.absSitePath).toEqual(`${DEFAULT_TEST_ROOT_PATH}/custom/site`);
        expect(context.paths.absSiteContentPath).toEqual(`${DEFAULT_TEST_ROOT_PATH}/custom/site/src/app/content`);
    });

    it('should watch custom site success', async () => {
        const sitePath = `${DEFAULT_TEST_ROOT_PATH}/custom/site`;
        context.config.siteProjectName = 'customSite';
        const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();

        updateContext(context, { watch: true });
        const watchAggregatedSpy = spyOn(context.host, 'watchAggregated');
        watchAggregatedSpy.and.callFake((files) => {
            expect(files).toEqual([`${sitePath}/src/assets/stack-blitz`]);
            return watchAggregated$.asObservable();
        });
        await context.hooks.beforeRun.promise();
        const text1 = toolkit.strings.generateRandomId();
        await writeFilesToHost(context.host, {
            [`${sitePath}/src/assets/stack-blitz/a.txt`]: text1,
        });
        expect(await context.host.exists(`${sitePath}/src/assets/stack-blitz/a.txt`)).toBeTruthy();
        watchAggregated$.next([
            {
                type: fs.HostWatchEventType.Created,
                path: toolkit.path.normalize(`${sitePath}/src/assets/stack-blitz/a.txt`),
                time: new Date(),
            },
        ]);

        await toolkit.utils.wait(2000);

        expect(await context.host.exists(`${sitePath}/src/assets/stack-blitz/a.txt`)).toBeTruthy();
        expect(await context.host.exists(`${sitePath}/src/assets/stack-blitz/bundle.json`)).toBeTruthy();
    });

    it('should inject locale attributes and appearance bootstrap into custom index.html', async () => {
        updateContextConfig(context, { defaultLocale: 'he', locales: [{ key: 'he', name: 'עברית' }], appearance: true });
        await writeFilesToHost(context.host, {
            [`${PUBLIC_PATH}/index.html`]: '<html lang="en"><head><title>Custom</title></head><body></body></html>',
        });

        await context.hooks.beforeRun.promise();

        const html = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/index.html`);
        expect(html).toContain('<html lang="he" dir="rtl">');
        expect(html).toContain('<script data-docgeni-bootstrap>');
        expect(html).toContain('<title>Custom</title>');
    });

    it('should copy public dir success', async () => {
        const text1 = toolkit.strings.generateRandomId();
        const text2 = toolkit.strings.generateRandomId();
        const html = toolkit.strings.generateRandomId();
        const scss = toolkit.strings.generateRandomId();

        await writeFilesToHost(context.host, {
            [`${PUBLIC_PATH}/tsconfig.json`]: `{"name": "test"}`,
            [`${PUBLIC_PATH}/assets/1.txt`]: text1,
            [`${PUBLIC_PATH}/index.html`]: html,
            [`${PUBLIC_PATH}/styles.scss`]: scss,
            [`${PUBLIC_PATH}/.browserslistrc`]: text2,
        });

        await context.hooks.beforeRun.promise();

        assertExpectedFiles(context.host, {
            [`${DEFAULT_SITE_PATH}/tsconfig.app.json`]: `{"name": "test"}`,
            [`${DEFAULT_SITE_PATH}/.browserslistrc`]: text2,
            [`${DEFAULT_SITE_PATH}/src/index.html`]: html,
            [`${DEFAULT_SITE_PATH}/src/styles.scss`]: scss,
            [`${DEFAULT_SITE_PATH}/src/assets/1.txt`]: text1,
        });
    });

    it('should watch public dir success', async () => {
        const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();
        await writeFilesToHost(context.host, {
            [`${PUBLIC_PATH}/tsconfig.json`]: `{"name": "test"}`,
            [`${PUBLIC_PATH}/assets/2.txt`]: `2.txt`,
        });
        updateContext(context, { watch: true });
        const watchAggregatedSpy = spyOn(context.host, 'watchAggregated');
        watchAggregatedSpy.and.callFake((files) => {
            expect(files).toEqual([
                `${PUBLIC_PATH}/assets`,
                `${PUBLIC_PATH}/styles.scss`,
                `${PUBLIC_PATH}/styles.sass`,
                `${PUBLIC_PATH}/styles.less`,
                `${PUBLIC_PATH}/styles.css`,
                `${PUBLIC_PATH}/index.html`,
                `${PUBLIC_PATH}/favicon.ico`,
                `${PUBLIC_PATH}/.browserslistrc`,
                `${PUBLIC_PATH}/tsconfig.json`,
            ]);
            return watchAggregated$.asObservable();
        });

        await context.hooks.beforeRun.promise();

        const text1 = toolkit.strings.generateRandomId();
        const text2 = toolkit.strings.generateRandomId();
        const html = toolkit.strings.generateRandomId();
        const scss = toolkit.strings.generateRandomId();
        await writeFilesToHost(context.host, {
            [`${PUBLIC_PATH}/tsconfig.json`]: `{"name": "test1"}`,
            [`${PUBLIC_PATH}/assets/1.txt`]: text1,
            [`${PUBLIC_PATH}/index.html`]: html,
            [`${PUBLIC_PATH}/styles.scss`]: scss,
            [`${PUBLIC_PATH}/.browserslistrc`]: text2,
        });
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/assets/2.txt`)).toBeTruthy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/tsconfig.app.json`)).toBeTruthy();
        watchAggregated$.next([
            {
                type: toolkit.fs.HostWatchEventType.Created,
                path: toolkit.path.normalize(`${PUBLIC_PATH}/index.html`),
                time: new Date(),
            },
            {
                type: toolkit.fs.HostWatchEventType.Created,
                path: toolkit.path.normalize(`${PUBLIC_PATH}/assets/1.txt`),
                time: new Date(),
            },
            {
                type: toolkit.fs.HostWatchEventType.Deleted,
                path: toolkit.path.normalize(`${PUBLIC_PATH}/assets/2.txt`),
                time: new Date(),
            },
            {
                type: toolkit.fs.HostWatchEventType.Deleted,
                path: toolkit.path.normalize(`${PUBLIC_PATH}/tsconfig.json`),
                time: new Date(),
            },
        ]);

        await toolkit.utils.wait(2000);

        await assertExpectedFiles(context.host, {
            [`${DEFAULT_SITE_PATH}/src/index.html`]: html,
            [`${DEFAULT_SITE_PATH}/src/assets/1.txt`]: text1,
        });
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/assets/2.txt`)).toBeFalsy();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/tsconfig.app.json`)).toBeFalsy();
    });

    it('should add lib paths to tsconfig.app.json', async () => {
        updateContextConfig(context, {
            libs: [
                {
                    name: 'lib1',
                    rootDir: 'lib1-src',
                },
            ],
        });
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/lib1-src/package.json`]: `{"name": "@test/lib1"}`,
        });
        await context.hooks.beforeRun.promise();
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/tsconfig.app.json`));
        const tsConfigContent = await context.host.readFile(`${DEFAULT_SITE_PATH}/tsconfig.app.json`);
        const tsConfig = parseJsonc(tsConfigContent);
        expect(tsConfig.compilerOptions.paths).toEqual({
            '@test/lib1/*': ['../../lib1-src/*'],
            '@test/lib1': ['../../lib1-src/index.ts', '../../lib1-src/public-api.ts'],
        });
    });

    it('should map prebuiltDir package output in tsconfig.app.json', async () => {
        updateContextConfig(context, {
            libs: [
                {
                    name: 'lib1',
                    rootDir: 'lib1-src',
                    prebuiltDir: 'dist/lib1',
                },
            ],
        });
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/lib1-src/package.json`]: `{"name": "@test/lib1"}`,
            [`${DEFAULT_TEST_ROOT_PATH}/dist/lib1/package.json`]: `{"name": "@test/lib1"}`,
        });
        await context.hooks.beforeRun.promise();
        const tsConfig = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/tsconfig.app.json`));
        expect(tsConfig.compilerOptions.paths).toEqual({
            '@test/lib1/*': ['../../dist/lib1/*'],
            '@test/lib1': ['../../dist/lib1'],
        });
    });

    it('should reject prebuiltDir without package.json', async () => {
        updateContextConfig(context, {
            libs: [{ name: 'lib1', rootDir: 'lib1-src', prebuiltDir: 'dist/lib1' }],
        });
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/lib1-src/package.json`]: `{"name": "@test/lib1"}`,
            [`${DEFAULT_TEST_ROOT_PATH}/dist/lib1/index.js`]: '',
        });
        await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
            `Can't find package.json in lib1 lib's prebuiltDir(dist/lib1), please check the configuration of prebuiltDir`,
        );
    });

    it('should start angular command on contentReady and await it in done', async () => {
        await context.hooks.beforeRun.promise();
        let exitHandler: ((code: number | null, signal: string | null) => void) | undefined;
        let spawnCount = 0;
        ngSitePlugin.siteBuilder.spawn = function () {
            spawnCount++;
            const emitter = new EventEmitter();
            exitHandler = (code, signal) => emitter.emit('exit', code, signal);
            return emitter;
        } as any;
        context.hooks.contentReady.call();
        expect(spawnCount).toBe(1);
        let doneResolved = false;
        const donePromise = context.hooks.done.promise().then(() => (doneResolved = true));
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(doneResolved).toBeFalse();
        exitHandler!(0, null);
        await donePromise;
        expect(doneResolved).toBeTrue();
        // Firing contentReady again (for example on an incremental compile) must not spawn another ng command.
        context.hooks.contentReady.call();
        expect(spawnCount).toBe(1);
    });

    it('should copy deferred search index assets to build output after ng build', async () => {
        const outputPath = `${DEFAULT_TEST_ROOT_PATH}/dist/docgeni-site`;
        await context.hooks.beforeRun.promise();
        await writeFilesToHost(context.host, {
            [`${DEFAULT_SITE_PATH}/src/assets/content/search-index-en-us.json`]: `{"entries":[]}`,
            [`${outputPath}/index.html`]: '<html></html>',
        });
        ngSitePlugin.siteBuilder.spawn = function () {
            const emitter = new EventEmitter();
            process.nextTick(() => {
                emitter.emit('exit', 0, null);
            });
            return emitter;
        } as any;
        await context.hooks.done.promise();
        expect(await context.host.readFile(`${outputPath}/assets/content/search-index-en-us.json`)).toEqual(`{"entries":[]}`);
    });

    it('should sync deferred search index even when ng build exits before the index is emitted', async () => {
        const outputPath = `${DEFAULT_TEST_ROOT_PATH}/dist/docgeni-site`;
        await context.hooks.beforeRun.promise();
        await writeFilesToHost(context.host, {
            [`${outputPath}/index.html`]: '<html></html>',
        });
        let exitHandler: ((code: number | null, signal: string | null) => void) | undefined;
        ngSitePlugin.siteBuilder.spawn = function () {
            const emitter = new EventEmitter();
            exitHandler = (code, signal) => emitter.emit('exit', code, signal);
            return emitter;
        } as any;
        context.hooks.contentReady.call();
        exitHandler!(0, null);
        await toolkit.utils.wait(20);
        // ng build has already finished while the deferred search index is not ready yet.
        expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/assets/content/search-index-en-us.json`)).toBeFalsy();
        await writeFilesToHost(context.host, {
            [`${DEFAULT_SITE_PATH}/src/assets/content/search-index-en-us.json`]: `{"entries":[]}`,
        });
        await context.hooks.done.promise();
        expect(await context.host.readFile(`${outputPath}/assets/content/search-index-en-us.json`)).toEqual(`{"entries":[]}`);
    });

    it('should copy deferred search index into browser directory for custom site string outputPath', async () => {
        await writeFilesToHost(context.host, {
            [`${DEFAULT_TEST_ROOT_PATH}/angular.json`]: JSON.stringify({
                projects: {
                    customSite: {
                        root: 'custom/site',
                        sourceRoot: 'custom/site/src',
                        architect: {
                            build: {
                                options: {
                                    outputPath: 'dist/custom-site',
                                },
                            },
                        },
                    },
                },
            }),
        });
        updateContextConfig(context, { siteProjectName: 'customSite' });
        await context.hooks.beforeRun.promise();
        const assetsContentPath = context.paths.absSiteAssetsContentPath!;
        await writeFilesToHost(context.host, {
            [`${assetsContentPath}/search-index-en-us.json`]: `{"entries":[]}`,
            [`${DEFAULT_TEST_ROOT_PATH}/dist/custom-site/browser/index.html`]: '<html></html>',
        });
        ngSitePlugin.siteBuilder.spawn = function () {
            const emitter = new EventEmitter();
            process.nextTick(() => emitter.emit('exit', 0, null));
            return emitter;
        } as any;
        await context.hooks.done.promise();
        expect(
            await context.host.readFile(`${DEFAULT_TEST_ROOT_PATH}/dist/custom-site/browser/assets/content/search-index-en-us.json`),
        ).toEqual(`{"entries":[]}`);
        expect(await context.host.exists(`${DEFAULT_TEST_ROOT_PATH}/dist/custom-site/assets/content/search-index-en-us.json`)).toBeFalsy();
    });

    it('should stop the angular process and wait for exit when contentReadyFailed fires', async () => {
        await context.hooks.beforeRun.promise();
        let killed = false;
        let exited = false;
        ngSitePlugin.siteBuilder.spawn = function () {
            const emitter = new EventEmitter() as EventEmitter & { kill: () => void };
            emitter.kill = () => {
                killed = true;
                setTimeout(() => {
                    exited = true;
                    emitter.emit('exit', null, 'SIGTERM');
                }, 10);
            };
            return emitter;
        } as any;
        context.hooks.contentReady.call();
        await context.hooks.contentReadyFailed.promise();
        expect(killed).toBeTrue();
        expect(exited).toBeTrue();
    });

    it('should exec angular command success', async () => {
        const deployUrl = `/${toolkit.strings.generateRandomId()}/`;
        updateContextConfig(context, { deployUrl: deployUrl });
        await context.hooks.beforeRun.promise();

        let calledSpawn = false;
        ngSitePlugin.siteBuilder.spawn = function (command: string, commandArgs: string[], options: SpawnOptions) {
            expect(command).toEqual('ng');
            expect(commandArgs).toEqual(['build', 'site', '--deploy-url', deployUrl]);
            expect(options).toEqual({
                stdio: 'inherit',
                cwd: toolkit.path.getSystemPath(`${DEFAULT_TEST_ROOT_PATH}/.docgeni/site`),
                shell: process.platform === 'win32',
            });
            calledSpawn = true;
            const emitter = new EventEmitter();
            process.nextTick(() => emitter.emit('exit', 0, null));
            return emitter;
        } as any;
        expect(calledSpawn).toEqual(false);
        await context.hooks.done.promise();
        expect(calledSpawn).toEqual(true);
    });

    it('should exec angular command success when site is custom', async () => {
        const deployUrl = `/${toolkit.strings.generateRandomId()}/`;
        updateContextConfig(context, { deployUrl: deployUrl, siteProjectName: 'customSite' });
        await context.hooks.beforeRun.promise();

        let calledSpawn = false;
        ngSitePlugin.siteBuilder.spawn = function (command: string, commandArgs: string[], options: SpawnOptions) {
            expect(command).toEqual('ng');
            expect(commandArgs).toEqual(['build', 'customSite', '--deploy-url', deployUrl]);
            expect(options).toEqual({
                stdio: 'inherit',
                cwd: undefined,
                shell: process.platform === 'win32',
            });
            calledSpawn = true;
            const emitter = new EventEmitter();
            process.nextTick(() => emitter.emit('exit', 0, null));
            return emitter;
        } as any;
        expect(calledSpawn).toEqual(false);
        await context.hooks.done.promise();
        expect(calledSpawn).toEqual(true);
    });

    it('should emit static 404.html from prerendered 404 route after build', async () => {
        const outputPath = `${DEFAULT_TEST_ROOT_PATH}/dist/docgeni-site`;
        await context.hooks.beforeRun.promise();
        await writeFilesToHost(context.host, {
            [`${outputPath}/404/index.html`]: '<html><title>404</title></html>',
            [`${outputPath}/index.csr.html`]: '<html>csr</html>',
        });
        ngSitePlugin.siteBuilder.spawn = function () {
            const emitter = new EventEmitter();
            process.nextTick(() => emitter.emit('exit', 0, null));
            return emitter;
        } as any;
        await context.hooks.done.promise();
        expect(await context.host.readFile(`${outputPath}/404.html`)).toEqual('<html><title>404</title></html>');
    });

    describe('src/app', () => {
        it('should generate new app config and copy other source files in ".docgeni/app" dir', async () => {
            const moduleText = `export default { providers: [ AClass ] }`;
            await writeFilesToHost(context.host, {
                [`${SRC_APP_PATH}/module.ts`]: moduleText,
                [`${SRC_APP_PATH}/a.ts`]: 'const export a = "aaa"',
                [`${SRC_APP_PATH}/sub/b.ts`]: 'const export b = "bbb"',
            });
            await context.hooks.beforeRun.promise();
            await assertExpectedFiles(
                context.host,
                {
                    [`${DEFAULT_SITE_PATH}/src/app/a.ts`]: 'const export a = "aaa"',
                    [`${DEFAULT_SITE_PATH}/src/app/sub/b.ts`]: 'const export b = "bbb"',
                },
                true,
            );
            const appConfig = await context.host.readFile(`${DEFAULT_SITE_PATH}/src/app/app.config.ts`);
            expect(appConfig).toContain(`AClass`);
            expect(appConfig).toContain(`...DOCGENI_SITE_PROVIDERS`);
        });

        it('should copy new files when ".docgeni/app" dir files changed', async () => {
            await writeFilesToHost(context.host, {
                [`${SRC_APP_PATH}/a.ts`]: 'const export a = "aaa"',
                [`${SRC_APP_PATH}/sub/b.ts`]: 'const export b = "bbb"',
            });
            updateContext(context, { watch: true });
            const watchAggregatedSpy = spyOn(context.host, 'watchAggregated');
            const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();
            watchAggregatedSpy.and.callFake((files) => {
                return watchAggregated$.asObservable();
            });
            await context.hooks.beforeRun.promise();

            await writeFilesToHost(context.host, {
                [`${SRC_APP_PATH}/a.ts`]: 'const export a = "new"',
                [`${SRC_APP_PATH}/c.ts`]: 'const export c = "ccc"',
            });

            watchAggregated$.next([
                {
                    type: fs.HostWatchEventType.Created,
                    path: toolkit.path.normalize(`${SRC_APP_PATH}/c.ts`),
                    time: new Date(),
                },
                {
                    type: fs.HostWatchEventType.Changed,
                    path: toolkit.path.normalize(`${SRC_APP_PATH}/a.ts`),
                    time: new Date(),
                },
                {
                    type: fs.HostWatchEventType.Deleted,
                    path: toolkit.path.normalize(`${SRC_APP_PATH}/sub/b.ts`),
                    time: new Date(),
                },
            ]);

            await toolkit.utils.wait(2000);
            expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/sub/b.ts`)).toBeFalsy();
            await assertExpectedFiles(
                context.host,
                {
                    [`${DEFAULT_SITE_PATH}/src/app/a.ts`]: 'const export a = "new"',
                    [`${DEFAULT_SITE_PATH}/src/app/c.ts`]: 'const export c = "ccc"',
                },
                true,
            );
        });

        it('should rebuild app config when module.ts changed', async () => {
            const moduleText = `export default { providers: [ AClass ] }`;
            await writeFilesToHost(context.host, {
                [`${SRC_APP_PATH}/module.ts`]: moduleText,
            });
            updateContext(context, { watch: true });
            const watchAggregatedSpy = spyOn(context.host, 'watchAggregated');
            const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();
            watchAggregatedSpy.and.callFake((files) => {
                return watchAggregated$.asObservable();
            });
            await context.hooks.beforeRun.promise();
            const appConfig = await context.host.readFile(toolkit.path.resolve(DEFAULT_SITE_PATH, './src/app/app.config.ts'));
            expect(appConfig).toContain(`AClass`);
            expect(appConfig).toContain(`...DOCGENI_SITE_PROVIDERS`);

            const newModuleText = `export default { providers: [ NewClass ] }`;
            await writeFilesToHost(context.host, {
                [`${SRC_APP_PATH}/module.ts`]: newModuleText,
            });

            watchAggregated$.next([
                {
                    type: fs.HostWatchEventType.Changed,
                    path: toolkit.path.normalize(`${SRC_APP_PATH}/module.ts`),
                    time: new Date(),
                },
            ]);

            await toolkit.utils.wait(2000);
            const newAppConfig = await context.host.readFile(toolkit.path.resolve(DEFAULT_SITE_PATH, './src/app/app.config.ts'));
            expect(newAppConfig).toContain(`NewClass`);
            expect(newAppConfig).toContain(`...DOCGENI_SITE_PROVIDERS`);
        });
    });

    describe('theme compilation and styles', () => {
        it('should append local theme styles after built-in styles and include local theme ts files in tsconfig', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/my-theme/index.ts`]: `
                    export default {
                        name: 'my-theme',
                        extends: 'default',
                        styles: ['./theme.scss'],
                    };
                `,
                [`${DEFAULT_TEST_ROOT_PATH}/my-theme/theme.scss`]: `.my-theme { color: blue; }`,
            });
            updateContextConfig(context, { theme: './my-theme' });

            await context.hooks.beforeRun.promise();

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss', '../../my-theme/theme.scss']);

            const tsconfig = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/tsconfig.app.json`));
            expect(tsconfig.include).toEqual(['src/**/*.ts', '../../my-theme/**/*.ts']);
            expect(tsconfig.exclude).toEqual(['src/**/*.spec.ts', 'src/assets', '../../my-theme/**/*.spec.ts']);
        });

        it('should append npm package theme styles after built-in styles', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/docgeni-theme-demo/package.json`]: JSON.stringify({
                    name: 'docgeni-theme-demo',
                    module: './index.mjs',
                }),
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/docgeni-theme-demo/index.mjs`]: `
                    export default {
                        name: 'demo',
                        styles: './styles.css',
                    };
                `,
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/docgeni-theme-demo/styles.css`]: `.demo {}`,
            });
            updateContextConfig(context, { theme: 'docgeni-theme-demo' });

            await context.hooks.beforeRun.promise();

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual([
                'src/styles.scss',
                '../../node_modules/docgeni-theme-demo/styles.css',
            ]);
        });

        it('should preserve local theme globs when publicDir contains a commented tsconfig.json', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/my-theme/index.ts`]: `
                    export default {
                        name: 'my-theme',
                        extends: 'vue',
                        styles: ['./theme.scss'],
                    };
                `,
                [`${DEFAULT_TEST_ROOT_PATH}/my-theme/theme.scss`]: `.my-theme { color: green; }`,
                [`${PUBLIC_PATH}/tsconfig.json`]: `{
                    // custom public tsconfig with comments
                    "extends": "./tsconfig.json",
                    "compilerOptions": {
                        "outDir": "./out-tsc/app",
                        "types": []
                    },
                    "include": ["src/**/*.ts"],
                    "exclude": ["src/**/*.spec.ts"]
                }`,
            });
            updateContextConfig(context, { theme: './my-theme' });

            await context.hooks.beforeRun.promise();

            const tsconfig = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/tsconfig.app.json`));
            expect(tsconfig.include).toEqual(['src/**/*.ts', '../../my-theme/**/*.ts']);
            expect(tsconfig.exclude).toEqual(['src/**/*.spec.ts', '../../my-theme/**/*.spec.ts']);

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss', '../../my-theme/theme.scss']);
        });

        it('should re-apply local theme globs when publicDir/tsconfig.json changes in watch mode', async () => {
            const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/my-theme.ts`]: `
                    export default {
                        name: 'single-file-theme',
                        extends: 'default',
                    };
                `,
                [`${PUBLIC_PATH}/tsconfig.json`]: JSON.stringify({
                    include: ['src/**/*.ts'],
                    exclude: ['src/**/*.spec.ts'],
                }),
            });
            updateContext(context, { watch: true });
            updateContextConfig(context, { theme: './my-theme.ts' });
            spyOn(context.host, 'watchAggregated').and.returnValue(watchAggregated$.asObservable());

            await context.hooks.beforeRun.promise();

            await writeFilesToHost(context.host, {
                [`${PUBLIC_PATH}/tsconfig.json`]: `{
                    /* updated in watch mode */
                    "include": ["src/**/*.ts", "src/extra.ts"],
                    "exclude": ["src/**/*.spec.ts"]
                }`,
            });
            watchAggregated$.next([
                {
                    type: toolkit.fs.HostWatchEventType.Changed,
                    path: toolkit.path.normalize(`${PUBLIC_PATH}/tsconfig.json`),
                    time: new Date(),
                },
            ]);

            await toolkit.utils.wait(200);

            const tsconfig = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/tsconfig.app.json`));
            expect(tsconfig.include).toEqual(['src/**/*.ts', 'src/extra.ts', '../../my-theme.ts']);
        });
    });

    describe('less and extra styles', () => {
        it('should register publicDir styles.less after default styles.scss when less package is installed', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/less/package.json`]: `{"name": "less", "version": "4.2.0"}`,
                [`${PUBLIC_PATH}/styles.less`]: `@primary: #348fe4;\nbody { color: @primary; }`,
            });

            await context.hooks.beforeRun.promise();

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss', 'src/styles.less']);
            expect(await context.host.readFile(`${DEFAULT_SITE_PATH}/src/styles.less`)).toEqual(
                `@primary: #348fe4;\nbody { color: @primary; }`,
            );
        });

        it('should sync angular.json styles when publicDir styles.less is created or deleted in watch mode', async () => {
            const watchAggregated$ = new Subject<fs.HostWatchEvent[]>();
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/less/package.json`]: `{"name": "less", "version": "4.2.0"}`,
                [`${PUBLIC_PATH}/assets/placeholder.txt`]: 'ok',
            });
            updateContext(context, { watch: true });
            spyOn(context.host, 'watchAggregated').and.returnValue(watchAggregated$.asObservable());

            await context.hooks.beforeRun.promise();
            let angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss']);

            await writeFilesToHost(context.host, {
                [`${PUBLIC_PATH}/styles.less`]: `@color: #111; body { color: @color; }`,
            });
            watchAggregated$.next([
                {
                    type: toolkit.fs.HostWatchEventType.Created,
                    path: toolkit.path.normalize(`${PUBLIC_PATH}/styles.less`),
                    time: new Date(),
                },
            ]);
            await toolkit.utils.wait(200);

            angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss', 'src/styles.less']);
            expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/styles.less`)).toBeTruthy();

            await context.host.delete(`${PUBLIC_PATH}/styles.less`);
            watchAggregated$.next([
                {
                    type: toolkit.fs.HostWatchEventType.Deleted,
                    path: toolkit.path.normalize(`${PUBLIC_PATH}/styles.less`),
                    time: new Date(),
                },
            ]);
            await toolkit.utils.wait(200);

            angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual(['src/styles.scss']);
            expect(await context.host.exists(`${DEFAULT_SITE_PATH}/src/styles.less`)).toBeFalsy();
        });

        it('should support build.styles (relative and node_modules) and build.inlineStyleLanguage', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/less/package.json`]: `{"name": "less", "version": "4.2.0"}`,
                [`${DEFAULT_TEST_ROOT_PATH}/src/styles/app.less`]: `@bg: #fff;`,
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/@my-org/ui/styles/index.less`]: `@import './tokens.less';`,
            });
            updateContextConfig(context, {
                build: {
                    styles: ['src/styles/app.less', '@my-org/ui/styles/index.less'],
                    inlineStyleLanguage: 'less',
                },
            });

            await context.hooks.beforeRun.promise();

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            const buildOptions = angularJson.projects.site.architect.build.options;
            expect(buildOptions.styles).toEqual([
                'src/styles.scss',
                '../../src/styles/app.less',
                '../../node_modules/@my-org/ui/styles/index.less',
            ]);
            expect(buildOptions.inlineStyleLanguage).toBe('less');
        });

        it('should throw when build.styles or build.inlineStyleLanguage is invalid', async () => {
            updateContextConfig(context, {
                build: {
                    styles: ['src/styles/missing.less'],
                },
            });
            await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
                'build style(src/styles/missing.less) does not exist',
            );

            updateContextConfig(context, {
                build: {
                    styles: ['src/styles/app.styl'],
                },
            });
            await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
                'build style(src/styles/app.styl) must end with .css, .scss, .sass, or .less',
            );

            updateContextConfig(context, {
                build: {
                    inlineStyleLanguage: 'stylus' as any,
                },
            });
            await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
                'build.inlineStyleLanguage must be css, scss, sass, less, current is stylus',
            );
        });

        it('should throw helpful error when less is configured but less package is not installed', async () => {
            await writeFilesToHost(context.host, {
                [`${PUBLIC_PATH}/styles.less`]: `@primary: #348fe4;`,
            });

            await expectAsync(context.hooks.beforeRun.promise()).toBeRejectedWithError(
                'Less stylesheets are configured, but the "less" package is not installed. Please install it first (e.g. npm install -D less).',
            );
        });

        it('should support local theme with less styles when less package is installed', async () => {
            await writeFilesToHost(context.host, {
                [`${DEFAULT_TEST_ROOT_PATH}/node_modules/less/package.json`]: `{"name": "less", "version": "4.2.0"}`,
                [`${DEFAULT_TEST_ROOT_PATH}/my-less-theme/index.ts`]: `
                    export default {
                        name: 'my-less-theme',
                        extends: 'default',
                    };
                `,
                [`${DEFAULT_TEST_ROOT_PATH}/my-less-theme/styles.less`]: `@brand: #ff6600; body { color: @brand; }`,
            });
            updateContextConfig(context, { theme: './my-less-theme' });

            await context.hooks.beforeRun.promise();

            const angularJson = parseJsonc(await context.host.readFile(`${DEFAULT_SITE_PATH}/angular.json`));
            expect(angularJson.projects.site.architect.build.options.styles).toEqual([
                'src/styles.scss',
                '../../my-less-theme/styles.less',
            ]);
        });
    });
});
