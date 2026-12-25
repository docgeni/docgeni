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
            expect(result.html).toContain(`<h1 id="heading1" class="docs-header-link">`);
            expect(result.html).toContain(`<h1 id="heading2" class="docs-header-link">`);
            expect(result.html).toContain(`<a class="header-anchor" href="#heading1" aria-label="Permalink to &quot;heading1&quot;">#</a>`);
            expect(result.headings?.length).toEqual(2);
            expect(result.headings).toEqual([
                { id: 'heading1', name: 'heading1', level: 1, type: 'h1' },
                { id: 'heading2', name: 'heading2', level: 1, type: 'h1' },
            ]);
        });

        it('should get correct headings when contains link', async () => {
            const result = await Markdown.compile(`# heading1 <a href="https://example.com">Link</a>`);
            expect(result.html).toContain(`<h1 id="heading1-link" class="docs-header-link">`);
            expect(result.html).toContain(
                `<a class="header-anchor" href="#heading1-link" aria-label="Permalink to &quot;heading1 Link&quot;">#</a>`,
            );
            expect(result.html).toContain(`heading1 <a href="https://example.com">Link</a>`);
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

        it('should keep chinese heading ids readable and generate visible anchor links', async () => {
            const result = await Markdown.compile(`## 中文标题：快速开始！`);
            expect(result.html).toContain(`<h2 id="中文标题-快速开始" class="docs-header-link">`);
            expect(result.html).toContain(
                `<a class="header-anchor" href="#中文标题-快速开始" aria-label="Permalink to &quot;中文标题：快速开始！&quot;">#</a>`,
            );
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
            expect(result.html).toContain(`<h2 id="install" class="docs-header-link">`);
            expect(result.html).toContain(`<a class="header-anchor" href="#install" aria-label="Permalink to &quot;安装指南&quot;">#</a>`);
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
