import { Token, TokenizerAndRendererExtension } from 'marked';

export type MarkdownContainerType = 'tip' | 'info' | 'warning' | 'danger' | 'details' | 'primary' | 'success';

export interface ContainerToken {
    type: 'container';
    raw: string;
    containerType: MarkdownContainerType;
    title: string;
    tokens: Token[];
}

const CONTAINER_TYPES: MarkdownContainerType[] = ['tip', 'info', 'warning', 'danger', 'details', 'primary', 'success'];
const CONTAINER_OPEN_RULE = /^(:{3,})[ \t]*(tip|info|warning|danger|details|primary|success)\b[ \t]*([^\n]*)(?:\n|$)/;
const ALERT_TYPE_BY_CONTAINER: Record<Exclude<MarkdownContainerType, 'details'>, string> = {
    tip: 'success',
    info: 'info',
    warning: 'warning',
    danger: 'danger',
    primary: 'primary',
    success: 'success',
};

function escapeAttr(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function normalizeTitle(rawTitle: string): string {
    let title = rawTitle.trim();
    if (title.startsWith('[') && title.endsWith(']')) {
        title = title.slice(1, -1).trim();
    }
    return title;
}

export const containers: TokenizerAndRendererExtension = {
    name: 'container',
    level: 'block',
    start(src: string) {
        const match = /^:{3,}[ \t]*(?:tip|info|warning|danger|details|primary|success)\b/m.exec(src);
        return match?.index;
    },
    tokenizer(src: string) {
        const openMatch = CONTAINER_OPEN_RULE.exec(src);
        if (!openMatch) {
            return;
        }
        const fence = openMatch[1];
        const containerType = openMatch[2] as MarkdownContainerType;
        if (!CONTAINER_TYPES.includes(containerType)) {
            return;
        }
        const rest = src.slice(openMatch[0].length);
        const closeRegex = new RegExp(`^:{${fence.length},}[ \\t]*$`, 'm');
        const closeMatch = closeRegex.exec(rest);
        if (!closeMatch) {
            return;
        }
        const inner = rest.slice(0, closeMatch.index);
        const tokens: Token[] = [];
        this.lexer.blockTokens(inner, tokens);
        const consumedEnd = openMatch[0].length + closeMatch.index + closeMatch[0].length;
        const consumed = src[consumedEnd] === '\n' ? consumedEnd + 1 : consumedEnd;
        const token: ContainerToken = {
            type: 'container',
            raw: src.slice(0, consumed),
            containerType,
            title: normalizeTitle(openMatch[3] || ''),
            tokens,
        };
        return token;
    },
    renderer(token: ContainerToken) {
        const content = this.parser.parse(token.tokens);
        const title = token.title ? escapeAttr(token.title) : '';
        if (token.containerType === 'details') {
            const summary = title || 'Details';
            return `<details class="dg-details"><summary>${summary}</summary>${content}</details>\n`;
        }
        const alertType = ALERT_TYPE_BY_CONTAINER[token.containerType];
        const titleHtml = title ? `<div class="dg-alert-title">${title}</div>` : '';
        return `<alert type="${alertType}">${titleHtml}${content}</alert>\n`;
    },
};
