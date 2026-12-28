import { toolkit } from '@docgeni/toolkit';

export interface GithubContributorIdentity {
    name: string;
    email?: string;
    login?: string;
}

export interface ResolveGithubContributorLoginOptions {
    fetchImpl?: typeof fetch;
    enabled?: boolean;
}

const loginCache = new Map<string, string | null>();

export function parseGithubRepo(repoUrl: string | undefined): { owner: string; repo: string } | undefined {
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
    loginCache.clear();
}

function githubHeaders(): Record<string, string> {
    const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    return {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'docgeni',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

async function readJson(fetchImpl: typeof fetch, url: string): Promise<any | undefined> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetchImpl(url, {
            headers: githubHeaders(),
            signal: controller.signal,
        });
        if (!response.ok) {
            return undefined;
        }
        return await response.json();
    } catch {
        return undefined;
    } finally {
        clearTimeout(timer);
    }
}

async function lookupLoginByEmail(
    repo: { owner: string; repo: string },
    email: string,
    fetchImpl: typeof fetch,
): Promise<string | undefined> {
    const cacheKey = `${repo.owner}/${repo.repo}:${email.toLowerCase()}`;
    if (loginCache.has(cacheKey)) {
        return loginCache.get(cacheKey) || undefined;
    }

    const commitQuery = encodeURIComponent(`repo:${repo.owner}/${repo.repo} author-email:${email}`);
    const commitResult = await readJson(fetchImpl, `https://api.github.com/search/commits?q=${commitQuery}&per_page=1`);
    const commitLogin = commitResult?.items?.[0]?.author?.login;
    if (typeof commitLogin === 'string' && commitLogin) {
        loginCache.set(cacheKey, commitLogin);
        return commitLogin;
    }

    const userQuery = encodeURIComponent(`${email} in:email`);
    const userResult = await readJson(fetchImpl, `https://api.github.com/search/users?q=${userQuery}&per_page=1`);
    const userLogin = userResult?.items?.[0]?.login;
    const login = typeof userLogin === 'string' && userLogin ? userLogin : undefined;
    loginCache.set(cacheKey, login ?? null);
    return login;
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
    const fetchImpl = options.fetchImpl ?? fetch;
    for (const contributor of contributors) {
        if (contributor.login || !contributor.email || toolkit.git.githubLoginFromEmail(contributor.email)) {
            continue;
        }
        const login = await lookupLoginByEmail(repo, contributor.email, fetchImpl);
        if (login) {
            contributor.login = login;
        }
    }
}
