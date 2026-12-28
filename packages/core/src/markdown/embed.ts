import { toolkit } from '@docgeni/toolkit';
import * as path from 'path';
import fm from 'front-matter';
import { Token, Tokens, TokenizerAndRendererExtension } from 'marked';
import { MarkdownRendererOptions, slugifyHeading } from './renderer';

const LINE_SEPARATE = /\r\n|\n|\r/;
const FENCE_REGEX = /^\s{0,3}(`{3,}|~{3,})/;
const ATX_HEADING_REGEX = /^\s{0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
const CUSTOM_ANCHOR_REGEX = /\s*\{#([^\s{}]+)\}\s*$/;
const CUSTOM_ANCHOR_ID_REGEX = /^[\p{L}\p{N}_-]+$/u;

const EXTENSION_LANGUAGES: Record<string, string> = {
    ts: 'typescript',
    mts: 'typescript',
    cts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    jsx: 'jsx',
    json: 'json',
    jsonc: 'json',
    json5: 'json',
    html: 'markup',
    htm: 'markup',
    xml: 'markup',
    svg: 'markup',
    vue: 'markup',
    css: 'css',
    scss: 'scss',
    sass: 'sass',
    less: 'less',
    md: 'markdown',
    markdown: 'markdown',
    yml: 'yaml',
    yaml: 'yaml',
    sh: 'bash',
    bash: 'bash',
    zsh: 'bash',
    py: 'python',
    go: 'go',
    rs: 'rust',
    java: 'java',
    kt: 'kotlin',
    kts: 'kotlin',
    c: 'c',
    h: 'c',
    cc: 'cpp',
    cpp: 'cpp',
    cxx: 'cpp',
    hpp: 'cpp',
    cs: 'csharp',
    rb: 'ruby',
    php: 'php',
    sql: 'sql',
    swift: 'swift',
    dart: 'dart',
    toml: 'ini',
    ini: 'ini',
    conf: 'ini',
    properties: 'properties',
    graphql: 'graphql',
    gql: 'graphql',
    diff: 'diff',
    patch: 'diff',
    dockerfile: 'docker',
    makefile: 'makefile',
};

type EmbedFragment =
    | { type: 'none' }
    | { type: 'line'; range: [number, number] }
    | { type: 'region'; name: string }
    | { type: 'heading'; name: string }
    | { type: 'auto'; name: string };

interface HeadingInfo {
    lineIndex: number;
    level: number;
    text: string;
    plainText: string;
    id: string;
}

interface RegionMarker {
    type: 'start' | 'end';
    name: string;
}

function normalizeLineEndings(input: string): string {
    return input.replace(/\r\n|\r/g, '\n');
}

function trimBlankEdgeLines(lines: string[]): string {
    let start = 0;
    let end = lines.length;
    while (start < end && lines[start].trim() === '') {
        start++;
    }
    while (end > start && lines[end - 1].trim() === '') {
        end--;
    }
    return lines.slice(start, end).join('\n');
}

function applyLineRange(input: string, range: [number, number]): string {
    if (range[0] && range[1]) {
        return input
            .split(LINE_SEPARATE)
            .slice(range[0] - 1, range[1])
            .join('\n');
    } else if (range[0]) {
        return input.split(LINE_SEPARATE)[range[0] - 1] ?? '';
    }
    return input;
}

export function getEmbedBody(input: string, range: [number, number], url: string) {
    if (range[0] || range[1]) {
        input = applyLineRange(input, range);
    }
    // TODO: add hash
    return fm(toolkit.strings.compatibleNormalize(input)).body;
}

function decodeFragment(fragment: string): string {
    try {
        return decodeURIComponent(fragment);
    } catch {
        return fragment;
    }
}

function splitEmbedSource(source: string): { filePath: string; fragment: EmbedFragment } {
    const raw = source.trim();
    const hashIndex = raw.indexOf('#');
    if (hashIndex === -1) {
        return { filePath: raw, fragment: { type: 'none' } };
    }
    const filePath = raw.slice(0, hashIndex);
    const fragment = raw.slice(hashIndex + 1).trim();
    if (!fragment) {
        return { filePath, fragment: { type: 'none' } };
    }
    const lineMatch = /^L(\d+)(?:-L?(\d+))?$/i.exec(fragment);
    if (lineMatch) {
        return {
            filePath,
            fragment: { type: 'line', range: [parseInt(lineMatch[1], 10), parseInt(lineMatch[2], 10)] },
        };
    }
    const explicitRegionMatch = /^region[:=](.+)$/i.exec(fragment);
    if (explicitRegionMatch) {
        return { filePath, fragment: { type: 'region', name: decodeFragment(explicitRegionMatch[1].trim()) } };
    }
    const explicitHeadingMatch = /^heading[:=](.+)$/i.exec(fragment);
    if (explicitHeadingMatch) {
        return { filePath, fragment: { type: 'heading', name: decodeFragment(explicitHeadingMatch[1].trim()) } };
    }
    return { filePath, fragment: { type: 'auto', name: decodeFragment(fragment) } };
}

function isMarkdownFile(filePath: string): boolean {
    const extension = path.extname(filePath).slice(1).toLowerCase();
    return extension === 'md' || extension === 'markdown';
}

function detectLanguage(filePath: string): string {
    const baseName = path.basename(filePath).toLowerCase();
    if (baseName === 'dockerfile' || baseName.startsWith('dockerfile.')) {
        return 'docker';
    }
    if (baseName === 'makefile' || baseName === 'gnumakefile') {
        return 'makefile';
    }
    const extension = path.extname(filePath).slice(1).toLowerCase();
    return Object.prototype.hasOwnProperty.call(EXTENSION_LANGUAGES, extension) ? EXTENSION_LANGUAGES[extension] : '';
}

function parseRegionDirective(text: string): RegionMarker | null {
    const match = /^#(end)?region(?=$|[\s:=])\s*[:=]?\s*(.*)$/i.exec(text.trim());
    if (!match) {
        return null;
    }
    return {
        type: match[1] ? 'end' : 'start',
        name: (match[2] ?? '').trim(),
    };
}

/**
 * Markdown regions use HTML comment markers exclusively: `<!-- #region name -->` / `<!-- #endregion name -->`.
 * This prevents ATX headings such as `# Region: Install` from being mistaken for region markers.
 */
function parseMarkdownRegionMarker(line: string): RegionMarker | null {
    const trimmed = line.trim();
    if (!trimmed) {
        return null;
    }
    const commentMatch = /^<!--\s*(.*?)\s*-->$/.exec(trimmed);
    if (!commentMatch) {
        return null;
    }
    return parseRegionDirective(commentMatch[1]);
}

function parseSourceRegionMarker(line: string): RegionMarker | null {
    const trimmed = line.trim();
    if (!trimmed) {
        return null;
    }
    const htmlCommentMatch = /^<!--\s*(.*?)\s*-->$/.exec(trimmed);
    if (htmlCommentMatch) {
        return parseRegionDirective(htmlCommentMatch[1]);
    }
    if (/^#(?:end)?region(?=$|[\s:=])/i.test(trimmed)) {
        return parseRegionDirective(trimmed);
    }
    const commentPrefixMatch = /^(?:\/\/|\/\*|--|;|\*|#)\s*(.*)$/.exec(trimmed);
    if (!commentPrefixMatch) {
        return null;
    }
    const text = commentPrefixMatch[1].replace(/\s*\*\/\s*$/, '').trim();
    return parseRegionDirective(text);
}

function getFence(line: string): { char: string; length: number } | null {
    const match = FENCE_REGEX.exec(line);
    if (!match) {
        return null;
    }
    return { char: match[1][0], length: match[1].length };
}

function isClosingFence(line: string, fence: { char: string; length: number }): boolean {
    const trimmed = line.trim();
    if (trimmed.length < fence.length) {
        return false;
    }
    return trimmed.split('').every((char) => char === fence.char);
}

interface ExtractRegionResult {
    found: boolean;
    body: string;
    error?: string;
}

function extractRegion(content: string, name: string, markdown: boolean): ExtractRegionResult {
    const lines = normalizeLineEndings(content).split('\n');
    const result: string[] = [];
    let found = false;
    const regionStack: string[] = [];
    let fence: { char: string; length: number } | null = null;

    for (const line of lines) {
        if (markdown) {
            if (fence) {
                if (isClosingFence(line, fence)) {
                    fence = null;
                }
                if (found) {
                    result.push(line);
                }
                continue;
            }
            const nextFence = getFence(line);
            if (nextFence) {
                fence = nextFence;
                if (found) {
                    result.push(line);
                }
                continue;
            }
        }
        const marker = markdown ? parseMarkdownRegionMarker(line) : parseSourceRegionMarker(line);
        if (marker) {
            if (marker.type === 'start') {
                if (!found) {
                    if (marker.name === name) {
                        found = true;
                        regionStack.push(marker.name);
                    }
                } else {
                    regionStack.push(marker.name);
                }
            } else if (found) {
                const expectedName = regionStack[regionStack.length - 1];
                if (marker.name && marker.name !== expectedName) {
                    return {
                        found: false,
                        body: '',
                        error: `mismatched region end marker "${marker.name}", expected "${expectedName}"`,
                    };
                }
                regionStack.pop();
                if (regionStack.length === 0) {
                    break;
                }
            }
            continue;
        }
        if (found) {
            result.push(line);
        }
    }

    return {
        found,
        body: trimBlankEdgeLines(result),
    };
}

function stripInlineMarkdown(text: string): string {
    return text
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/<\/?[^>]+>/g, '')
        .replace(/[*_~]/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

const SETEXT_HEADING_UNDERLINE_REGEX = /^\s{0,3}(=+|-+)\s*$/;

function createHeadingInfo(lineIndex: number, level: number, rawContent: string, idCounts: Map<string, number>): HeadingInfo | null {
    let content = rawContent.trim();
    if (!content) {
        return null;
    }
    let customId = '';
    const anchorMatch = CUSTOM_ANCHOR_REGEX.exec(content);
    if (anchorMatch && CUSTOM_ANCHOR_ID_REGEX.test(anchorMatch[1])) {
        customId = anchorMatch[1];
        content = content.slice(0, anchorMatch.index).trim();
    }
    const plainText = stripInlineMarkdown(content);
    const baseId = customId || slugifyHeading(plainText) || 'section';
    const count = idCounts.get(baseId) ?? 0;
    idCounts.set(baseId, count + 1);
    return {
        lineIndex,
        level,
        text: content,
        plainText,
        id: count === 0 ? baseId : `${baseId}-${count}`,
    };
}

function collectHeadings(lines: string[]): HeadingInfo[] {
    const headings: HeadingInfo[] = [];
    const idCounts = new Map<string, number>();
    let fence: { char: string; length: number } | null = null;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        const line = lines[lineIndex];
        if (fence) {
            if (isClosingFence(line, fence)) {
                fence = null;
            }
            continue;
        }
        const nextFence = getFence(line);
        if (nextFence) {
            fence = nextFence;
            continue;
        }
        const atxMatch = ATX_HEADING_REGEX.exec(line);
        if (atxMatch) {
            const level = atxMatch[1].length;
            const content = (atxMatch[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '');
            const heading = createHeadingInfo(lineIndex, level, content, idCounts);
            if (heading) {
                headings.push(heading);
            }
            continue;
        }
        if (line.trim() && lineIndex + 1 < lines.length) {
            const underlineMatch = SETEXT_HEADING_UNDERLINE_REGEX.exec(lines[lineIndex + 1]);
            if (underlineMatch) {
                const level = underlineMatch[1][0] === '=' ? 1 : 2;
                const heading = createHeadingInfo(lineIndex, level, line, idCounts);
                if (heading) {
                    headings.push(heading);
                    lineIndex++;
                    continue;
                }
            }
        }
    }
    return headings;
}

function extractHeading(content: string, name: string): { found: boolean; body: string } {
    const lines = normalizeLineEndings(content).split('\n');
    const headings = collectHeadings(lines);
    const normalizedName = name.trim().toLowerCase();
    const matched = headings.find((heading) => {
        return (
            heading.id.toLowerCase() === normalizedName ||
            heading.text.toLowerCase() === normalizedName ||
            heading.plainText.toLowerCase() === normalizedName
        );
    });
    if (!matched) {
        return { found: false, body: '' };
    }
    let endLineIndex = lines.length;
    for (const heading of headings) {
        if (heading.lineIndex > matched.lineIndex && heading.level <= matched.level) {
            endLineIndex = heading.lineIndex;
            break;
        }
    }
    return {
        found: true,
        body: trimBlankEdgeLines(lines.slice(matched.lineIndex, endLineIndex)),
    };
}

type EmbedLexer = {
    blockTokens(src: string, tokens: Token[]): Token[];
};

function tokenizeMarkdownEmbed(lexer: EmbedLexer, token: EmbedToken, content: string, filePath: string, fragment: EmbedFragment) {
    if (fragment.type === 'none' || fragment.type === 'line') {
        const range: [number, number] = fragment.type === 'line' ? fragment.range : [NaN, NaN];
        const body = getEmbedBody(content, range, filePath);
        lexer.blockTokens(body, token.tokens);
        return;
    }
    const normalizedContent = fm(toolkit.strings.compatibleNormalize(content)).body;
    if (fragment.type === 'region') {
        const result = extractRegion(normalizedContent, fragment.name, true);
        if (result.error || !result.found) {
            token.message = `can't resolve region ${fragment.name} in ${filePath}${result.error ? `: ${result.error}` : ''}`;
            return;
        }
        lexer.blockTokens(result.body, token.tokens);
        return;
    }
    if (fragment.type === 'heading') {
        const result = extractHeading(normalizedContent, fragment.name);
        if (!result.found) {
            token.message = `can't resolve heading ${fragment.name} in ${filePath}`;
            return;
        }
        lexer.blockTokens(result.body, token.tokens);
        return;
    }
    const regionResult = extractRegion(normalizedContent, fragment.name, true);
    if (regionResult.error) {
        token.message = `can't resolve region ${fragment.name} in ${filePath}: ${regionResult.error}`;
        return;
    }
    if (regionResult.found) {
        lexer.blockTokens(regionResult.body, token.tokens);
        return;
    }
    const headingResult = extractHeading(normalizedContent, fragment.name);
    if (headingResult.found) {
        lexer.blockTokens(headingResult.body, token.tokens);
        return;
    }
    token.message = `can't resolve fragment ${fragment.name} in ${filePath}`;
}

function tokenizeSourceEmbed(lexer: EmbedLexer, token: EmbedToken, content: string, filePath: string, fragment: EmbedFragment) {
    const normalizedContent = normalizeLineEndings(content);
    let source = normalizedContent;
    if (fragment.type === 'heading') {
        token.message = `can't resolve heading ${fragment.name} in ${filePath}: heading selection is only supported for Markdown files`;
        return;
    }
    if (fragment.type === 'line') {
        source = applyLineRange(normalizedContent, fragment.range);
    } else if (fragment.type === 'region' || fragment.type === 'auto') {
        const result = extractRegion(normalizedContent, fragment.name, false);
        if (result.error || !result.found) {
            token.message = `can't resolve region ${fragment.name} in ${filePath}${result.error ? `: ${result.error}` : ''}`;
            return;
        }
        source = result.body;
    }
    const language = detectLanguage(filePath);
    const codeToken: Tokens.Code = {
        type: 'code',
        raw: source,
        text: source,
        lang: language,
        escaped: false,
    };
    token.tokens.push(codeToken);
}

export interface EmbedToken {
    type: 'embed';
    raw: string;
    src: string;
    tokens: Token[];
    message?: string;
}

export const embed: TokenizerAndRendererExtension = {
    name: 'embed',
    level: 'block',
    start(src: string) {
        return src.match(/<embed/)?.index;
    },
    tokenizer(src: string) {
        const rule = /^<embed\W*src=['"]([^"']*)\W*\/?>(<\/embed>?)/gi;
        const match = rule.exec(src);
        if (match) {
            const { filePath, fragment } = splitEmbedSource(match[1]);
            const token: EmbedToken = {
                type: 'embed',
                raw: match[0],
                src: filePath,
                tokens: [],
            };
            const absFilePath = (this.lexer.options as MarkdownRendererOptions).absFilePath;
            if (absFilePath) {
                const absDirPath = path.dirname(absFilePath);
                const nodeAbsPath = toolkit.path.resolve(absDirPath, filePath);
                const nodeSystemAbsPath = toolkit.path.getSystemPath(nodeAbsPath);
                if (nodeAbsPath !== absFilePath && toolkit.fs.pathExistsSync(nodeSystemAbsPath)) {
                    const content = toolkit.fs.readFileSync(nodeSystemAbsPath).toString();
                    const markdown = isMarkdownFile(filePath);
                    if (markdown) {
                        tokenizeMarkdownEmbed(this.lexer, token, content, filePath, fragment);
                    } else {
                        tokenizeSourceEmbed(this.lexer, token, content, filePath, fragment);
                    }
                } else {
                    token.message = `can't resolve path ${filePath}`;
                }
            } else {
                token.message = `can't resolve path ${filePath}`;
            }
            return token;
        }
    },
    renderer(token: EmbedToken) {
        return `<div embed src="${token.src}">${token.message ? token.message : this.parser.parse(token.tokens)}</div>`;
    },
};
