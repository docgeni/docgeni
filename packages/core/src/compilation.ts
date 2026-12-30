import { toolkit } from '@docgeni/toolkit';
import { SyncHook } from 'tapable';
import { DocgeniContext } from './docgeni.interface';
import { getBuildCacheFile, getGithubContributorLoginOptions } from './build-cache';
import { resolveGithubContributorLogins } from './github-contributor-login';
import { CompilationResult, CompilationIncrement, DocgeniCompilation, EmitFile, EmitFiles } from './types';

export class DocgeniCompilationImpl implements DocgeniCompilation {
    private emits: CompilationResult;

    private preparedEmitFiles: EmitFiles = {};

    public finished = false;
    private contentReadyCalled = false;

    public hooks = {
        docBuild: this.docgeni.hooks.docBuild,
        docBuildSucceed: this.docgeni.hooks.docBuildSucceed,
        docsBuild: this.docgeni.hooks.docsBuild,
        docsBuildSucceed: this.docgeni.hooks.docsBuildSucceed,
        componentBuild: this.docgeni.hooks.componentBuild,
        componentBuildSucceed: this.docgeni.hooks.componentBuildSucceed,
        libraryBuild: this.docgeni.hooks.libraryBuild,
        libraryBuildSucceed: this.docgeni.hooks.libraryBuildSucceed,
        buildSucceed: new SyncHook(),
        emitFileSucceed: new SyncHook<EmitFile>(),
        emitFilesSucceed: new SyncHook<EmitFiles>(),
        seal: new SyncHook(),
        finish: new SyncHook(),
    };

    public increment: CompilationIncrement;

    constructor(
        private docgeni: DocgeniContext,
        increment?: CompilationIncrement,
    ) {
        this.increment = increment;
    }

    async run() {
        this.contentReadyCalled = false;
        this.preparedEmitFiles = {};
        this.emits = {
            docs: [],
            components: [],
            componentFiles: {},
            files: {},
        };
        try {
            if (this.increment) {
                const hasLibraryIncrement = !!(this.increment.libraryBuilder && this.increment.libraryComponents);
                const hasDocIncrement = !!this.increment.docs;
                if (hasLibraryIncrement) {
                    await this.increment.libraryBuilder!.build(this.increment.libraryComponents!);
                    this.docgeni.librariesBuilder.resetEmitted();
                    this.emits.components = this.increment.libraryComponents;
                }
                if (hasDocIncrement) {
                    await this.docgeni.docsBuilder.build(this.increment.docs);
                    this.emits.docs = this.increment.docs;
                }
                if (this.increment.openapi && this.docgeni.openApiBuilder) {
                    await this.docgeni.openApiBuilder.run();
                }
                await this.docgeni.navsBuilder.build();
                if (hasDocIncrement) {
                    await this.docgeni.docsBuilder.emit();
                }
                if (hasLibraryIncrement) {
                    this.emits.componentFiles = await this.docgeni.librariesBuilder.emit();
                }
                await this.emitNavigation();
            } else {
                const gitHistory = this.preloadGitHistory();
                await this.docgeni.docsBuilder.initialize();
                await this.docgeni.librariesBuilder.initialize();
                await gitHistory;

                await this.docgeni.docsBuilder.build();
                await this.docgeni.librariesBuilder.build();

                if (this.docgeni.openApiBuilder) {
                    await this.docgeni.openApiBuilder.run();
                }
                await this.docgeni.navsBuilder.build();

                await this.docgeni.docsBuilder.emit();
                this.emits.componentFiles = await this.docgeni.librariesBuilder.emit();
                await this.emitNavigation();

                this.emits.components = [];
                this.docgeni.librariesBuilder.libraries.forEach((libraryBuilder) => {
                    this.emits.components.push(...libraryBuilder.components.values());
                });
                this.emits.docs = this.docgeni.docsBuilder.getDocs();

                this.docgeni.docsBuilder.watch();
            }
            this.hooks.buildSucceed.call();
            for (const path in this.preparedEmitFiles) {
                const file = this.preparedEmitFiles[path];
                await this.docgeni.host.writeFile(path, toolkit.utils.isString(file) ? file : (file as EmitFile).content);
            }
            // Generated site modules, navigation files and routes are now on disk. Angular build/serve
            // can start while deferred content work (search index) continues in parallel.
            this.contentReadyCalled = true;
            this.docgeni.hooks.contentReady.call();
            if (typeof this.docgeni.navsBuilder.emitSearchIndex === 'function') {
                await this.docgeni.navsBuilder.emitSearchIndex();
            }
        } catch (error) {
            const shouldRethrow = !this.docgeni.watch || !this.increment;
            if (shouldRethrow && this.contentReadyCalled) {
                try {
                    await this.docgeni.hooks.contentReadyFailed.promise();
                } catch {
                    // Preserve the original compilation error when cleanup hooks fail.
                }
            }
            this.docgeni.logger.error(error);
            // Keep the dev server alive when a watch-mode incremental compilation fails.
            // Initial builds and non-watch builds (CI) still fail fast.
            if (shouldRethrow) {
                throw error;
            }
        } finally {
            await this.seal();
            this.hooks.finish.call();
            this.finished = true;
        }
    }

    private async emitNavigation() {
        const navsBuilder = this.docgeni.navsBuilder as any;
        if (typeof navsBuilder.emitNavigation === 'function') {
            await navsBuilder.emitNavigation();
            navsBuilder.notifyNavsEmitSucceed?.();
            return;
        }
        await navsBuilder.emit();
    }

    private async preloadGitHistory() {
        const { paths, config } = this.docgeni;
        if (!paths?.cwd) {
            return;
        }
        const scopes = [paths.absDocsPath, ...toolkit.utils.coerceArray(config.libs || config.lib || []).map((lib) => lib?.rootDir)]
            .filter((scope): scope is string => !!scope)
            .map((scope) => toolkit.path.getSystemPath(paths.getAbsPath(scope)));
        try {
            await toolkit.git.preloadFileInfo(paths.cwd, {
                scopes,
                cacheFile: getBuildCacheFile(paths.cwd, 'git-history.json'),
            });
        } catch {
            // Fall back to per-file Git lookups.
            return;
        }
        // Resolve GitHub logins in the background while docs and libraries are built.
        // NavsBuilder waits for this lookup before filling in contributors.
        const loginOptions = getGithubContributorLoginOptions(this.docgeni);
        if (config.repoUrl && !loginOptions.offline) {
            resolveGithubContributorLogins(config.repoUrl, toolkit.git.indexedContributors(paths.cwd), loginOptions).catch(() => {});
        }
    }

    async seal() {
        this.hooks.seal.call();
    }

    getResult() {
        return this.emits;
    }

    addEmitFiles(path: string, content: string | EmitFile): void;
    addEmitFiles(files: EmitFiles): void;
    addEmitFiles(path: string | EmitFiles, content?: string | EmitFile): void {
        if (toolkit.utils.isString(path)) {
            if (content !== undefined) {
                this.preparedEmitFiles[path as string] = content;
            }
        } else {
            Object.assign(this.preparedEmitFiles, path);
        }
    }
}
