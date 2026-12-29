import { toolkit } from '@docgeni/toolkit';
import * as path from 'path';
import { DocgeniContext } from './docgeni.interface';
import { ValidationError } from './errors';
import { DEFAULT_CONFIG } from './defaults';
import { DocgeniBuildHookContext, DocgeniBuildHooks } from './interfaces';

const HOOK_NAMES = ['beforeBuild', 'afterBuild'] as const;

type BuildHookName = (typeof HOOK_NAMES)[number];

function toAbsPath(value: string) {
    return path.resolve(toolkit.path.getSystemPath(value));
}

export function verifyBuildHooks(hooks: DocgeniBuildHooks | undefined) {
    if (hooks === undefined) {
        return;
    }
    if (hooks === null || typeof hooks !== 'object' || Array.isArray(hooks)) {
        throw new ValidationError(`hooks must be an object, current is ${String(hooks)}`);
    }
    for (const name of Object.keys(hooks)) {
        if (!HOOK_NAMES.includes(name as BuildHookName)) {
            throw new ValidationError(`hooks.${name} is not supported, available hooks are ${HOOK_NAMES.join(', ')}`);
        }
    }
    for (const name of HOOK_NAMES) {
        if (hooks[name] !== undefined && typeof hooks[name] !== 'function') {
            throw new ValidationError(`hooks.${name} must be a function, current is ${typeof hooks[name]}`);
        }
    }
}

function createBuildHookContext(docgeni: DocgeniContext): DocgeniBuildHookContext {
    const { config, paths } = docgeni;
    return {
        config,
        cwd: toAbsPath(paths.cwd),
        docsDir: toAbsPath(paths.absDocsPath),
        siteDir: toAbsPath(paths.absSitePath || paths.getAbsPath(config.siteDir || DEFAULT_CONFIG.siteDir)),
        outputDir: toAbsPath(paths.absOutputPath),
        watch: !!docgeni.watch,
    };
}

export async function runBuildHook(docgeni: DocgeniContext, name: BuildHookName) {
    const hooks = docgeni.config.hooks;
    const hook = hooks?.[name];
    if (!hook) {
        return;
    }
    try {
        await hook.call(hooks, createBuildHookContext(docgeni));
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        const wrapped = new Error(`[docgeni] hooks.${name} failed: ${reason}`) as Error & { cause?: unknown };
        wrapped.cause = error;
        throw wrapped;
    }
}
