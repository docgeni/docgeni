import { Markdown } from './markdown';

describe('footnote markdown extension', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should render footnote references, definitions and back links', async () => {
        const html = await Markdown.toHTML(['Here is a footnote[^1].', '', '[^1]: This is the **footnote** content.'].join('\n'));
        expect(html).toContain('<sup class="dg-footnote-ref" id="fnref-1"><a href="#fn-1">1</a></sup>');
        expect(html).toContain('<section class="dg-footnotes" aria-label="Footnotes">');
        expect(html).toContain('<li id="fn-1" class="dg-footnote-item">');
        expect(html).toContain('This is the <strong>footnote</strong> content.');
        expect(html).toContain('href="#fnref-1" class="dg-footnote-backref"');
        expect(html.indexOf('<section class="dg-footnotes"')).toBeGreaterThan(html.indexOf('<p>Here is a footnote'));
    });

    it('should number named footnotes by first reference order regardless of definition order', async () => {
        const html = await Markdown.toHTML(
            ['First[^later] and second[^earlier].', '', '[^earlier]: Earlier definition.', '[^later]: Later definition.'].join('\n'),
        );
        expect(html).toContain('id="fnref-later"><a href="#fn-later">1</a>');
        expect(html).toContain('id="fnref-earlier"><a href="#fn-earlier">2</a>');
        expect(html.indexOf('id="fn-later"')).toBeLessThan(html.indexOf('id="fn-earlier"'));
    });

    it('should support multiple references to the same footnote with multiple back links', async () => {
        const html = await Markdown.toHTML(['First[^1], second[^1].', '', '[^1]: Shared footnote.'].join('\n'));
        expect(html).toContain('id="fnref-1"');
        expect(html).toContain('id="fnref-1-2"');
        expect(html).toContain('href="#fnref-1"');
        expect(html).toContain('href="#fnref-1-2"');
        expect(html.match(/class="dg-footnote-item"/g)?.length).toBe(1);
    });

    it('should support multi-line and multi-paragraph footnote definitions', async () => {
        const html = await Markdown.toHTML(
            [
                'Read more[^long].',
                '',
                '[^long]: First paragraph line one',
                '    continued on the next line.',
                '',
                '    Second paragraph with `code`.',
            ].join('\n'),
        );
        expect(html).toContain('<p>First paragraph line one\ncontinued on the next line.</p>');
        expect(html).toContain('<p>Second paragraph with <code>code</code>.');
        expect(html).toContain('href="#fnref-long"');
    });

    it('should keep unknown footnote references as written', async () => {
        const html = await Markdown.toHTML('Missing note[^missing].');
        expect(html).toContain('Missing note[^missing].');
        expect(html).not.toContain('dg-footnotes');
    });

    it('should not render unreferenced footnote definitions', async () => {
        const html = await Markdown.toHTML(['Visible text.', '', '[^unused]: Hidden footnote.'].join('\n'));
        expect(html).not.toContain('Hidden footnote.');
        expect(html).not.toContain('dg-footnotes');
    });

    it('should not extract footnote definitions inside fenced code blocks', async () => {
        const html = await Markdown.toHTML(['```md', '[^1]: code, not a definition', '```', '', 'Text[^1].'].join('\n'));
        expect(html).toContain('<pre class="language-md">');
        expect(html).toContain('a definition');
        expect(html).toContain('Text[^1].');
        expect(html).not.toContain('dg-footnotes');
    });

    it('should work together with containers and emoji', async () => {
        const html = await Markdown.toHTML(
            ['::: tip', 'Tip with note[^1] :tada:', ':::', '', '[^1]: Footnote **inside** container test.'].join('\n'),
        );
        expect(html).toContain('<alert type="success">');
        expect(html).toContain('🎉');
        expect(html).toContain('id="fnref-1"');
        expect(html).toContain('id="fn-1"');
    });
});
