import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Docgeni } from './docgeni';
import { DocgeniBuildHookContext, DocgeniBuildHooks, DocgeniConfig } from './interfaces';
import { ValidationError } from './errors';

const delay = (ms = 10) => new Promise((resolve) => setTimeout(resolve, ms));

describe('#build-hooks', () => {
    let cwd: string;

    beforeEach(() => {
        cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-hooks-')));
        fs.mkdirSync(path.join(cwd, 'docs'));
        fs.writeFileSync(path.join(cwd, 'docs/intro.md'), '# Intro');
    });

    afterEach(() => {
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    const create = (hooks: DocgeniBuildHooks, watch = false, config: Partial<DocgeniConfig> = {}) =>
        new Docgeni({
            cwd,
            watch,
            config: { hooks, skipSite: true, ...config } as DocgeniConfig,
        });

    it('should run hooks in order around validation, cleanup and the site build', async () => {
        const calls: string[] = [];
        const docgeni = create({
            beforeBuild: async () => {
                await delay();
                calls.push('beforeBuild');
            },
            afterBuild: async () => {
                await delay();
                calls.push('afterBuild');
            },
        });
        const verify = docgeni.verifyConfig.bind(docgeni);
        spyOn(docgeni, 'verifyConfig').and.callFake(async () => {
            await verify();
            calls.push('verifyConfig');
        });
        const internal = docgeni as any;
        const clear = internal.clearAndEnsureDirs.bind(docgeni);
        spyOn(internal, 'clearAndEnsureDirs').and.callFake(async () => {
            calls.push('clear');
            await clear();
        });
        docgeni.hooks.done.tapPromise('test', async () => {
            await delay();
            calls.push('done');
        });

        await docgeni.run();
        expect(calls).toEqual(['verifyConfig', 'beforeBuild', 'clear', 'done', 'afterBuild']);
    });

    it('should provide the normalized config and absolute paths', async () => {
        const contexts: DocgeniBuildHookContext[] = [];
        const docgeni = create({
            beforeBuild: (context) => {
                contexts.push(context);
            },
            afterBuild: (context) => {
                contexts.push(context);
            },
        });
        await docgeni.run();
        expect(contexts.length).toBe(2);
        for (const context of contexts) {
            expect(context.config).toBe(docgeni.config);
            expect(context).toEqual(
                jasmine.objectContaining({
                    cwd,
                    docsDir: path.join(cwd, 'docs'),
                    siteDir: path.join(cwd, '.docgeni/site'),
                    outputDir: path.join(cwd, 'dist/docgeni-site'),
                    watch: false,
                }),
            );
        }
    });

    it('should only run beforeBuild once in watch mode', async () => {
        const beforeBuild = jasmine.createSpy('beforeBuild');
        const afterBuild = jasmine.createSpy('afterBuild');
        const docgeni = create({ beforeBuild, afterBuild }, true);
        spyOn(docgeni.docsBuilder, 'watch');
        await docgeni.run();
        await docgeni.compile({ docs: docgeni.docsBuilder.getDocs(), changes: [] });

        expect(beforeBuild).toHaveBeenCalledTimes(1);
        expect(beforeBuild.calls.first().args[0].watch).toBe(true);
        expect(afterBuild).not.toHaveBeenCalled();
    });

    it('should not run beforeBuild when config validation fails', async () => {
        const beforeBuild = jasmine.createSpy('beforeBuild');
        const docgeni = create({ beforeBuild }, false, { defaultLocale: 'xx', locales: [{ key: 'en-us', name: 'EN' }] });
        spyOn(docgeni.logger, 'error');
        const exit = spyOn(process, 'exit').and.stub();
        await docgeni.run();
        expect(exit).toHaveBeenCalledWith(1);
        expect(beforeBuild).not.toHaveBeenCalled();
    });

    it('should fail the build and keep the error when a hook throws', async () => {
        const syncError = new ValidationError('sync failure');
        const afterBuild = jasmine.createSpy('afterBuild');
        const first = create({
            beforeBuild: () => {
                throw syncError;
            },
            afterBuild,
        });
        await expectAsync(first.run()).toBeRejectedWith(
            jasmine.objectContaining({ message: '[docgeni] hooks.beforeBuild failed: sync failure', cause: syncError }),
        );
        expect(afterBuild).not.toHaveBeenCalled();

        const asyncError = new Error('async failure');
        const second = create({
            afterBuild: async () => {
                await delay();
                throw asyncError;
            },
        });
        await expectAsync(second.run()).toBeRejectedWith(
            jasmine.objectContaining({ message: '[docgeni] hooks.afterBuild failed: async failure', cause: asyncError }),
        );
    });

    it('should reject invalid hooks', async () => {
        await expectAsync(create({ beforeBuild: 'x' } as any).verifyConfig()).toBeRejectedWithError(
            ValidationError,
            /hooks.beforeBuild must be a function/,
        );
        await expectAsync(create({ beforeBuid: () => undefined } as any).verifyConfig()).toBeRejectedWithError(
            ValidationError,
            /hooks.beforeBuid is not supported/,
        );
    });
});
