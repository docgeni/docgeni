import { DocsBuilder } from './builders/docs-builder';
import type { OpenApiBuilder } from './openapi/builder';
import { DocgeniConfig, DocItem } from './interfaces';
import { AsyncSeriesHook, SyncHook } from 'tapable';
import { Print, fs } from '@docgeni/toolkit';
import { DocgeniPaths } from './docgeni-paths';
import { DocSourceFile, LibrariesBuilder, NavsBuilder } from './builders';
import { CompilationIncrement, DocgeniCompilation, LibraryBuilder, LibraryComponent } from './types';
import { virtualFs } from '@angular-devkit/core';
import type { ResolvedDocgeniTheme } from './theme-resolver';

export interface DocgeniHooks {
    beforeRun: AsyncSeriesHook;
    run: AsyncSeriesHook;
    done: AsyncSeriesHook;
    /** Fired after generated site files and routes are ready, before deferred content tasks finish */
    contentReady: SyncHook;
    /** Fired when a fatal compilation error happens after contentReady; plugins should stop started processes */
    contentReadyFailed: AsyncSeriesHook;
    /** Fired after search index files finished emitting */
    searchIndexEmitSucceed: SyncHook;
    docBuild: SyncHook<DocSourceFile>;
    docBuildSucceed: SyncHook<DocSourceFile>;
    docsBuild: SyncHook<DocsBuilder, DocSourceFile[]>;
    docsBuildSucceed: SyncHook<DocsBuilder, DocSourceFile[]>;
    componentBuild: SyncHook<LibraryComponent>;
    componentBuildSucceed: SyncHook<LibraryComponent>;
    libraryBuild: SyncHook<LibraryBuilder, LibraryComponent[]>;
    libraryBuildSucceed: SyncHook<LibraryBuilder, LibraryComponent[]>;
    navsEmitSucceed: SyncHook<NavsBuilder, Record<string, DocItem[]>>;
    compilation: SyncHook<DocgeniCompilation, CompilationIncrement>;
    emit: SyncHook<unknown>;
}
export interface DocgeniContext {
    readonly version: string;
    readonly watch: boolean;
    /** Component/example selectors passed by `docgeni serve --only` */
    readonly only?: string[];
    readonly config: DocgeniConfig;
    resolvedTheme?: ResolvedDocgeniTheme;
    readonly paths: DocgeniPaths;
    readonly hooks: DocgeniHooks;
    readonly logger: Print;
    enableIvy: boolean;
    readonly librariesBuilder: LibrariesBuilder;
    readonly docsBuilder: DocsBuilder;
    readonly navsBuilder: NavsBuilder;
    readonly openApiBuilder?: OpenApiBuilder;
    readonly fs: virtualFs.Host;
    readonly host: fs.DocgeniFsHost;
    compile(increment?: CompilationIncrement): Promise<void>;
}

export interface DocgeniOptions {
    cwd?: string;
    watch?: boolean;
    presets?: string[];
    plugins?: string[];
    config?: DocgeniConfig;
    /** Component/example selectors passed by `docgeni serve --only` */
    only?: string[];
    host?: fs.DocgeniFsHost;
    version?: string;
    progress?: boolean;
}
