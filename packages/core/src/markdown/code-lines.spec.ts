import { Markdown } from './markdown';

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
});
