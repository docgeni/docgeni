import { Token, TokenizerAndRendererExtension } from 'marked';

export type GitHubAlertMarker = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION';
export type GitHubAlertType = 'info' | 'success' | 'primary' | 'warning' | 'danger';

export interface GitHubAlertToken {
    type: 'githubAlert';
    raw: string;
    alertType: GitHubAlertType;
    title: string;
    tokens: Token[];
}

const ALERT_TYPE_BY_MARKER: Record<GitHubAlertMarker, GitHubAlertType> = {
    NOTE: 'info',
    TIP: 'success',
    IMPORTANT: 'primary',
    WARNING: 'warning',
    CAUTION: 'danger',
};

const ALERT_TITLE_BY_MARKER: Record<GitHubAlertMarker, string> = {
    NOTE: 'Note',
    TIP: 'Tip',
    IMPORTANT: 'Important',
    WARNING: 'Warning',
    CAUTION: 'Caution',
};

const ALERT_START_RULE = /^[ \t]{0,3}>[ \t]?\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/im;
const ALERT_FIRST_LINE_RULE = /^[ \t]{0,3}>[ \t]?\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(.*)$/i;
const BLOCKQUOTE_LINE_RULE = /^[ \t]{0,3}>/;

function escapeHtml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const githubAlert: TokenizerAndRendererExtension = {
    name: 'githubAlert',
    level: 'block',
    start(src: string) {
        return ALERT_START_RULE.exec(src)?.index;
    },
    tokenizer(src: string) {
        const lines = src.split('\n');
        if (lines.length === 0) {
            return;
        }
        const firstLine = lines[0].replace(/\r$/, '');
        const firstMatch = ALERT_FIRST_LINE_RULE.exec(firstLine);
        if (!firstMatch) {
            return;
        }

        let consumedLines = 0;
        while (consumedLines < lines.length && BLOCKQUOTE_LINE_RULE.test(lines[consumedLines].replace(/\r$/, ''))) {
            consumedLines++;
        }

        const raw = lines.slice(0, consumedLines).join('\n') + (consumedLines < lines.length ? '\n' : '');
        const innerLines = lines.slice(0, consumedLines).map((line) => line.replace(/\r$/, '').replace(/^[ \t]{0,3}>[ \t]?/, ''));
        const rest = firstMatch[2].trim();
        const contentLines = innerLines.slice(1);
        if (rest) {
            contentLines.unshift(rest);
        }
        const inner = contentLines.join('\n').trim();
        const tokens: Token[] = [];
        if (inner) {
            this.lexer.blockTokens(inner, tokens);
        }

        const marker = firstMatch[1].toUpperCase() as GitHubAlertMarker;
        const token: GitHubAlertToken = {
            type: 'githubAlert',
            raw,
            alertType: ALERT_TYPE_BY_MARKER[marker],
            title: ALERT_TITLE_BY_MARKER[marker],
            tokens,
        };
        return token;
    },
    renderer(token: GitHubAlertToken) {
        const content = this.parser.parse(token.tokens);
        return `<alert type="${token.alertType}"><div class="dg-alert-title">${escapeHtml(token.title)}</div>${content}</alert>\n`;
    },
};
