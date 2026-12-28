import { loadFixture, FixtureResult } from '../testing/fixture-loader';
import { Markdown } from './markdown';
import { strings } from '@docgeni/toolkit';

describe('markdown', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should call markdown config with marked instance in initializeConfig', () => {
        const config = jasmine.createSpy('markdownConfig');
        Markdown.initializeConfig({ config });
        expect(config).toHaveBeenCalled();
        expect(typeof config.calls.mostRecent().args[0].parse).toBe('function');
    });

    it('should get correct result for base and ng command', async () => {
        const data = ['```bash', 'ng add alib', '```'].join('\n');
        const result = await Markdown.toHTML(data);
        expect(result).not.toContain('%20');
        expect(result).toContain(`<span class="token function">ng</span>`);
    });

    it('should render language label and code-copy inside code-block-actions', async () => {
        const result = await Markdown.toHTML(['```typescript', 'const a = 1;', '```'].join('\n'));
        expect(result).toContain('<span class="code-block-actions">');
        expect(result).toContain('<span class="lang">typescript');
        expect(result).toContain('<code-copy></code-copy>');
        expect(result).toContain('<pre class="language-typescript">');
        expect(result).toContain('<code class="language-typescript">');
    });

    describe('full', () => {
        let fixture: FixtureResult;

        beforeAll(async () => {
            fixture = await loadFixture('markdown-full');
        });

        it('should transform full marked success', async () => {
            const output = await Markdown.toHTML(fixture.src['hello.md'], {
                absFilePath: fixture.getSrcPath('hello.md'),
            });
            expect(output).toContain(`This is an <h1> tag`);
            expect(output).toContain(`This is an <h2> tag`);
            expect(output).toContain(`<example name="my-example" ></example>`);
        });

        it('should transform custom tag success', async () => {
            const output = await Markdown.toHTML('<label><div>content</div></label>', {});
            expect(output).toContain(`<div class="dg-paragraph"><label><div>content</div></label></div>`);
        });
    });

    describe('link', () => {
        it('should renderer link success', async () => {
            const output = await Markdown.toHTML('[book](./book)', {});
            expect(output).toContain(`<a href="./book">book</a>`);
        });

        it('should add target="_blank" for external link', async () => {
            const output = await Markdown.toHTML('[book](http://pingcode.com/book)', {});
            expect(output).toContain(`<a target="_blank" href="http://pingcode.com/book">book</a>`);
        });
    });

    describe('embed', () => {
        let fixture: FixtureResult;

        beforeAll(async () => {
            fixture = await loadFixture('markdown-embed');
        });

        it('should transform embed success', async () => {
            const output = await Markdown.toHTML(fixture.src['hello.md'], { absFilePath: fixture.getSrcPath('hello.md') });
            expect(strings.compatibleNormalize(output).trim()).toEqual(fixture.getOutputContent('hello.html', true));
        });

        it('should throw error when embed ref self', async () => {
            const output = await Markdown.toHTML(fixture.src['embed-self.md'], { absFilePath: fixture.getSrcPath('embed-self.md') });
            expect(output).toContain(`<div embed src="./embed-self.md">can't resolve path ./embed-self.md</div>`);
        });

        it('should throw error when embed ref-not-found.md', async () => {
            const output = await Markdown.toHTML(fixture.src['not-found.md'], { absFilePath: fixture.getSrcPath('not-found.md') });
            expect(output).toContain(`<div embed src="./ref-not-found.md">can't resolve path ./ref-not-found.md</div>`);
        });
    });

    describe('heading', () => {
        it('should get correct headings', async () => {
            const result = await Markdown.compile(`
# heading1
# heading2
`);
            expect(result.html).toContain(`<h1 id="heading1" class="docs-header-link">heading1</h1>`);
            expect(result.html).toContain(`<h1 id="heading2" class="docs-header-link">heading2</h1>`);
            expect(result.html).not.toContain('header-anchor');
            expect(result.headings?.length).toEqual(2);
            expect(result.headings).toEqual([
                { id: 'heading1', name: 'heading1', level: 1, type: 'h1' },
                { id: 'heading2', name: 'heading2', level: 1, type: 'h1' },
            ]);
        });

        it('should get correct headings when contains link', async () => {
            const result = await Markdown.compile(`# heading1 <a href="https://example.com">Link</a>`);
            expect(result.html).toContain(
                `<h1 id="heading1-link" class="docs-header-link">heading1 <a href="https://example.com">Link</a></h1>`,
            );
            expect(result.html).not.toContain('header-anchor');
            expect(result.headings?.length).toEqual(1);
            expect(result.headings).toEqual([
                {
                    id: 'heading1-link',
                    name: 'heading1 Link',
                    level: 1,
                    type: 'h1',
                },
            ]);
        });

        it('should keep chinese heading ids readable without visible anchor links', async () => {
            const result = await Markdown.compile(`## 中文标题：快速开始！`);
            expect(result.html).toContain(`<h2 id="中文标题-快速开始" class="docs-header-link">中文标题：快速开始！</h2>`);
            expect(result.html).not.toContain('header-anchor');
            expect(result.headings).toEqual([{ id: '中文标题-快速开始', name: '中文标题：快速开始！', level: 2, type: 'h2' }]);
        });

        it('should strip inline formatting and html entities from heading slug', async () => {
            const result = await Markdown.compile(`## Café &amp; **Déjà** \`Vu\` <span>!</span>`);
            expect(result.headings).toEqual([{ id: 'cafe-deja-vu', name: 'Café & Déjà Vu !', level: 2, type: 'h2' }]);
            expect(result.html).toContain(`<h2 id="cafe-deja-vu" class="docs-header-link">`);
        });

        it('should append suffixes for duplicate headings', async () => {
            const result = await Markdown.compile(`
## 安装
## 安装
## 安装
`);
            expect(result.headings?.map((heading) => heading.id)).toEqual(['安装', '安装-1', '安装-2']);
            expect(result.html).toContain(`<h2 id="安装" class="docs-header-link">`);
            expect(result.html).toContain(`<h2 id="安装-1" class="docs-header-link">`);
            expect(result.html).toContain(`<h2 id="安装-2" class="docs-header-link">`);
        });

        it('should support custom heading anchors and hide the marker in heading and toc name', async () => {
            const result = await Markdown.compile(`
## 安装指南 {#install}
## 覆盖安装 {#install}
`);
            expect(result.headings).toEqual([
                { id: 'install', name: '安装指南', level: 2, type: 'h2' },
                { id: 'install-1', name: '覆盖安装', level: 2, type: 'h2' },
            ]);
            expect(result.html).toContain(`<h2 id="install" class="docs-header-link">安装指南</h2>`);
            expect(result.html).not.toContain('header-anchor');
            expect(result.html).not.toContain('{#install}');
            expect(result.html).toContain('安装指南');
            expect(result.html).toContain('覆盖安装');
        });

        it('should fallback to section id for headings without letters or numbers', async () => {
            const result = await Markdown.compile(`
## ！？
## ！！！
`);
            expect(result.headings?.map((heading) => heading.id)).toEqual(['section', 'section-1']);
        });

        it('should get one header when content + code snippet,', async () => {
            /**
             * marked v4.2.3 有一个破坏性更改，导致代码也解析成了标题
             * 参考: https://github.com/markedjs/marked/issues/2735
             */
            const result = await Markdown.compile(`
## heading1
对于普通页面文档，想要自定义路由，设置标题，可以使用名为。
\`\`\`markdown
---
title: Button Base
name: basic
order: 1
---
\`\`\``);
            expect(result.headings?.length).toBe(1);
            expect(result.headings![0]).toEqual({ id: 'heading1', name: 'heading1', level: 2, type: 'h2' });
        });
    });
});

describe('markdown embed snippets', () => {
    beforeAll(() => {
        Markdown.initializeConfig();
    });

    it('should embed source file as highlighted code and support full source embed', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./snippet.ts#demo"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('<div embed src="./snippet.ts"><pre class="language-typescript">');
        expect(output).toContain('demo');
        expect(output).not.toContain('other');
        expect(output).not.toContain('outside');
        expect(output).not.toContain('#region');
    });

    it('should embed only content inside source region and strip region markers', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./nested.ts#outer"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('outer');
        expect(output).toContain('inner');
        expect(output).toContain('outerEnd');
        expect(output).not.toContain('outside');
        expect(output).not.toContain('#region');
        expect(output).not.toContain('#endregion');
    });

    it('should embed source line range as highlighted code', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./snippet.ts#L2"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('language-typescript');
        expect(output).toContain('demo');
        expect(output).not.toContain('other');
        expect(output).not.toContain('outside');
        expect(output).not.toContain('#region');
    });

    it('should embed markdown by heading including child headings', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./guide.md#install"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('Install body.');
        expect(output).toContain('Prereq body.');
        expect(output).toContain('id="install"');
        expect(output).not.toContain('Usage body.');
        expect(output).not.toContain('Duplicate heading body.');
        expect(output).not.toContain('title: Guide');
    });

    it('should embed markdown by region marker and title matching', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(
            `<embed src="./guide.md#tips"></embed><embed src="./guide.md#region:tips"></embed><embed src="./guide.md#Install"></embed>`,
            { absFilePath: fixture.getSrcPath('source-embed.md') },
        );
        expect(output).toContain('Tips region body.');
        expect(output).toContain('Install body.');
        expect(output).not.toContain('Usage body.');
        expect(output).not.toContain('#region');
    });

    it('should resolve explicit heading, duplicate heading and report missing fragments', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(
            `<embed src="./guide.md#heading:Usage"></embed><embed src="./guide.md#install-1"></embed><embed src="./guide.md#missing"></embed><embed src="./snippet.ts#missing"></embed><embed src="./nested.ts#heading:outer"></embed>`,
            { absFilePath: fixture.getSrcPath('source-embed.md') },
        );
        expect(output).toContain('Duplicate heading body.');
        expect(output).toContain('Usage body.');
        expect(output).toContain(`can't resolve fragment missing in ./guide.md`);
        expect(output).toContain(`<div embed src="./snippet.ts">can't resolve region missing in ./snippet.ts</div>`);
        expect(output).toContain(`heading selection is only supported for Markdown files`);
    });
});
