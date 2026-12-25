import { highlightText } from './highlight.pipe';

describe('highlight', () => {
    it('should highlight matched keyword case-insensitively', () => {
        expect(highlightText('search', 'Local Search search SEARCH')).toBe(
            'Local <span class="dg-word-highlight">Search</span> <span class="dg-word-highlight">search</span> <span class="dg-word-highlight">SEARCH</span>',
        );
    });

    it('should highlight every whitespace separated keyword', () => {
        expect(highlightText('token 配置', '通过 token 与环境配置完成')).toBe(
            '通过 <span class="dg-word-highlight">token</span> 与环境<span class="dg-word-highlight">配置</span>完成',
        );
    });

    it('should escape keyword regex special characters', () => {
        expect(highlightText('a+b (test)', 'value a+b (test) end')).toBe(
            'value <span class="dg-word-highlight">a+b</span> <span class="dg-word-highlight">(test)</span> end',
        );
    });

    it('should escape html in text and keywords', () => {
        expect(highlightText('<tag>', 'use <tag> & "quotes"')).toBe(
            'use <span class="dg-word-highlight">&lt;tag&gt;</span> &amp; &quot;quotes&quot;',
        );
        expect(highlightText('', '<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
    });

    it('should return escaped text when keywords are empty', () => {
        expect(highlightText('   ', 'plain <b>text</b>')).toBe('plain &lt;b&gt;text&lt;/b&gt;');
    });
});
