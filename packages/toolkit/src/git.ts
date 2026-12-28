import * as shell from './shell';
import { existsSync } from 'fs';
import * as path from 'path';

export function lastUpdatedTime(filePath: string): number {
    const result = shell.spawnSync(`git`, ['log', '--pretty=format:"%at"', '-n', '1', filePath], { stdio: 'pipe' }).stdout;
    return result.length ? parseInt(JSON.parse(result.toString()), 10) : undefined;
}

export function contributors(filePath: string | string[]): string[] {
    filePath = typeof filePath === 'string' ? [filePath] : filePath;
    const result = shell.spawnSync('git', ['log', `--pretty=format:"%an"`, ...filePath], { stdio: 'pipe' }).stdout;
    return result.length
        ? Array.from(
              new Set(
                  result
                      .toString()
                      .split('\n')
                      .filter((item) => item)
                      .map((item) => JSON.parse(item)),
              ),
          )
        : [];
}

export interface GitFileInfo {
    /** Last commit timestamp of the file in milliseconds */
    lastUpdatedTime?: number;
    contributors?: string[];
}

/**
 * Read the last commit time and contributor names of a file from local Git history.
 * Returns an empty object when the file is not tracked by Git or Git is unavailable.
 */
export function fileInfo(filePath: string, cwd?: string): GitFileInfo {
    const baseDir = cwd || process.cwd();
    const target = path.resolve(baseDir, filePath);
    if (!existsSync(target)) {
        return {};
    }
    // Git pathspecs use forward slashes; pass a path relative to cwd so it works on Windows too.
    // `:(literal)` disables glob matching for file names containing `[`, `*` or `?`.
    const pathspec = `:(literal)${path.relative(baseDir, target).replace(/\\/g, '/')}`;
    try {
        const result = shell.spawnSync('git', ['log', '--pretty=format:%at%x09%an', '--', pathspec], {
            cwd,
            stdio: 'pipe',
        });
        if (result.error || (typeof result.status === 'number' && result.status !== 0)) {
            return {};
        }
        const stdout = result.stdout ? result.stdout.toString() : '';
        const lines = stdout.split('\n').filter((line) => line.trim());
        if (!lines.length) {
            return {};
        }
        let lastUpdatedTime: number | undefined;
        const contributors: string[] = [];
        for (const line of lines) {
            const [timestamp, ...authorParts] = line.split('\t');
            const parsedTimestamp = parseInt(timestamp, 10);
            if (lastUpdatedTime === undefined && !Number.isNaN(parsedTimestamp)) {
                lastUpdatedTime = parsedTimestamp * 1000;
            }
            const author = authorParts.join('\t').trim();
            if (author && !contributors.includes(author)) {
                contributors.push(author);
            }
        }
        return {
            ...(lastUpdatedTime !== undefined ? { lastUpdatedTime } : {}),
            ...(contributors.length ? { contributors } : {}),
        };
    } catch {
        return {};
    }
}
