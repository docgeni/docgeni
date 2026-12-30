import { toolkit } from '@docgeni/toolkit';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import * as path from 'path';

export interface GithubContributorIdentity {
    name: string;
    email?: string;
    login?: string;
}

export interface ResolveGithubContributorLoginOptions {
    fetchImpl?: typeof fetch;
    enabled?: boolean;
    /** Only use cached logins and never contact GitHub. */
    offline?: boolean;
    /** JSON file that persists resolved logins across builds. */
    cacheFile?: string;
    /** Total time budget in milliseconds for GitHub requests of one repository. */
    budget?: number;
}

interface GithubRepo {
    owner: string;
    repo: string;
}

interface CachedLogin {
    login: string | null;
    updatedAt: number;
}

interface RepoLoginState {
    logins: Map<string, CachedLogin>;
    cacheFile?: string;
    dirty: boolean;
    commitsLoaded: boolean;
    stopped: boolean;
    remaining: number;
    lookup?: Promise<void>;
}

const DEFAULT_BUDGET = 3000;
const MAX_COMMIT_PAGES = 3;
const COMMITS_PER_PAGE = 100;
const SEARCH_CONCURRENCY = 4;
const MISSING_LOGIN_TTL = 7 * 24 * 60 * 60 * 1000;
const CACHE_VERSION = 1;

const repoStates = new Map<string, RepoLoginState>();

export function parseGithubRepo(repoUrl: string | undefined): GithubRepo | undefined {
    if (!repoUrl) {
        return undefined;
    }
    const normalized = repoUrl
        .trim()
        .replace(/\.git$/, '')
        .replace(/\/+$/, '');
    const httpsMatch = /^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/]+)$/i.exec(normalized);
    if (httpsMatch) {
        return { owner: httpsMatch[1], repo: httpsMatch[2] };
    }
    const sshMatch = /^git@github\.com:([^/]+)\/([^/]+)$/i.exec(normalized);
    if (sshMatch) {
        return { owner: sshMatch[1], repo: sshMatch[2] };
    }
    return undefined;
}

export function clearGithubContributorLoginCache() {
    repoStates.clear();
}

function githubHeaders(): Record<string, string> {
    const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    return {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'docgeni',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

function repoKey(repo: GithubRepo) {
    return `${repo.owner}/${repo.repo}`.toLowerCase();
}

function getRepoState(repo: GithubRepo, options: ResolveGithubContributorLoginOptions): RepoLoginState {
    const key = repoKey(repo);
    let state = repoStates.get(key);
    if (!state) {
        state = {
            logins: new Map(),
            dirty: false,
            commitsLoaded: false,
            stopped: false,
            remaining: options.budget ?? DEFAULT_BUDGET,
        };
        repoStates.set(key, state);
    }
    if (options.cacheFile && !state.cacheFile) {
        state.cacheFile = options.cacheFile;
        try {
            const cache = JSON.parse(readFileSync(options.cacheFile, 'utf8'));
            const entries: Record<string, CachedLogin> = cache?.version === CACHE_VERSION ? (cache.repos?.[key] ?? {}) : {};
            const now = Date.now();
            for (const [email, entry] of Object.entries(entries)) {
                if (state.logins.has(email) || !entry) {
                    continue;
                }
                if (entry.login || now - entry.updatedAt < MISSING_LOGIN_TTL) {
                    state.logins.set(email, entry);
                }
            }
        } catch {
            // Missing or unreadable cache.
        }
    }
    return state;
}

function saveRepoState(repo: GithubRepo, state: RepoLoginState) {
    if (!state.cacheFile || !state.dirty) {
        return;
    }
    state.dirty = false;
    try {
        let repos: Record<string, Record<string, CachedLogin>> = {};
        try {
            const cache = JSON.parse(readFileSync(state.cacheFile, 'utf8'));
            if (cache?.version === CACHE_VERSION && cache.repos) {
                repos = cache.repos;
            }
        } catch {
            // Start a new cache file.
        }
        repos[repoKey(repo)] = Object.fromEntries(state.logins);
        mkdirSync(path.dirname(state.cacheFile), { recursive: true });
        writeFileSync(state.cacheFile, JSON.stringify({ version: CACHE_VERSION, repos }));
    } catch {
        // The disk cache is best effort.
    }
}

function remember(state: RepoLoginState, email: string, login: string | null) {
    state.logins.set(email.toLowerCase(), { login, updatedAt: Date.now() });
    state.dirty = true;
}

async function readJson(state: RepoLoginState, fetchImpl: typeof fetch, url: string, deadline: number): Promise<any | undefined> {
    const timeout = deadline - Date.now();
    if (state.stopped || timeout <= 0) {
        state.stopped = true;
        return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetchImpl(url, {
            headers: githubHeaders(),
            signal: controller.signal,
        });
        if (!response.ok) {
            // Rate limits and other failures are unlikely to recover within one build.
            state.stopped = true;
            return undefined;
        }
        return await response.json();
    } catch {
        state.stopped = true;
        return undefined;
    } finally {
        clearTimeout(timer);
    }
}

async function loadRepoCommits(repo: GithubRepo, state: RepoLoginState, fetchImpl: typeof fetch, pending: Set<string>, deadline: number) {
    state.commitsLoaded = true;
    for (let page = 1; page <= MAX_COMMIT_PAGES && !state.stopped; page++) {
        const url = `https://api.github.com/repos/${repo.owner}/${repo.repo}/commits?per_page=${COMMITS_PER_PAGE}&page=${page}`;
        const commits = await readJson(state, fetchImpl, url, deadline);
        if (!Array.isArray(commits)) {
            return;
        }
        for (const commit of commits) {
            const email = commit?.commit?.author?.email;
            const login = commit?.author?.login;
            if (typeof email === 'string' && email && typeof login === 'string' && login) {
                const key = email.toLowerCase();
                if (state.logins.get(key)?.login !== login) {
                    remember(state, key, login);
                }
                pending.delete(key);
            }
        }
        if (!pending.size || commits.length < COMMITS_PER_PAGE) {
            return;
        }
    }
}

async function searchLogin(repo: GithubRepo, state: RepoLoginState, fetchImpl: typeof fetch, email: string, deadline: number) {
    const commitQuery = encodeURIComponent(`repo:${repo.owner}/${repo.repo} author-email:${email}`);
    const commitResult = await readJson(state, fetchImpl, `https://api.github.com/search/commits?q=${commitQuery}&per_page=1`, deadline);
    if (!commitResult) {
        return;
    }
    const commitLogin = commitResult?.items?.[0]?.author?.login;
    if (typeof commitLogin === 'string' && commitLogin) {
        remember(state, email, commitLogin);
        return;
    }

    const userQuery = encodeURIComponent(`${email} in:email`);
    const userResult = await readJson(state, fetchImpl, `https://api.github.com/search/users?q=${userQuery}&per_page=1`, deadline);
    if (!userResult) {
        return;
    }
    const userLogin = userResult?.items?.[0]?.login;
    remember(state, email, typeof userLogin === 'string' && userLogin ? userLogin : null);
}

async function lookupPending(repo: GithubRepo, state: RepoLoginState, fetchImpl: typeof fetch, pending: Set<string>) {
    const startedAt = Date.now();
    const deadline = startedAt + state.remaining;
    if (!state.commitsLoaded) {
        await loadRepoCommits(repo, state, fetchImpl, pending, deadline);
    }
    const queue = Array.from(pending);
    const worker = async () => {
        while (queue.length && !state.stopped) {
            await searchLogin(repo, state, fetchImpl, queue.shift()!, deadline);
        }
    };
    await Promise.all(Array.from({ length: Math.min(SEARCH_CONCURRENCY, queue.length) }, worker));
    state.remaining -= Date.now() - startedAt;
    if (state.remaining <= 0) {
        state.stopped = true;
    }
    saveRepoState(repo, state);
}

function needsLookup(contributor: GithubContributorIdentity) {
    return !contributor.login && !!contributor.email && !toolkit.git.githubLoginFromEmail(contributor.email);
}

/**
 * Fill missing GitHub logins from commit author emails.
 * Network failures leave the contributor unchanged so the build can continue offline.
 */
export async function resolveGithubContributorLogins(
    repoUrl: string | undefined,
    contributors: GithubContributorIdentity[] | undefined,
    options: ResolveGithubContributorLoginOptions = {},
): Promise<void> {
    const enabled = options.enabled ?? process.env.DOCGENI_ENV !== 'test';
    const repo = parseGithubRepo(repoUrl);
    if (!enabled || !repo || !contributors?.length) {
        return;
    }
    const candidates = contributors.filter(needsLookup);
    if (!candidates.length) {
        return;
    }
    const state = getRepoState(repo, options);
    while (state.lookup) {
        await state.lookup;
    }
    const pending = new Set(candidates.map((item) => item.email!.toLowerCase()).filter((email) => !state.logins.has(email)));

    if (pending.size && !options.offline && !state.stopped && state.remaining > 0) {
        state.lookup = lookupPending(repo, state, options.fetchImpl ?? fetch, pending).finally(() => {
            state.lookup = undefined;
        });
        await state.lookup;
    }

    for (const contributor of candidates) {
        const login = state.logins.get(contributor.email!.toLowerCase())?.login;
        if (login) {
            contributor.login = login;
        }
    }
}
