import { loadFixture } from '../testing/fixture-loader';
import { parseCodeInfo, processCodeLineMarkers, wrapCodeLines } from './code-lines';
import { Markdown } from './markdown';

function fence(info: string, ...lines: string[]): string {
    return ['```' + info, ...lines, '```'].join('\n');
}

function codeText(html: string): string {
    const match = /<code[^>]*>([\s\S]*?)<\/code>/.exec(html);
    return (match?.[1] ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

function lineNumbers(html: string): number[] {
    return Array.from(html.matchAll(/data-dg-line="(\d+)"/g), (match) => Number(match[1]));
}

function lineClasses(html: string): string[] {
    return Array.from(html.matchAll(/<span class="dg-code-line ?([^"]*)"/g), (match) => match[1]);
}

describe('code line marks markdown extension', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should highlight lines from fence info ranges', async () => {
        const html = await Markdown.toHTML(
            ['```ts{2,4-5}', 'const a = 1;', 'const b = 2;', 'const c = 3;', 'const d = 4;', 'const e = 5;', '```'].join('\n'),
        );
        expect(html).toContain('<pre class="language-ts dg-code-has-line-marks">');
        expect(html).toContain('<span class="dg-code-line">');
        expect(html).toContain('<span class="dg-code-line dg-code-line-highlighted">');
        expect(html.match(/dg-code-line-highlighted/g)?.length).toBe(3);
        expect(html).toContain('<span class="token number">2</span>');
        expect(html).not.toContain('{2,4-5}');
    });

    it('should support VitePress style line highlight markers and strip markers from output', async () => {
        const html = await Markdown.toHTML(['```ts', 'const a = 1; // [!code highlight]', 'const b = 2;', '```'].join('\n'));
        expect(html).toContain('<span class="dg-code-line dg-code-line-highlighted">');
        expect(html.replace(/<[^>]+>/g, '')).toContain('const a = 1;');
        expect(html).not.toContain('[!code highlight]');
    });

    it('should support focus, warning, error and diff line markers', async () => {
        const html = await Markdown.toHTML(
            [
                '```ts',
                'const focused = 1; // [!code focus]',
                'const warning = 2; // [!code warning]',
                'const error = 3; // [!code error]',
                'const removed = 4; // [!code --]',
                'const added = 5; // [!code ++]',
                '```',
            ].join('\n'),
        );
        expect(html).toContain('<pre class="language-ts dg-code-has-line-marks dg-code-focus">');
        expect(html).toContain('<div class="dg-code-focus">');
        expect(html).toContain('dg-code-line-focus');
        expect(html).toContain('dg-code-line-warning');
        expect(html).toContain('dg-code-line-error');
        expect(html).toContain('dg-code-line-remove');
        expect(html).toContain('dg-code-line-add');
        expect(html).not.toContain('[!code');
    });

    it('should keep highlighted tokens valid across marked lines', async () => {
        const html = await Markdown.toHTML(['```ts{1}', 'const a = 1;', 'const b = 2;', '```'].join('\n'));
        expect(html).toContain('<span class="dg-code-line dg-code-line-highlighted">');
        expect(html).toContain('<span class="token keyword">const</span>');
        expect(html).toContain('<span class="dg-code-line"><span class="token keyword">const</span>');
    });

    it('should keep line marks working with code-group', async () => {
        const html = await Markdown.toHTML(
            ['::: code-group', '```ts{1} [main.ts]', 'const a = 1;', 'const b = 2;', '```', ':::'].join('\n'),
        );
        expect(html).toContain('<tab label="main.ts">');
        expect(html).toContain('dg-code-line-highlighted');
        expect(html.replace(/<[^>]+>/g, '')).toContain('const a = 1;');
    });

    it('should not change plain code blocks without line marks', async () => {
        const html = await Markdown.toHTML(['```ts', 'const a = 1;', '```'].join('\n'));
        expect(html).toContain('<pre class="language-ts">');
        expect(html).not.toContain('dg-code-line');
        expect(html).not.toContain('dg-code-has-line-marks');
    });

    describe('fence info parsing', () => {
        it('should parse language, ranges and line number flags in any order', () => {
            expect(parseCodeInfo('ts{1,3-5}:line-numbers=10')).toEqual({
                language: 'ts',
                highlightedRanges: [
                    [1, 1],
                    [3, 5],
                ],
                lineNumbers: true,
                lineNumberStart: 10,
            });
            expect(parseCodeInfo('ts:line-numbers {2}')).toEqual({
                language: 'ts',
                highlightedRanges: [[2, 2]],
                lineNumbers: true,
                lineNumberStart: 1,
            });
            expect(parseCodeInfo('js { 4-2, 1 } :no-line-numbers')).toEqual({
                language: 'js',
                highlightedRanges: [
                    [2, 4],
                    [1, 1],
                ],
                lineNumbers: false,
                lineNumberStart: undefined,
            });
            expect(parseCodeInfo(':line-numbers').language).toBe('');
            expect(parseCodeInfo(undefined)).toEqual({
                language: '',
                highlightedRanges: [],
                lineNumbers: undefined,
                lineNumberStart: undefined,
            });
        });

        it('should ignore invalid and out of bounds ranges', async () => {
            expect(parseCodeInfo('ts{1,,2}').highlightedRanges).toEqual([]);
            expect(parseCodeInfo('ts{0}').highlightedRanges).toEqual([]);
            expect(parseCodeInfo('ts:line-numbers=-1').lineNumbers).toBeUndefined();
            expect(parseCodeInfo('ts:line-numbersx').lineNumbers).toBeUndefined();

            const html = await Markdown.toHTML(fence('ts{8-9}', 'const a = 1;'));
            expect(html).toContain('<pre class="language-ts">');
            expect(html).not.toContain('dg-code-line');

            const huge = await Markdown.toHTML(fence('ts{1-99999999999}', 'a', 'b'));
            expect(lineClasses(huge)).toEqual(['dg-code-line-highlighted', 'dg-code-line-highlighted']);
        });
    });

    describe('line markers', () => {
        const markers: Array<[string, string]> = [
            ['highlight', 'dg-code-line-highlighted'],
            ['focus', 'dg-code-line-focus'],
            ['warning', 'dg-code-line-warning'],
            ['error', 'dg-code-line-error'],
            ['++', 'dg-code-line-add'],
            ['--', 'dg-code-line-remove'],
        ];
        const comments: Array<[string, string, string]> = [
            ['ts', '// ', ''],
            ['python', '# ', ''],
            ['css', '/* ', ' */'],
            ['html', '<!-- ', ' -->'],
            ['sql', '-- ', ''],
        ];

        it('should support every marker in each comment style and strip the comment', async () => {
            for (const [language, open, close] of comments) {
                for (const [marker, className] of markers) {
                    const html = await Markdown.toHTML(fence(language, `value = 1 ${open}[!code ${marker}]${close}`));
                    expect(lineClasses(html)).withContext(`${language} ${marker}`).toEqual([className]);
                    expect(codeText(html)).withContext(`${language} ${marker}`).toBe('value = 1');
                }
            }
        });

        it('should combine ranges with multiple markers on the same line', async () => {
            const html = await Markdown.toHTML(
                fence('ts{1}', 'const a = 1; // [!code ++] // [!code focus]', 'const b = 2; // [!code highlight] // [!code highlight]'),
            );
            expect(lineClasses(html)).toEqual(['dg-code-line-add dg-code-line-focus dg-code-line-highlighted', 'dg-code-line-highlighted']);
            expect(codeText(html)).toBe('const a = 1;\nconst b = 2;');
            expect(html).toContain('dg-code-focus');
        });

        it('should keep marker-only, empty and indented lines aligned', async () => {
            const html = await Markdown.toHTML(fence('ts{3}', 'const a = 1;', '    // [!code error]', '', '    const b = 2;'));
            expect(lineClasses(html)).toEqual(['', 'dg-code-line-error', 'dg-code-line-highlighted', '']);
            expect(codeText(html)).toBe('const a = 1;\n\n\n    const b = 2;');
        });

        it('should leave unknown markers untouched', () => {
            const result = processCodeLineMarkers('a // [!code unknown]', []);
            expect(result.code).toBe('a // [!code unknown]');
            expect(result.hasLineMarks).toBe(false);
        });

        it('should escape HTML in marked lines without a language', async () => {
            const html = await Markdown.toHTML(fence('', '<b>bold</b> <!-- [!code warning] -->', '', 'next'));
            expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;');
            expect(lineClasses(html)).toEqual(['dg-code-line-warning', '', '']);
            expect(codeText(html)).toBe('<b>bold</b>\n\nnext');
        });

        it('should close and reopen multi-line tokens', () => {
            const html = wrapCodeLines('<div><span class="token comment">a\nb</span></div>', [[], []], false);
            expect(html).toBe(
                '<div><span class="dg-code-line"><span class="token comment">a</span></span>\n' +
                    '<span class="dg-code-line"><span class="token comment">b</span></span></div>',
            );
        });
    });

    describe('line numbers', () => {
        afterEach(() => {
            Markdown.initializeConfig();
        });

        it('should be disabled by default', async () => {
            const html = await Markdown.toHTML(fence('ts', 'const a = 1;'));
            expect(html).not.toContain('dg-code-line-numbers');
            expect(html).not.toContain('data-dg-line');
        });

        it('should follow the global config and per-block overrides', async () => {
            Markdown.initializeConfig({ lineNumbers: true });
            const enabled = await Markdown.toHTML(fence('ts', 'const a = 1;', '', 'const b = 2;'));
            expect(enabled).toContain('<pre class="language-ts dg-code-line-numbers">');
            expect(lineNumbers(enabled)).toEqual([1, 2, 3]);
            expect(codeText(enabled)).toBe('const a = 1;\n\nconst b = 2;');

            const disabled = await Markdown.toHTML(fence('ts:no-line-numbers', 'const a = 1;'));
            expect(disabled).toContain('<pre class="language-ts">');
            expect(disabled).not.toContain('data-dg-line');

            Markdown.initializeConfig({ lineNumbers: false });
            const forced = await Markdown.toHTML(fence(':line-numbers', 'plain'));
            expect(forced).toContain('<pre class="dg-code-line-numbers">');
            expect(lineNumbers(forced)).toEqual([1]);
            expect(codeText(forced)).toBe('plain');
        });

        it('should support a custom start line and size the gutter', async () => {
            const html = await Markdown.toHTML(fence('ts:line-numbers=99', 'a', 'b'));
            expect(lineNumbers(html)).toEqual([99, 100]);
            expect(html).toContain('style="--dg-code-line-digits: 3"');
            expect(html).toContain('<span class="lang">ts</span>');

            expect(lineNumbers(await Markdown.toHTML(fence('ts:line-numbers=0', 'a')))).toEqual([0]);
        });

        it('should combine line numbers with ranges, focus and markers', async () => {
            const html = await Markdown.toHTML(
                fence('ts{2}:line-numbers=10', 'const a = 1;', 'const b = 2; // [!code focus]', 'const c = 3; // [!code error]'),
            );
            expect(html).toContain('<pre class="language-ts dg-code-has-line-marks dg-code-focus dg-code-line-numbers">');
            expect(html).toContain('<div class="dg-code-focus" style="--dg-code-line-digits: 2">');
            expect(lineNumbers(html)).toEqual([10, 11, 12]);
            expect(lineClasses(html)).toEqual(['', 'dg-code-line-focus dg-code-line-highlighted', 'dg-code-line-error']);
            expect(codeText(html)).toBe('const a = 1;\nconst b = 2;\nconst c = 3;');
        });

        it('should render numbered blocks inside code-group', async () => {
            Markdown.initializeConfig({ lineNumbers: true });
            const html = await Markdown.toHTML(
                [
                    '::: code-group',
                    fence('ts{1}:line-numbers=3 [a]', 'const a = 1; // [!code focus]'),
                    '',
                    fence('js:no-line-numbers', 'b'),
                    '',
                    fence('ts:line-numbers=5', 'c'),
                    ':::',
                ].join('\n'),
            );
            expect(lineNumbers(html)).toEqual([3, 5]);
            expect(lineClasses(html)).toEqual(['dg-code-line-focus dg-code-line-highlighted', '']);
            expect(html).toContain('<pre class="language-js">');
            expect(html).toContain('<tab label="ts">');
        });
    });

    describe('diff blocks', () => {
        it('should highlight diff and mark added and removed lines', async () => {
            const lines = [
                'diff --git a/app.ts b/app.ts',
                '--- a/app.ts',
                '+++ b/app.ts',
                '@@ -1,2 +1,2 @@',
                ' const a = 1;',
                '-const b = 2;',
                '+const b = 3;',
            ];
            const html = await Markdown.toHTML(fence('diff', ...lines));
            expect(html).toContain('<pre class="language-diff dg-code-has-line-marks dg-code-diff">');
            expect(html).toContain('<span class="token deleted">-const b = 2;</span>');
            expect(html).toContain('<span class="token inserted">+const b = 3;</span>');
            expect(lineClasses(html)).toEqual(['', '', '', '', '', 'dg-code-line-remove', 'dg-code-line-add']);
            expect(codeText(html)).toBe(lines.join('\n'));
        });

        it('should respect explicit markers, ranges and line numbers in diff blocks', async () => {
            const html = await Markdown.toHTML(
                fence('diff{1}:line-numbers', '-removed', '+added /* [!code focus] */', 'context // [!code ++]', '+forced // [!code --]'),
            );
            expect(lineClasses(html)).toEqual([
                'dg-code-line-remove dg-code-line-highlighted',
                'dg-code-line-focus dg-code-line-add',
                'dg-code-line-add',
                'dg-code-line-remove',
            ]);
            expect(lineNumbers(html)).toEqual([1, 2, 3, 4]);
            expect(codeText(html)).toBe('-removed\n+added\ncontext\n+forced');
        });

        it('should not treat + and - prefixes of other languages as diff', async () => {
            const html = await Markdown.toHTML(fence('yaml', '- item'));
            expect(html).not.toContain('dg-code-line');
        });

        it('should render diff blocks inside code-group', async () => {
            const html = await Markdown.toHTML(['::: code-group', fence('diff [changes]', '-old', '+new'), ':::'].join('\n'));
            expect(lineClasses(html)).toEqual(['dg-code-line-remove', 'dg-code-line-add']);
        });
    });

    describe('embedded code', () => {
        afterEach(() => {
            Markdown.initializeConfig();
        });

        async function embed(src: string) {
            const fixture = await loadFixture('markdown-code-lines');
            return Markdown.toHTML(`<embed src="${src}"></embed>`, { absFilePath: fixture.getSrcPath('index.md') });
        }

        it('should apply markers from embedded source files', async () => {
            const html = await embed('./snippet.ts#demo');
            expect(lineClasses(html)).toEqual(['dg-code-line-highlighted', 'dg-code-line-focus', '']);
            expect(codeText(html)).toBe('const first = 1;\nconst second = 2;\nconst third = 3;');
        });

        it('should honor global line numbers for embedded source files', async () => {
            Markdown.initializeConfig({ lineNumbers: true });
            const html = await embed('./snippet.ts#L2-L3');
            expect(lineNumbers(html)).toEqual([1, 2]);
            expect(lineClasses(html)).toEqual(['dg-code-line-highlighted', 'dg-code-line-focus']);
        });

        it('should mark embedded diff files', async () => {
            const html = await embed('./change.diff');
            expect(html).toContain('dg-code-diff');
            expect(lineClasses(html)).toEqual(['', '', '', 'dg-code-line-remove', 'dg-code-line-add']);
        });

        it('should keep fence options of embedded Markdown', async () => {
            const html = await embed('./partial.md');
            expect(lineNumbers(html)).toEqual([5, 6]);
            expect(lineClasses(html)).toEqual(['dg-code-line-warning dg-code-line-highlighted', '']);
        });
    });
});
