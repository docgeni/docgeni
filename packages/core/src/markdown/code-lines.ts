const LINE_RANGE_INFO_REGEX = /\{([\d\s,-]+)\}/g;
const LINE_RANGE_VALID_REGEX = /^\s*\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*\s*$/;
const LINE_NUMBERS_INFO_REGEX = /:(?:(no-line-numbers)|line-numbers(?:=(\d+))?)(?=$|[\s{:])/g;
const LINE_MARKER_REGEX = /(?:\/\/|#|\/\*|<!--|--)[ \t]*\[!code[ \t]+(highlight|focus|warning|error|\+\+|--)\][ \t]*(?:\*\/|-->)?[ \t]*$/;
const HTML_TOKEN_REGEX = /(<[^>]+>)|([^<]+)/g;
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

const LINE_ADD_CLASS = 'dg-code-line-add';
const LINE_REMOVE_CLASS = 'dg-code-line-remove';

const MARKER_CLASS_NAMES: Record<string, string> = {
    highlight: 'dg-code-line-highlighted',
    focus: 'dg-code-line-focus',
    warning: 'dg-code-line-warning',
    error: 'dg-code-line-error',
    '++': LINE_ADD_CLASS,
    '--': LINE_REMOVE_CLASS,
};

export interface ParsedCodeInfo {
    language: string;
    /** 1-based inclusive line ranges relative to the code block **/
    highlightedRanges: Array<[number, number]>;
    /** Per-block override from `:line-numbers` / `:no-line-numbers` **/
    lineNumbers?: boolean;
    /** First line number from `:line-numbers=<start>` **/
    lineNumberStart?: number;
}

export interface ProcessedCodeLines {
    code: string;
    lineClassNames: string[][];
    hasLineMarks: boolean;
    hasFocus: boolean;
}

export function isDiffLanguage(language: string): boolean {
    return language.toLowerCase() === 'diff';
}

export function parseCodeInfo(info?: string): ParsedCodeInfo {
    const rawInfo = (info || '').trim();
    const highlightedRanges: Array<[number, number]> = [];
    let lineNumbers: boolean | undefined;
    let lineNumberStart: number | undefined;

    let rest = rawInfo.replace(LINE_NUMBERS_INFO_REGEX, (_match, disabled: string | undefined, start: string | undefined) => {
        if (disabled) {
            lineNumbers = false;
            lineNumberStart = undefined;
        } else {
            lineNumbers = true;
            const startNumber = start === undefined ? 1 : Number.parseInt(start, 10);
            lineNumberStart = Number.isSafeInteger(startNumber) ? startNumber : 1;
        }
        return ' ';
    });
    rest = rest.replace(LINE_RANGE_INFO_REGEX, (match, value: string) => {
        if (!LINE_RANGE_VALID_REGEX.test(value)) {
            return match;
        }
        highlightedRanges.push(...parseLineRanges(value));
        return ' ';
    });
    const language = rest.trim().match(/^\S*/)?.[0] ?? '';
    return { language, highlightedRanges, lineNumbers, lineNumberStart };
}

function parseLineRanges(value: string): Array<[number, number]> {
    const ranges: Array<[number, number]> = [];
    value.split(',').forEach((part) => {
        const [startRaw, endRaw] = part.split('-');
        const start = Number.parseInt(startRaw.trim(), 10);
        const end = endRaw === undefined ? start : Number.parseInt(endRaw.trim(), 10);
        if (!Number.isFinite(start) || !Number.isFinite(end)) {
            return;
        }
        const from = Math.max(1, Math.min(start, end));
        const to = Math.max(start, end);
        if (to >= from) {
            ranges.push([from, to]);
        }
    });
    return ranges;
}

function addClassName(classNames: string[], className: string) {
    if (!classNames.includes(className)) {
        classNames.push(className);
    }
}

function isDiffFileHeader(lines: string[], index: number): boolean {
    const line = lines[index];
    if (/^---(?:\s|$)/.test(line)) {
        return /^\+\+\+(?:\s|$)/.test(lines[index + 1] ?? '');
    }
    if (/^\+\+\+(?:\s|$)/.test(line)) {
        return /^---(?:\s|$)/.test(lines[index - 1] ?? '');
    }
    return false;
}

function detectDiffClassName(lines: string[], index: number): string | undefined {
    const line = lines[index];
    if (isDiffFileHeader(lines, index)) {
        return undefined;
    }
    if (line.startsWith('+')) {
        return LINE_ADD_CLASS;
    }
    if (line.startsWith('-')) {
        return LINE_REMOVE_CLASS;
    }
    return undefined;
}

export function processCodeLineMarkers(code: string, highlightedRanges: Array<[number, number]>, language = ''): ProcessedCodeLines {
    const inputLines = code.replace(/\r\n?/g, '\n').split('\n');
    const lineClassNames: string[][] = inputLines.map(() => []);
    const diff = isDiffLanguage(language);

    const outputLines = inputLines.map((line, index) => {
        const classNames = lineClassNames[index];
        const markers: string[] = [];
        let cleanedLine = line;
        let markerMatch = LINE_MARKER_REGEX.exec(cleanedLine);
        while (markerMatch) {
            markers.unshift(MARKER_CLASS_NAMES[markerMatch[1]]);
            const beforeMarker = cleanedLine.slice(0, markerMatch.index).replace(/[ \t]+$/, '');
            cleanedLine = beforeMarker.trim() === '' ? '' : beforeMarker;
            markerMatch = LINE_MARKER_REGEX.exec(cleanedLine);
        }
        markers.forEach((className) => addClassName(classNames, className));
        if (diff && !classNames.includes(LINE_ADD_CLASS) && !classNames.includes(LINE_REMOVE_CLASS)) {
            const diffClassName = detectDiffClassName(inputLines, index);
            if (diffClassName) {
                addClassName(classNames, diffClassName);
            }
        }
        return cleanedLine;
    });

    highlightedRanges.forEach(([from, to]) => {
        const end = Math.min(to, lineClassNames.length);
        for (let lineNumber = from; lineNumber <= end; lineNumber++) {
            addClassName(lineClassNames[lineNumber - 1], MARKER_CLASS_NAMES.highlight);
        }
    });

    const hasFocus = lineClassNames.some((classes) => classes.includes('dg-code-line-focus'));
    return {
        code: outputLines.join('\n'),
        lineClassNames,
        hasLineMarks: lineClassNames.some((classes) => classes.length > 0),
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

export function wrapCodeLines(html: string, lineClassNames: string[][], hasFocus: boolean, lineNumberStart?: number): string {
    const hasWrapper = html.startsWith('<div>') && html.endsWith('</div>');
    const inner = hasWrapper ? html.slice('<div>'.length, -'</div>'.length) : html;
    const lines = splitHtmlLines(inner);
    const showLineNumbers = lineNumberStart !== undefined;
    const wrappedLines = lines.map((line, index) => {
        const classes = ['dg-code-line', ...(lineClassNames[index] || [])].join(' ');
        // Line numbers live in an attribute so that code textContent stays clean for copying.
        const lineAttr = showLineNumbers ? ` data-dg-line="${lineNumberStart + index}"` : '';
        return `<span class="${classes}"${lineAttr}>${line}</span>`;
    });
    const wrapperClass = hasFocus ? ' class="dg-code-focus"' : '';
    const digits = showLineNumbers ? Math.max(2, String(lineNumberStart + lines.length - 1).length) : 0;
    const wrapperStyle = showLineNumbers ? ` style="--dg-code-line-digits: ${digits}"` : '';
    return `<div${wrapperClass}${wrapperStyle}>${wrappedLines.join('\n')}</div>`;
}
