import { toolkit } from '@docgeni/toolkit';
import { existsSync } from 'fs';
import * as path from 'path';
import { DocgeniContext } from './docgeni.interface';
import { ResolveGithubContributorLoginOptions } from './github-contributor-login';

/** Returns a file inside `node_modules/.cache/docgeni`, or undefined when the project has no `node_modules`. */
export function getBuildCacheFile(cwd: string, fileName: string): string | undefined {
    if (!cwd) {
        return undefined;
    }
    const nodeModules = path.join(toolkit.path.getSystemPath(cwd), 'node_modules');
    if (!existsSync(nodeModules)) {
        return undefined;
    }
    return path.join(nodeModules, '.cache', 'docgeni', fileName);
}

export function getGithubContributorLoginOptions(docgeni: DocgeniContext): ResolveGithubContributorLoginOptions {
    return {
        offline: !!docgeni.watch,
        cacheFile: getBuildCacheFile(docgeni.paths?.cwd, 'github-logins.json'),
    };
}
