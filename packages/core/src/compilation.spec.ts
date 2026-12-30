import { createTestDocgeniContext } from './testing';
import { toolkit } from '@docgeni/toolkit';
import { DocgeniCompilationImpl } from './compilation';

describe('#compilation', () => {
    it('should keep watch mode alive when incremental compilation fails', async () => {
        const context = createTestDocgeniContext({ watch: true });
        const error = new Error('incremental compile failed');
        spyOn(context.docsBuilder, 'build').and.returnValue(Promise.reject(error));
        const logSpy = spyOn(context.logger, 'error');
        const compilation = new DocgeniCompilationImpl(context, { docs: [] });
        await expectAsync(compilation.run()).toBeResolved();
        expect(logSpy).toHaveBeenCalledWith(error);
    });

    it('should rethrow incremental compilation errors when not watching', async () => {
        const context = createTestDocgeniContext({ watch: false });
        const error = new Error('incremental compile failed');
        spyOn(context.docsBuilder, 'build').and.returnValue(Promise.reject(error));
        spyOn(context.logger, 'error');
        const compilation = new DocgeniCompilationImpl(context, { docs: [] });
        await expectAsync(compilation.run()).toBeRejectedWithError('incremental compile failed');
    });

    it('should rethrow initial build errors even in watch mode', async () => {
        const context = createTestDocgeniContext({ watch: true });
        const error = new Error('initial compile failed');
        spyOn(context.docsBuilder, 'initialize').and.returnValue(Promise.reject(error));
        spyOn(context.logger, 'error');
        const compilation = new DocgeniCompilationImpl(context);
        await expectAsync(compilation.run()).toBeRejectedWithError('initial compile failed');
    });

    it('should fire contentReady before deferred search index emission and wait for deferred work', async () => {
        const context = createTestDocgeniContext({ watch: false });
        const order: string[] = [];
        let resolveSearchIndex: (() => void) | undefined;
        const searchIndexPromise = new Promise<void>((resolve) => {
            resolveSearchIndex = resolve;
        });
        spyOn(context.docsBuilder, 'initialize').and.returnValue(Promise.resolve());
        spyOn(context.docsBuilder, 'build').and.returnValue(Promise.resolve());
        spyOn(context.docsBuilder, 'emit').and.returnValue(Promise.resolve({}));
        spyOn(context.docsBuilder, 'watch').and.returnValue(undefined);
        spyOn(context.librariesBuilder, 'initialize').and.returnValue(Promise.resolve());
        spyOn(context.librariesBuilder, 'build').and.returnValue(Promise.resolve());
        spyOn(context.librariesBuilder, 'emit').and.returnValue(Promise.resolve({}));
        const navsBuilder = {
            build: jasmine.createSpy('build').and.returnValue(Promise.resolve()),
            emitNavigation: jasmine.createSpy('emitNavigation').and.callFake(async () => {
                order.push('emitNavigation');
                await context.host.writeFile(toolkit.path.resolve(context.paths.absSiteContentPath, 'navigations.json'), '{}');
            }),
            notifyNavsEmitSucceed: jasmine.createSpy('notifyNavsEmitSucceed'),
            emitSearchIndex: jasmine.createSpy('emitSearchIndex').and.callFake(async () => {
                order.push('emitSearchIndex:start');
                await searchIndexPromise;
                await context.host.writeFile(
                    toolkit.path.resolve(context.paths.absSiteAssetsContentPath, 'search-index-en-us.json'),
                    '{"entries":[]}',
                );
                order.push('emitSearchIndex:end');
            }),
        };
        (context as any).navsBuilder = navsBuilder;
        context.hooks.contentReady.tap('test', () => {
            order.push('contentReady');
        });
        const compilation = new DocgeniCompilationImpl(context);
        const runPromise = compilation.run();
        await toolkit.utils.wait(50);
        expect(order).toEqual(['emitNavigation', 'contentReady', 'emitSearchIndex:start']);
        expect(await context.host.exists(toolkit.path.resolve(context.paths.absSiteContentPath, 'navigations.json'))).toBeTrue();
        expect(compilation.finished).toBeFalse();
        resolveSearchIndex!();
        await runPromise;
        expect(order).toEqual(['emitNavigation', 'contentReady', 'emitSearchIndex:start', 'emitSearchIndex:end']);
        expect(compilation.finished).toBeTrue();
        expect(
            await context.host.exists(toolkit.path.resolve(context.paths.absSiteAssetsContentPath, 'search-index-en-us.json')),
        ).toBeTrue();
        expect(await context.host.readFile(toolkit.path.resolve(context.paths.absSiteContentPath, 'navigations.json'))).toEqual('{}');
    });

    it('should invoke contentReadyFailed and preserve the original error when deferred work fails', async () => {
        const context = createTestDocgeniContext({ watch: false });
        const order: string[] = [];
        const originalError = new Error('search index failed');
        spyOn(context.docsBuilder, 'initialize').and.returnValue(Promise.resolve());
        spyOn(context.docsBuilder, 'build').and.returnValue(Promise.resolve());
        spyOn(context.docsBuilder, 'emit').and.returnValue(Promise.resolve({}));
        spyOn(context.docsBuilder, 'watch').and.returnValue(undefined);
        spyOn(context.librariesBuilder, 'initialize').and.returnValue(Promise.resolve());
        spyOn(context.librariesBuilder, 'build').and.returnValue(Promise.resolve());
        spyOn(context.librariesBuilder, 'emit').and.returnValue(Promise.resolve({}));
        spyOn(context.logger, 'error');
        const navsBuilder = {
            build: jasmine.createSpy('build').and.returnValue(Promise.resolve()),
            emitNavigation: jasmine.createSpy('emitNavigation').and.callFake(async () => {
                order.push('emitNavigation');
            }),
            notifyNavsEmitSucceed: jasmine.createSpy('notifyNavsEmitSucceed'),
            emitSearchIndex: jasmine.createSpy('emitSearchIndex').and.callFake(async () => {
                order.push('emitSearchIndex');
                throw originalError;
            }),
        };
        (context as any).navsBuilder = navsBuilder;
        context.hooks.contentReady.tap('test', () => order.push('contentReady'));
        context.hooks.contentReadyFailed.tapPromise('test', async () => {
            order.push('contentReadyFailed:start');
            await toolkit.utils.wait(10);
            order.push('contentReadyFailed:end');
        });
        const compilation = new DocgeniCompilationImpl(context);
        let thrown: Error | undefined;
        try {
            await compilation.run();
        } catch (error) {
            thrown = error as Error;
        }
        expect(thrown).toBe(originalError);
        expect(order).toEqual(['emitNavigation', 'contentReady', 'emitSearchIndex', 'contentReadyFailed:start', 'contentReadyFailed:end']);
    });

    it('should rebuild openapi artifacts during incremental compilation', async () => {
        const context = createTestDocgeniContext({ watch: true });
        const openApiRunSpy = spyOn(context.openApiBuilder!, 'run').and.returnValue(Promise.resolve());
        const navsBuilder = {
            build: () => Promise.resolve(),
            emit: () => Promise.resolve(),
        };
        (context as any).navsBuilder = navsBuilder;
        const buildSpy = spyOn(navsBuilder, 'build');
        const emitSpy = spyOn(navsBuilder, 'emit');
        const compilation = new DocgeniCompilationImpl(context, { openapi: true, changes: [] });
        await expectAsync(compilation.run()).toBeResolved();
        expect(openApiRunSpy).toHaveBeenCalled();
        expect(buildSpy).toHaveBeenCalled();
        expect(emitSpy).toHaveBeenCalled();
    });
});
