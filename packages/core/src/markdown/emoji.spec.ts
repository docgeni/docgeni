import { Markdown } from './markdown';

describe('built-in emoji markdown extension', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should resolve known emoji shortcodes without extra configuration', async () => {
        const html = await Markdown.toHTML('Hello :smile: :heart: :tada: :rocket:');
        expect(html).toContain('Hello 😄 ❤️ 🎉 🚀');
        expect(html).not.toContain(':smile:');
    });

    it('should resolve aliases and plus/minus shortcodes', async () => {
        const html = await Markdown.toHTML(':+1: :-1: :thumbsup: :thumbsdown: :100: :white_check_mark:');
        expect(html).toContain('👍 👎 👍 👎 💯 ✅');
    });

    it('should keep unknown shortcodes unchanged', async () => {
        const html = await Markdown.toHTML('Unknown :not_an_emoji: and :another_missing_one: stay.');
        expect(html).toContain('Unknown :not_an_emoji: and :another_missing_one: stay.');
    });

    it('should not parse emoji shortcodes inside inline code or fenced code blocks', async () => {
        const html = await Markdown.toHTML(['Inline `:smile:` stays.', '', '```text', ':rocket: stays', '```'].join('\n'));
        expect(html).toContain('<code>:smile:</code>');
        expect(html).toContain('<pre class="language-text">');
        expect(html).toContain('rocket');
        expect(html).not.toContain('😄');
        expect(html).not.toContain('🚀');
    });

    it('should still keep URLs and containers working', async () => {
        const html = await Markdown.toHTML(['::: warning', 'See https://example.com/:smile: and :warning:', ':::'].join('\n'));
        expect(html).toContain('<alert type="warning">');
        expect(html).toContain('https://example.com/:smile');
        expect(html).not.toContain('😄');
        expect(html).toContain('and ⚠️');
    });
});
