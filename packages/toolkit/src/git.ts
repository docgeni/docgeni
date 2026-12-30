import * as shell from './shell';
import { execFile } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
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

export interface GitContributor {
    /** Git author name */
    name: string;
    /** Git author email, used at build time to resolve a GitHub login */
    email?: string;
    /** GitHub login resolved from a noreply commit email, when available */
    login?: string;
}

export interface GitFileInfo {
    /** Last commit timestamp of the file in milliseconds */
    lastUpdatedTime?: number;
    contributors?: GitContributor[];
}

const GITHUB_NOREPLY_EMAIL = /^(?:\d+\+)?([^@]+)@users\.noreply\.github\.com$/i;

export function githubLoginFromEmail(email: string | undefined): string | undefined {
    const match = email ? GITHUB_NOREPLY_EMAIL.exec(email.trim()) : null;
    return match?.[1];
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
    const relativePath = path.relative(baseDir, target).replace(/\\/g, '/');
    const indexed = historyIndexes.get(path.resolve(baseDir))?.get(relativePath);
    if (indexed) {
        return indexed;
    }
    const pathspec = `:(literal)${relativePath}`;
    try {
        const result = shell.spawnSync('git', ['log', '--pretty=format:%at%x09%an%x09%ae', '--', pathspec], {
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
        const info: GitFileInfo = {};
        for (const line of lines) {
            appendCommit(info, line);
        }
        return info;
    } catch {
        return {};
    }
}

function appendCommit(info: GitFileInfo, line: string) {
    const [timestamp, name = '', email = ''] = line.split('\t');
    const parsedTimestamp = parseInt(timestamp, 10);
    if (info.lastUpdatedTime === undefined && !Number.isNaN(parsedTimestamp)) {
        info.lastUpdatedTime = parsedTimestamp * 1000;
    }
    const author = name.trim();
    if (!author) {
        return;
    }
    const contributors = (info.contributors ??= []);
    const authorEmail = email.trim();
    const login = githubLoginFromEmail(authorEmail);
    const existing = contributors.find((item) => item.name === author);
    if (!existing) {
        contributors.push({
            name: author,
            ...(authorEmail ? { email: authorEmail } : {}),
            ...(login ? { login } : {}),
        });
    } else {
        if (!existing.email && authorEmail) {
            existing.email = authorEmail;
        }
        if (!existing.login && login) {
            existing.login = login;
        }
    }
}

const HISTORY_CACHE_VERSION = 2;
const COMMIT_MARKER = '\x1e';

interface GitHistoryCache {
    version: number;
    head: string;
    scopes: string[];
    files: Record<string, GitFileInfo>;
}

class GitHistoryIndex {
    constructor(
        private scopes: string[],
        private files: Map<string, GitFileInfo>,
    ) {}

    /** Returns undefined when the path is outside the indexed scopes. */
    get(relativePath: string): GitFileInfo | undefined {
        if (!isIndexedFile(relativePath)) {
            return undefined;
        }
        const inScope = this.scopes.some((scope) => scope === '' || relativePath === scope || relativePath.startsWith(`${scope}/`));
        if (!inScope) {
            return undefined;
        }
        const info = this.files.get(relativePath);
        if (!info) {
            return {};
        }
        // Callers mutate contributors (for example to fill in GitHub logins), so hand out copies.
        return {
            ...info,
            ...(info.contributors ? { contributors: info.contributors.map((item) => ({ ...item })) } : {}),
        };
    }

    contributors(): GitContributor[] {
        const result = new Map<string, GitContributor>();
        for (const info of this.files.values()) {
            for (const contributor of info.contributors || []) {
                const key = contributor.email || contributor.name;
                if (!result.has(key)) {
                    result.set(key, { ...contributor });
                }
            }
        }
        return Array.from(result.values());
    }
}

/** Returns the distinct contributors of the preloaded history index. */
export function indexedContributors(cwd: string): GitContributor[] {
    return historyIndexes.get(path.resolve(cwd))?.contributors() || [];
}

const historyIndexes = new Map<string, GitHistoryIndex>();

function isIndexedFile(filePath: string) {
    return filePath.endsWith('.md');
}

function runGit(args: string[], cwd: string): Promise<string | undefined> {
    return new Promise((resolve) => {
        try {
            execFile('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true }, (error, stdout) => {
                resolve(error ? undefined : stdout);
            });
        } catch {
            resolve(undefined);
        }
    });
}

function normalizeScopes(baseDir: string, scopes: string[]): string[] {
    const result = new Set<string>();
    for (const scope of scopes) {
        const relativePath = path.relative(baseDir, path.resolve(baseDir, scope)).replace(/\\/g, '/');
        if (relativePath === '..' || relativePath.startsWith('../') || path.isAbsolute(relativePath)) {
            continue;
        }
        result.add(relativePath);
    }
    if (result.has('')) {
        return [''];
    }
    const sorted = Array.from(result).sort();
    return sorted.filter((scope) => !sorted.some((other) => other !== scope && scope.startsWith(`${other}/`)));
}

function parseHistory(output: string): Map<string, GitFileInfo> {
    const files = new Map<string, GitFileInfo>();
    let commit: string | undefined;
    let firstFile = false;
    for (const token of output.split('\0')) {
        if (!token) {
            continue;
        }
        if (token.startsWith(COMMIT_MARKER)) {
            commit = token.slice(COMMIT_MARKER.length);
            firstFile = true;
            continue;
        }
        const filePath = firstFile && token.startsWith('\n') ? token.slice(1) : token;
        firstFile = false;
        if (commit === undefined || !isIndexedFile(filePath)) {
            continue;
        }
        let info = files.get(filePath);
        if (!info) {
            info = {};
            files.set(filePath, info);
        }
        appendCommit(info, commit);
    }
    return files;
}

export interface PreloadFileInfoOptions {
    /** Directories (relative to cwd or absolute) whose Markdown files are indexed. */
    scopes: string[];
    /** Optional JSON file used to reuse the index while HEAD stays the same. */
    cacheFile?: string;
}

/**
 * Load the Git history of all Markdown files under `scopes` with a single `git log`,
 * so later `fileInfo` calls for those files do not spawn a process each.
 * Failures leave `fileInfo` on its per-file lookup.
 */
export async function preloadFileInfo(cwd: string, options: PreloadFileInfoOptions): Promise<void> {
    const baseDir = path.resolve(cwd);
    historyIndexes.delete(baseDir);
    if (!existsSync(baseDir)) {
        return;
    }
    const scopes = normalizeScopes(baseDir, options.scopes);
    if (!scopes.length) {
        return;
    }
    const revision = await runGit(['rev-parse', 'HEAD', '--is-shallow-repository'], baseDir);
    if (!revision) {
        return;
    }
    const head = revision.trim().replace(/\s+/g, ':');

    if (options.cacheFile) {
        try {
            const cache = JSON.parse(readFileSync(options.cacheFile, 'utf8')) as GitHistoryCache;
            if (cache.version === HISTORY_CACHE_VERSION && cache.head === head && cache.scopes.join('\0') === scopes.join('\0')) {
                historyIndexes.set(baseDir, new GitHistoryIndex(scopes, new Map(Object.entries(cache.files))));
                return;
            }
        } catch {
            // Missing or unreadable cache: rebuild below.
        }
    }

    const pathspecs = scopes.map((scope) => (scope ? `:(literal)${scope}` : '.'));
    const output = await runGit(
        [
            '-c',
            'log.showSignature=false',
            'log',
            '-z',
            '--relative',
            '--no-renames',
            '--format=%x1e%at%x09%an%x09%ae',
            // Combined diff lists files changed by a merge commit (for example a
            // conflict resolution). Plain --name-only omits those files, so the
            // index would drop the merge author and could roll lastUpdatedTime back.
            '--cc',
            '--name-only',
            '--',
            ...pathspecs,
        ],
        baseDir,
    );
    if (output === undefined) {
        return;
    }
    const files = parseHistory(output);
    historyIndexes.set(baseDir, new GitHistoryIndex(scopes, files));

    if (options.cacheFile) {
        try {
            const cache: GitHistoryCache = { version: HISTORY_CACHE_VERSION, head, scopes, files: Object.fromEntries(files) };
            mkdirSync(path.dirname(options.cacheFile), { recursive: true });
            writeFileSync(options.cacheFile, JSON.stringify(cache));
        } catch {
            // The disk cache is best effort.
        }
    }
}

export function clearFileInfoIndex(cwd?: string) {
    if (cwd) {
        historyIndexes.delete(path.resolve(cwd));
    } else {
        historyIndexes.clear();
    }
}
