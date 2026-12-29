import { Markdown } from './markdown';

describe('containers markdown extension', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should render VitePress-style containers as alerts with parsed markdown content', async () => {
        const html = await Markdown.toHTML(['::: tip', 'This is **tip**', ':::'].join('\n'));
        expect(html).toContain('<alert type="success">');
        expect(html).toContain('<strong>tip</strong>');
        expect(html).toContain('</alert>');
    });

    it('should map container types to matching alert types', async () => {
        const demo = await Markdown.toHTML(['::: info', 'info', ':::'].join('\n'));
        expect(demo).toContain('<alert type="info">');

        const warning = await Markdown.toHTML(['::: warning', 'warning', ':::'].join('\n'));
        expect(warning).toContain('<alert type="warning">');

        const danger = await Markdown.toHTML(['::: danger', 'danger', ':::'].join('\n'));
        expect(danger).toContain('<alert type="danger">');

        const details = await Markdown.toHTML(['::: details', 'details', ':::'].join('\n'));
        expect(details).toContain('<details class="dg-details">');
        expect(details).toContain('<summary>Details</summary>');
    });

    it('should render custom title and details title', async () => {
        const html = await Markdown.toHTML(['::: warning [Custom Title]', 'content', ':::'].join('\n'));
        expect(html).toContain('<alert type="warning"><div class="dg-alert-title">Custom Title</div>');

        const plainTitle = await Markdown.toHTML(['::: tip Plain Title', 'content', ':::'].join('\n'));
        expect(plainTitle).toContain('<alert type="success"><div class="dg-alert-title">Plain Title</div>');

        const details = await Markdown.toHTML(['::: details Show more', 'hidden content', ':::'].join('\n'));
        expect(details).toContain('<summary>Show more</summary>');
        expect(details).toContain('<p>hidden content</p>');
    });

    it('should support nested containers with longer fences', async () => {
        const html = await Markdown.toHTML([':::: warning Outer', '::: info Inner', 'inner **content**', ':::', '::::'].join('\n'));
        expect(html).toContain('<alert type="warning"><div class="dg-alert-title">Outer</div>');
        expect(html).toContain('<alert type="info"><div class="dg-alert-title">Inner</div>');
        expect(html).toContain('<strong>content</strong>');
    });

    it('should parse fenced code blocks inside containers', async () => {
        const html = await Markdown.toHTML(['::: tip', '```ts', 'const value = 1;', '```', ':::'].join('\n'));
        expect(html).toContain('<alert type="success">');
        expect(html).toContain('<pre class="language-ts">');
        expect(html).toContain('<span class="token keyword">const</span>');
    });

    it('should keep code-group working', async () => {
        const html = await Markdown.toHTML(['::: code-group', '```bash [npm]', 'npm i', '```', ':::'].join('\n'));
        expect(html).toContain('<tabs mode="code-group">');
        expect(html).toContain('<tab label="npm">');
    });
});
