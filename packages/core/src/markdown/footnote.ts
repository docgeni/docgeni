import { TokenizerAndRendererExtension } from 'marked';

export interface FootnoteRefToken {
    type: 'footnoteRef';
    raw: string;
    id: string;
}

export interface ExtractedFootnotes {
    content: string;
    definitions: Map<string, string>;
}

const FOOTNOTE_DEFINITION_RULE = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]*(.*)$/;
const FOOTNOTE_REF_RULE = /^\[\^([^\]\s]+)\]/;
const FENCE_START_RULE = /^ {0,3}(`{3,}|~{3,})/;
const INDENTED_LINE_RULE = /^(?: {4}|\t)/;

function stripIndent(line: string): string {
    return line.replace(/^(?: {4}|\t)/, '');
}

function isClosingFence(line: string, char: string, length: number): boolean {
    const escaped = char === '`' ? '`' : '~';
    return new RegExp(`^ {0,3}${escaped}{${length},}[ \\t]*$`).test(line);
}

export function extractFootnoteDefinitions(src: string): ExtractedFootnotes {
    const lines = src.split('\n');
    const definitions = new Map<string, string>();
    const keptLines: string[] = [];
    let activeFence: { char: string; length: number } | null = null;
    let index = 0;

    while (index < lines.length) {
        const originalLine = lines[index];
        const line = originalLine.replace(/\r$/, '');

        if (activeFence) {
            keptLines.push(originalLine);
            if (isClosingFence(line, activeFence.char, activeFence.length)) {
                activeFence = null;
            }
            index++;
            continue;
        }

        const fenceMatch = FENCE_START_RULE.exec(line);
        if (fenceMatch) {
            activeFence = { char: fenceMatch[1][0], length: fenceMatch[1].length };
            keptLines.push(originalLine);
            index++;
            continue;
        }

        const definitionMatch = FOOTNOTE_DEFINITION_RULE.exec(line);
        if (!definitionMatch) {
            keptLines.push(originalLine);
            index++;
            continue;
        }

        const id = definitionMatch[1];
        const definitionLines: string[] = [definitionMatch[2] ?? ''];
        index++;

        while (index < lines.length) {
            const nextOriginal = lines[index];
            const nextLine = nextOriginal.replace(/\r$/, '');

            if (FOOTNOTE_DEFINITION_RULE.test(nextLine)) {
                break;
            }

            if (nextLine.trim() === '') {
                let lookahead = index + 1;
                while (lookahead < lines.length && lines[lookahead].replace(/\r$/, '').trim() === '') {
                    lookahead++;
                }
                if (lookahead < lines.length && INDENTED_LINE_RULE.test(lines[lookahead].replace(/\r$/, ''))) {
                    definitionLines.push('');
                    index++;
                    continue;
                }
                break;
            }

            if (INDENTED_LINE_RULE.test(nextLine)) {
                definitionLines.push(stripIndent(nextLine));
                index++;
                continue;
            }

            break;
        }

        if (!definitions.has(id)) {
            definitions.set(id, definitionLines.join('\n').replace(/\n+$/, ''));
        }
        keptLines.push('');
    }

    return {
        content: keptLines.join('\n'),
        definitions,
    };
}

export const footnoteRef: TokenizerAndRendererExtension = {
    name: 'footnoteRef',
    level: 'inline',
    start(src: string) {
        return src.indexOf('[^') === -1 ? undefined : src.indexOf('[^');
    },
    tokenizer(src: string) {
        const match = FOOTNOTE_REF_RULE.exec(src);
        if (!match) {
            return;
        }
        const token: FootnoteRefToken = {
            type: 'footnoteRef',
            raw: match[0],
            id: match[1],
        };
        return token;
    },
    renderer(token: FootnoteRefToken) {
        const parserRenderer = (
            this as unknown as { parser?: { renderer?: { renderFootnoteReference?: (token: FootnoteRefToken) => string } } }
        ).parser?.renderer;
        if (parserRenderer && typeof parserRenderer.renderFootnoteReference === 'function') {
            return parserRenderer.renderFootnoteReference(token);
        }
        return token.raw;
    },
};
