import { Renderer, Token, Tokens, MarkedOptions } from 'marked';
import { HeadingLink } from '../interfaces';
import { highlight as defaultHighlight } from '../utils';
import { isDiffLanguage, parseCodeInfo, processCodeLineMarkers, wrapCodeLines } from './code-lines';

const exampleRegex = /<example\W*name=['"]([^"']+)\W*(inline)?\W*\/>/g;
const customAnchorRegex = /\s*\{#([^\s{}]+)\}\s*$/;
const customAnchorIdRegex = /^[\p{L}\p{N}_-]+$/u;
const combiningMarksRegex = /[\u0300-\u036f]/g;
const slugSeparatorRegex = /[^\p{L}\p{N}]+/gu;

const IMG_TAG_REGEX = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const HTML_ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
};

export type MarkdownRendererOptions = MarkedOptions & {
    absFilePath?: string;
};

export interface DocsMarkdownRendererOptions extends MarkedOptions {
    highlight?: (code: string, lang: string) => string | null | undefined;
    imageLazyLoading?: boolean;
    lineNumbers?: boolean;
}

function addLazyLoadingToImageTags(html: string): string {
    return html.replace(IMG_TAG_REGEX, (tag) => {
        if (/(?:^|\s)loading\s*=/i.test(tag)) {
            return tag;
        }
        return tag.replace(/\s*(\/?)>$/, (_match, slash: string) => ` loading="lazy"${slash ? ' /' : ''}>`);
    });
}

function escapeHtml(code: string): string {
    return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function decodeHtmlEntities(text: string): string {
    return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
        if (entity.startsWith('#x') || entity.startsWith('#X')) {
            const codePoint = Number.parseInt(entity.slice(2), 16);
            return codePoint < 0 || codePoint > 0x10ffff ? match : String.fromCodePoint(codePoint);
        }
        if (entity.startsWith('#')) {
            const codePoint = Number.parseInt(entity.slice(1), 10);
            return codePoint < 0 || codePoint > 0x10ffff ? match : String.fromCodePoint(codePoint);
        }
        return HTML_ENTITIES[entity] ?? match;
    });
}

function tokensToPlainText(tokens: Token[]): string {
    return tokens
        .map((token) => {
            if (token.type === 'br') {
                return ' ';
            }
            if (token.type === 'html' || token.type === 'tag') {
                return /^<br\b/i.test(token.raw) ? ' ' : '';
            }
            if (token.type === 'image') {
                return token.text || '';
            }
            if ('tokens' in token && Array.isArray(token.tokens)) {
                return tokensToPlainText(token.tokens);
            }
            if ('text' in token && typeof token.text === 'string') {
                return token.text;
            }
            return '';
        })
        .join('');
}

function getHeadingPlainText(tokens: Token[]): string {
    return decodeHtmlEntities(tokensToPlainText(tokens)).replace(/\s+/g, ' ').trim();
}

export function slugifyHeading(text: string): string {
    return text
        .normalize('NFKD')
        .replace(combiningMarksRegex, '')
        .toLowerCase()
        .replace(slugSeparatorRegex, '-')
        .replace(/^-+|-+$/g, '');
}

/**
 * Custom renderer for marked that will be used to transform markdown files to HTML.
 */
export class DocsMarkdownRenderer extends Renderer {
    headingLinks: HeadingLink[] = [];
    private readonly highlightFn: (code: string, lang: string) => string | null | undefined;
    private readonly imageLazyLoading: boolean;
    private readonly lineNumbers: boolean;
    private readonly usedHeadingIds = new Set<string>();
    private footnoteDefinitions = new Map<string, string>();
    private readonly footnoteNumbers = new Map<string, number>();
    private readonly footnoteRefCounts = new Map<string, number>();
    private readonly footnoteOrder: string[] = [];
    private readonly footnoteRefIds = new Map<string, string[]>();

    constructor(options?: DocsMarkdownRendererOptions) {
        super(options);
        this.highlightFn = options?.highlight ?? defaultHighlight;
        this.imageLazyLoading = options?.imageLazyLoading ?? true;
        this.lineNumbers = options?.lineNumbers ?? false;
    }

    setFootnoteDefinitions(definitions?: Map<string, string>) {
        this.footnoteDefinitions = definitions ?? new Map<string, string>();
    }

    getFootnoteOrder(): string[] {
        return this.footnoteOrder;
    }

    getFootnoteDefinition(id: string): string | undefined {
        return this.footnoteDefinitions.get(id);
    }

    getFootnoteRefIds(id: string): string[] {
        return this.footnoteRefIds.get(id) ?? [];
    }

    renderFootnoteReference(token: { id: string; raw: string }): string {
        const id = token.id;
        if (!this.footnoteDefinitions.has(id)) {
            return escapeHtml(token.raw);
        }

        let number = this.footnoteNumbers.get(id);
        if (number === undefined) {
            number = this.footnoteOrder.length + 1;
            this.footnoteNumbers.set(id, number);
            this.footnoteOrder.push(id);
            this.footnoteRefCounts.set(id, 0);
            this.footnoteRefIds.set(id, []);
        }

        const refCount = (this.footnoteRefCounts.get(id) ?? 0) + 1;
        this.footnoteRefCounts.set(id, refCount);
        const refId = refCount === 1 ? `fnref-${id}` : `fnref-${id}-${refCount}`;
        this.footnoteRefIds.get(id)?.push(refId);

        return `<sup class="dg-footnote-ref" id="${escapeHtml(refId)}"><a href="#fn-${escapeHtml(id)}">${number}</a></sup>`;
    }

    heading({ tokens, depth }: Tokens.Heading) {
        let label = this.parser.parseInline(tokens);
        if (depth >= 1 && depth <= 6) {
            let headingText = getHeadingPlainText(tokens);
            let customHeadingId: string;
            const customAnchorMatch = customAnchorRegex.exec(headingText);
            if (customAnchorMatch && customAnchorIdRegex.test(customAnchorMatch[1])) {
                customHeadingId = customAnchorMatch[1];
                headingText = headingText.slice(0, customAnchorMatch.index).trim();
                const labelAnchorMatch = customAnchorRegex.exec(label);
                if (labelAnchorMatch && labelAnchorMatch[1] === customHeadingId) {
                    label = label.slice(0, labelAnchorMatch.index).trim();
                }
            }
            const headingId = this.createUniqueHeadingId(customHeadingId || slugifyHeading(headingText) || 'section');
            const escapedHeadingId = escapeHtml(headingId);
            this.headingLinks.push({
                id: headingId,
                name: headingText,
                level: depth,
                type: `h${depth}`,
            });
            return `
        <h${depth} id="${escapedHeadingId}" class="docs-header-link">${label}</h${depth}>
      `;
        }
        return `<h${depth}>${label}</h${depth}>`;
    }

    private createUniqueHeadingId(baseId: string): string {
        let headingId = baseId;
        let suffix = 1;
        while (this.usedHeadingIds.has(headingId)) {
            headingId = `${baseId}-${suffix++}`;
        }
        this.usedHeadingIds.add(headingId);
        return headingId;
    }

    link(token: Tokens.Link) {
        let output = super.link(token);
        if (token.href.startsWith('http')) {
            output = output.replace('<a ', `<a target="_blank" `);
        }
        return output;
    }

    paragraph({ tokens }: Tokens.Paragraph) {
        const text = this.parser.parseInline(tokens);
        if (text.startsWith('<')) {
            return '<div class="dg-paragraph">' + text + '</div>\n';
        }
        return '<p>' + text + '</p>\n';
    }

    image(token: Tokens.Image) {
        const output = super.image(token);
        return this.imageLazyLoading ? addLazyLoadingToImageTags(output) : output;
    }

    html(token: Tokens.HTML | Tokens.Tag) {
        let text = token.text.replace(exampleRegex, (_match: string, name: string, inline: string) => {
            return `<example name="${name}" ${inline || ''}></example>`;
        });
        if (this.imageLazyLoading) {
            text = addLazyLoadingToImageTags(text);
        }
        return super.html({ ...token, text });
    }

    /**
     * Prism highlight requires lang class on both pre and code: language-js
     */
    code({ text, lang, escaped }: Tokens.Code) {
        const normalizedText = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
        const codeInfo = parseCodeInfo(lang);
        const language = codeInfo.language;
        const isDiff = isDiffLanguage(language);
        const showLineNumbers = codeInfo.lineNumbers ?? this.lineNumbers;
        const processed = processCodeLineMarkers(normalizedText, codeInfo.highlightedRanges, language);
        let content = processed.code;
        let contentIsHtml = false;

        if (this.highlightFn && language) {
            const out = this.highlightFn(processed.code, isDiff ? 'diff' : language);
            if (out != null && out !== processed.code) {
                contentIsHtml = true;
                content = out;
            }
        }
        if (!contentIsHtml) {
            content = escapeHtml(processed.code);
        }
        if (processed.hasLineMarks || showLineNumbers) {
            content = wrapCodeLines(
                content,
                processed.lineClassNames,
                processed.hasFocus,
                showLineNumbers ? (codeInfo.lineNumberStart ?? 1) : undefined,
            );
        }

        const langClass = language ? `language-${language}` : '';
        const preClassNames = [
            langClass,
            processed.hasLineMarks ? 'dg-code-has-line-marks' : '',
            processed.hasFocus ? 'dg-code-focus' : '',
            showLineNumbers ? 'dg-code-line-numbers' : '',
            isDiff ? 'dg-code-diff' : '',
        ].filter(Boolean);
        const preClassAttr = preClassNames.length ? ` class="${preClassNames.join(' ')}"` : '';
        const codeClassAttr = langClass ? ` class="${langClass}"` : '';
        const langLabel = language ? `<span class="lang">${escapeHtml(language)}</span>` : '';
        const codeActions = `<span class="code-block-actions">${langLabel}<code-copy></code-copy></span>`;

        return `<pre${preClassAttr}>${codeActions}<code${codeClassAttr}>${content}</code></pre>\n`;
    }
}
