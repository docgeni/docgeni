import { Markdown } from './markdown';

describe('github alerts markdown extension', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should map all GitHub alert types to matching alert components', async () => {
        const cases: Array<[string, string, string]> = [
            ['NOTE', 'info', 'Note'],
            ['TIP', 'success', 'Tip'],
            ['IMPORTANT', 'primary', 'Important'],
            ['WARNING', 'warning', 'Warning'],
            ['CAUTION', 'danger', 'Caution'],
        ];
        for (const [marker, alertType, title] of cases) {
            const html = await Markdown.toHTML([`> [!${marker}]`, '> alert **content**'].join('\n'));
            expect(html).toContain(`<alert type="${alertType}">`);
            expect(html).toContain(`<div class="dg-alert-title">${title}</div>`);
            expect(html).toContain('<strong>content</strong>');
            expect(html).toContain('</alert>');
        }
    });

    it('should accept alert markers case-insensitively', async () => {
        const html = await Markdown.toHTML(['> [!note]', '> lower case marker'].join('\n'));
        expect(html).toContain('<alert type="info">');
        expect(html).toContain('<div class="dg-alert-title">Note</div>');
        expect(html).toContain('lower case marker');
    });

    it('should support multi-line content, lists and fenced code blocks', async () => {
        const html = await Markdown.toHTML(
            [
                '> [!WARNING]',
                '> First paragraph with [link](./guide).',
                '>',
                '> - item one',
                '> - item two',
                '>',
                '> ```ts',
                '> const value = 1;',
                '> ```',
            ].join('\n'),
        );
        expect(html).toContain('<alert type="warning">');
        expect(html).toContain('<p>First paragraph with <a href="./guide">link</a>.</p>');
        expect(html).toContain('<li>item one</li>');
        expect(html).toContain('<pre class="language-ts">');
        expect(html).toContain('<span class="token keyword">const</span>');
    });

    it('should keep regular blockquotes unchanged', async () => {
        const html = await Markdown.toHTML(['> ordinary quote', '> with two lines'].join('\n'));
        expect(html).toContain('<blockquote>');
        expect(html).toContain('<p>ordinary quote');
        expect(html).not.toContain('<alert');
    });

    it('should keep blockquotes with unknown markers unchanged', async () => {
        const html = await Markdown.toHTML(['> [!UNKNOWN]', '> not an alert'].join('\n'));
        expect(html).toContain('<blockquote>');
        expect(html).not.toContain('<alert');
    });

    it('should work inside containers and keep markdown containers working', async () => {
        const alertInContainer = await Markdown.toHTML(['::: tip', '> [!NOTE]', '> nested alert', ':::'].join('\n'));
        expect(alertInContainer).toContain('<alert type="success">');
        expect(alertInContainer).toContain('<alert type="info">');
        expect(alertInContainer).toContain('<div class="dg-alert-title">Note</div>');

        const containerInAlert = await Markdown.toHTML(['> [!IMPORTANT]', '> ::: danger', '> nested container', '> :::'].join('\n'));
        expect(containerInAlert).toContain('<alert type="primary">');
        expect(containerInAlert).toContain('<alert type="danger">');
        expect(containerInAlert).toContain('nested container');
    });
});
