import { toolkit } from '@docgeni/toolkit';
import * as Prism from 'node-prismjs';
// import { highlight as prismjsHighlight, languages } from 'prismjs';
// import loadLanguages from 'prismjs/components/index';
// import prismCore from 'prismjs/components/prism-core';

// loadLanguages(['haml', 'ts', 'markup', 'javascript', 'css', 'ruby', 'clike', 'c', 'bash', 'autoit']);

export const DOCS_ENTRY_FILE_NAMES = ['index', 'readme'];

Prism.languages.bash.function.pattern =
    /(^|\s|;|\||&)(?:ng|npx|docgeni|alias|apropos|apt-get|aptitude|aspell|awk|basename|bash|bc|bg|builtin|bzip2|cal|cat|cd|cfdisk|chgrp|chmod|chown|chroot|chkconfig|cksum|clear|cmp|comm|command|cp|cron|crontab|csplit|cut|date|dc|dd|ddrescue|df|diff|diff3|dig|dir|dircolors|dirname|dirs|dmesg|du|egrep|eject|enable|env|ethtool|eval|exec|expand|expect|export|expr|fdformat|fdisk|fg|fgrep|file|find|fmt|fold|format|free|fsck|ftp|fuser|gawk|getopts|git|grep|groupadd|groupdel|groupmod|groups|gzip|hash|head|help|hg|history|hostname|htop|iconv|id|ifconfig|ifdown|ifup|import|install|jobs|join|kill|killall|less|link|ln|locate|logname|logout|look|lpc|lpr|lprint|lprintd|lprintq|lprm|ls|lsof|make|man|mkdir|mkfifo|mkisofs|mknod|more|most|mount|mtools|mtr|mv|mmv|nano|netstat|nice|nl|nohup|notify-send|npm|nslookup|open|op|passwd|paste|pathchk|ping|pkill|popd|pr|printcap|printenv|printf|ps|pushd|pv|pwd|quota|quotacheck|quotactl|ram|rar|rcp|read|readarray|readonly|reboot|rename|renice|remsync|rev|rm|rmdir|rsync|screen|scp|sdiff|sed|seq|service|sftp|shift|shopt|shutdown|sleep|slocate|sort|source|split|ssh|stat|strace|su|sudo|sum|suspend|sync|tail|tar|tee|test|time|timeout|times|touch|top|traceroute|trap|tr|tsort|tty|type|ulimit|umask|umount|unalias|uname|unexpand|uniq|units|unrar|unshar|uptime|useradd|userdel|usermod|users|uuencode|uudecode|v|vdir|vi|vmstat|wait|watch|wc|wget|whereis|which|who|whoami|write|xargs|xdg-open|yes|zip)(?=$|\s|;|\||&)/;

type ExtractLocaleItem<T> = T extends {
    locales?: {
        [key: string]: infer TPart;
    };
}
    ? TPart
    : never;

export function getItemLocaleProperty<
    T extends { locales?: { [key: string]: ExtractLocaleItem<T> } },
    TProperty extends keyof ExtractLocaleItem<T>,
>(item: T, locale: string, property: TProperty): ExtractLocaleItem<T>[TProperty] {
    if (item.locales && item.locales[locale] && item.locales[locale][property]) {
        return item.locales[locale][property];
    } else {
        return (item as any)[property];
    }
}

/** Detect http(s) and protocol-relative external URLs used by navigation items */
export function isExternalNavPath(path?: string): boolean {
    return typeof path === 'string' && /^(?:https?:\/\/|\/\/)/i.test(path.trim());
}

export function getDocTitle(metaTitle: string, name: string) {
    if (metaTitle) {
        return metaTitle;
    }
    const title = toolkit.strings.titleCase(name);
    return title.replace(/-/g, ' ');
}

export function isEntryDoc(name: string) {
    return DOCS_ENTRY_FILE_NAMES.includes(name);
}

export function highlight(sourceCode: string, lang: string) {
    // const language = languages[`${lang}`] || languages.autoit;
    // return `<div>${prismjsHighlight(sourceCode, language, lang || 'autoit')}`;
    const language = Prism.languages[lang] || Prism.languages.autoit;
    return `<div>${Prism.highlight(sourceCode, language)}</div>`;
}

export function ascendingSortByOrder<T extends { order?: number }>(items: T[]) {
    return items.sort((a, b) => {
        if (toolkit.utils.isNumber(a.order) && toolkit.utils.isUndefinedOrNull(b.order)) {
            return -1;
        } else if (toolkit.utils.isNumber(b.order) && toolkit.utils.isUndefinedOrNull(a.order)) {
            return 1;
        } else if (toolkit.utils.isUndefinedOrNull(a.order) && toolkit.utils.isUndefinedOrNull(b.order)) {
            return 0;
        } else {
            return a.order > b.order ? 1 : a.order === b.order ? 0 : -1;
        }
    });
}

export function getSummaryStr(...details: [string]): string {
    return details
        .map((detail) => {
            return `...${detail.substr(detail.length - 29)}`;
        })
        .join(' ');
}

const GITHUB_LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function createDocContributors(
    repoUrl: string | undefined,
    contributors: Array<{ name: string; login?: string }> | undefined,
): Array<{ name: string; avatarUrl?: string }> | undefined {
    if (!repoUrl || !contributors?.length) {
        return undefined;
    }
    const githubRepo = /github\.com/i.test(repoUrl);
    return contributors.map((contributor) => {
        const login = contributor.login || (githubRepo && GITHUB_LOGIN.test(contributor.name) ? contributor.name : undefined);
        return {
            name: contributor.name,
            ...(githubRepo && login ? { avatarUrl: `https://github.com/${login}.png` } : {}),
        };
    });
}

export function createEditLink(repoUrl: string | undefined, originPath: string | undefined, branch = 'master'): string | undefined {
    if (!repoUrl || !originPath) {
        return undefined;
    }
    let base = repoUrl
        .trim()
        .replace(/\.git$/, '')
        .replace(/\/+$/, '');
    const sshMatch = /^git@([^:]+):(.+)$/.exec(base);
    if (sshMatch) {
        base = `https://${sshMatch[1]}/${sshMatch[2]}`;
    }
    if (!/^https?:\/\//i.test(base)) {
        return undefined;
    }
    const normalizedPath = originPath
        .replace(/\\/g, '/')
        .replace(/^\.?\/+/, '')
        .split('/')
        .map((segment) => encodeURIComponent(segment))
        .join('/');
    const normalizedBranch = encodeURIComponent(branch || 'master');
    if (/^https?:\/\/gitlab\.com\//i.test(base)) {
        return `${base}/-/edit/${normalizedBranch}/${normalizedPath}`;
    }
    return `${base}/edit/${normalizedBranch}/${normalizedPath}`;
}
