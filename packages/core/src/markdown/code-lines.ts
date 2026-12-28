const LINE_RANGE_INFO_REGEX = /\{([\d\s,-]+)\}\s*$/;
const LINE_RANGE_VALID_REGEX = /^\s*\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*\s*$/;
const LINE_MARKER_REGEX = /(?:\/\/|#|\/\*|<!--|--)[ \t]*\[!code[ \t]+(highlight|focus|warning|error|\+\+|--)\][ \t]*(?:\*\/|-->)?[ \t]*$/;
const HTML_TOKEN_REGEX = /(<[^>]+>)|([^<]+)/g;
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

const MARKER_CLASS_NAMES: Record<string, string> = {
    highlight: 'dg-code-line-highlighted',
    focus: 'dg-code-line-focus',
    warning: 'dg-code-line-warning',
    error: 'dg-code-line-error',
    '++': 'dg-code-line-add',
    '--': 'dg-code-line-remove',
};

export interface ParsedCodeInfo {
    language: string;
    highlightedLines: Set<number>;
}

export interface ProcessedCodeLines {
    code: string;
    lineClassNames: string[][];
    hasLineMarks: boolean;
    hasFocus: boolean;
}

export function parseCodeInfo(info?: string): ParsedCodeInfo {
    const rawInfo = (info || '').trim();
    const highlightedLines = new Set<number>();
    let infoWithoutRange = rawInfo;
    const rangeMatch = LINE_RANGE_INFO_REGEX.exec(rawInfo);
    if (rangeMatch && LINE_RANGE_VALID_REGEX.test(rangeMatch[1])) {
        infoWithoutRange = rawInfo.slice(0, rangeMatch.index).trim();
        parseLineRanges(rangeMatch[1]).forEach((line) => highlightedLines.add(line));
    }
    const language = infoWithoutRange.match(/^\S*/)?.[0] ?? '';
    return { language, highlightedLines };
}

function parseLineRanges(value: string): number[] {
    const lines: number[] = [];
    value.split(',').forEach((part) => {
        const [startRaw, endRaw] = part.split('-');
        const start = Number.parseInt(startRaw.trim(), 10);
        const end = endRaw === undefined ? start : Number.parseInt(endRaw.trim(), 10);
        if (!Number.isFinite(start) || !Number.isFinite(end)) {
            return;
        }
        const from = Math.min(start, end);
        const to = Math.max(start, end);
        for (let line = from; line <= to; line++) {
            if (line > 0) {
                lines.push(line);
            }
        }
    });
    return lines;
}

export function processCodeLineMarkers(code: string, highlightedLines: Set<number>): ProcessedCodeLines {
    const inputLines = code.replace(/\r\n?/g, '\n').split('\n');
    const lineClassNames: string[][] = inputLines.map(() => []);
    let hasMarker = false;

    const outputLines = inputLines.map((line, index) => {
        let cleanedLine = line;
        const markerMatch = LINE_MARKER_REGEX.exec(line);
        if (markerMatch) {
            hasMarker = true;
            const className = MARKER_CLASS_NAMES[markerMatch[1]];
            if (className) {
                lineClassNames[index].push(className);
            }
            const beforeMarker = line.slice(0, markerMatch.index).replace(/[ \t]+$/, '');
            cleanedLine = beforeMarker.trim() === '' ? '' : beforeMarker;
        }
        if (highlightedLines.has(index + 1) && !lineClassNames[index].includes('dg-code-line-highlighted')) {
            lineClassNames[index].push('dg-code-line-highlighted');
        }
        return cleanedLine;
    });

    const hasFocus = lineClassNames.some((classes) => classes.includes('dg-code-line-focus'));
    return {
        code: outputLines.join('\n'),
        lineClassNames,
        hasLineMarks: hasMarker || highlightedLines.size > 0,
        hasFocus,
    };
}

interface OpenHtmlTag {
    name: string;
    raw: string;
}

function parseOpenTag(raw: string): OpenHtmlTag | null {
    if (raw.startsWith('</') || raw.startsWith('<!') || raw.startsWith('<?') || raw.endsWith('/>')) {
        return null;
    }
    const nameMatch = /^<([a-zA-Z][\w:-]*)/.exec(raw);
    if (!nameMatch) {
        return null;
    }
    const name = nameMatch[1].toLowerCase();
    if (VOID_TAGS.has(name)) {
        return null;
    }
    return { name, raw };
}

function closeTagName(raw: string): string | null {
    const match = /^<\/([a-zA-Z][\w:-]*)/.exec(raw);
    return match ? match[1].toLowerCase() : null;
}

function splitHtmlLines(html: string): string[] {
    const lines: string[] = [];
    const stack: OpenHtmlTag[] = [];
    let current = '';
    let match: RegExpExecArray | null;
    HTML_TOKEN_REGEX.lastIndex = 0;

    while ((match = HTML_TOKEN_REGEX.exec(html)) !== null) {
        const [, tag, text] = match;
        if (tag) {
            const closingName = closeTagName(tag);
            if (closingName) {
                for (let i = stack.length - 1; i >= 0; i--) {
                    if (stack[i].name === closingName) {
                        stack.splice(i, 1);
                        break;
                    }
                }
            } else {
                const openTag = parseOpenTag(tag);
                if (openTag) {
                    stack.push(openTag);
                }
            }
            current += tag;
            continue;
        }
        const parts = (text || '').split('\n');
        parts.forEach((part, index) => {
            current += part;
            if (index < parts.length - 1) {
                let line = current;
                for (let i = stack.length - 1; i >= 0; i--) {
                    line += `</${stack[i].name}>`;
                }
                lines.push(line);
                current = stack.map((item) => item.raw).join('');
            }
        });
    }
    let lastLine = current;
    for (let i = stack.length - 1; i >= 0; i--) {
        lastLine += `</${stack[i].name}>`;
    }
    lines.push(lastLine);
    return lines;
}

export function wrapCodeLines(html: string, lineClassNames: string[][], hasFocus: boolean): string {
    const hasWrapper = html.startsWith('<div>') && html.endsWith('</div>');
    const inner = hasWrapper ? html.slice('<div>'.length, -'</div>'.length) : html;
    const lines = splitHtmlLines(inner);
    const wrappedLines = lines.map((line, index) => {
        const classes = ['dg-code-line', ...(lineClassNames[index] || [])].join(' ');
        return `<span class="${classes}">${line}</span>`;
    });
    const wrapperClass = hasFocus ? ' class="dg-code-focus"' : '';
    return `<div${wrapperClass}>${wrappedLines.join('\n')}</div>`;
}
