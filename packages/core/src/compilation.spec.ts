import { createTestDocgeniContext } from './testing';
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
