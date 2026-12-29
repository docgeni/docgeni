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

    describe('image', () => {
        it('should add lazy loading to markdown and raw html images', async () => {
            const result = await Markdown.compile(`
![Logo](./assets/logo.png "Docgeni")

<img src="./assets/raw.png" alt="Raw" />
<img src="./assets/eager.png" alt="Eager" loading="eager" />
<img src="./assets/angle.png" alt="a > b" />
<img src="./assets/data-loading.png" alt="Data loading" data-loading="1" />
`);
            expect(result.html).toContain('<img src="./assets/logo.png" alt="Logo" title="Docgeni" loading="lazy">');
            expect(result.html).toContain('<img src="./assets/raw.png" alt="Raw" loading="lazy" />');
            expect(result.html).toContain('<img src="./assets/eager.png" alt="Eager" loading="eager" />');
            expect(result.html).toContain('<img src="./assets/angle.png" alt="a > b" loading="lazy" />');
            expect(result.html).toContain('<img src="./assets/data-loading.png" alt="Data loading" data-loading="1" loading="lazy" />');
            expect(result.html.match(/loading="lazy"/g)?.length).toBe(4);
        });

        it('should allow disabling image lazy loading via config', async () => {
            try {
                Markdown.initializeConfig({ image: { lazyLoading: false } });
                const result = await Markdown.compile('![Logo](./assets/logo.png)\n\n<img src="./assets/raw.png" alt="Raw" />');
                expect(result.html).toContain('<img src="./assets/logo.png" alt="Logo">');
                expect(result.html).toContain('<img src="./assets/raw.png" alt="Raw" />');
                expect(result.html).not.toContain('loading="lazy"');
            } finally {
                Markdown.initializeConfig();
            }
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

        it('should generate anchors and heading links for all heading levels 1 to 6', async () => {
            const result = await Markdown.compile(`
# H1
## H2
### H3
#### H4
##### H5
###### H6
`);
            expect(result.headings).toEqual([
                { id: 'h1', name: 'H1', level: 1, type: 'h1' },
                { id: 'h2', name: 'H2', level: 2, type: 'h2' },
                { id: 'h3', name: 'H3', level: 3, type: 'h3' },
                { id: 'h4', name: 'H4', level: 4, type: 'h4' },
                { id: 'h5', name: 'H5', level: 5, type: 'h5' },
                { id: 'h6', name: 'H6', level: 6, type: 'h6' },
            ]);
            expect(result.html).toContain('<h5 id="h5" class="docs-header-link">H5</h5>');
            expect(result.html).toContain('<h6 id="h6" class="docs-header-link">H6</h6>');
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

    it('should embed source file region as highlighted code', async () => {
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

    it('should embed full source file as highlighted code', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./snippet.ts"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('<div embed src="./snippet.ts"><pre class="language-typescript">');
        expect(output).toContain('#region demo');
        expect(output).toContain('demo');
        expect(output).toContain('other');
        expect(output).toContain('outside');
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

    it('should support explicit source region syntax', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./snippet.ts#region:demo"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('language-typescript');
        expect(output).toContain('demo');
        expect(output).not.toContain('other');
        expect(output).not.toContain('outside');
        expect(output).not.toContain('#region');
    });

    it('should embed source line range as highlighted code', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const singleLineOutput = await Markdown.toHTML(`<embed src="./snippet.ts#L2"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(singleLineOutput).toContain('language-typescript');
        expect(singleLineOutput).toContain('demo');
        expect(singleLineOutput).not.toContain('other');
        expect(singleLineOutput).not.toContain('outside');
        expect(singleLineOutput).not.toContain('#region');

        const rangeOutput = await Markdown.toHTML(`<embed src="./snippet.ts#L2-L8"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(rangeOutput).toContain('language-typescript');
        expect(rangeOutput).toContain('demo');
        expect(rangeOutput).toContain('other');
        expect(rangeOutput).toContain('#region other');
        expect(rangeOutput).not.toContain('#region demo');
        expect(rangeOutput).not.toContain('outside');
    });

    it('should detect non-typescript source languages and support block and hash comment markers', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./snippet.js#block"></embed><embed src="./snippet.py#pythonDemo"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('language-javascript');
        expect(output).toContain('language-python');
        expect(output).toContain('block');
        expect(output).toContain('inside');
        expect(output).not.toContain('before');
        expect(output).not.toContain('after');
        expect(output).not.toContain('outside = True');
        expect(output).not.toContain('#region');
        expect(output).not.toContain('#endregion');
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

    it('should only treat HTML comments as markdown region markers, not ATX headings', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(
            `<embed src="./markdown-region.md#install"></embed><embed src="./markdown-region.md#tips"></embed>`,
            { absFilePath: fixture.getSrcPath('source-embed.md') },
        );
        expect(output).toContain('Installation body.');
        expect(output).not.toContain('Fake region heading body.');
        expect(output).toContain('Tips start.');
        expect(output).toContain('Tips nested body.');
        expect(output).toContain('Tips end.');
        expect(output).not.toContain('Outside body.');
    });

    it('should report mismatched markdown and source region end markers', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./mismatched.ts#outer"></embed><embed src="./mismatched.md#outer"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain(
            `<div embed src="./mismatched.ts">can't resolve region outer in ./mismatched.ts: mismatched region end marker "other", expected "inner"</div>`,
        );
        expect(output).toContain(
            `<div embed src="./mismatched.md">can't resolve region outer in ./mismatched.md: mismatched region end marker "other", expected "inner"</div>`,
        );
        expect(output).not.toContain('export const after');
        expect(output).not.toContain('After body.');
    });

    it('should support setext headings, custom anchors and ignore headings inside fences', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const options = { absFilePath: fixture.getSrcPath('source-embed.md') };

        const customOutput = await Markdown.toHTML(`<embed src="./headings.md#custom-id"></embed>`, options);
        expect(customOutput).toContain('Custom body.');
        expect(customOutput).not.toContain('Setext body.');
        expect(customOutput).not.toContain('Sub body.');
        expect(customOutput).not.toContain('Fenced body.');
        expect(customOutput).not.toContain('Another setext body.');
        expect(customOutput).not.toContain('Last body.');
        expect(customOutput).not.toContain('{#custom-id}');

        const setextOutput = await Markdown.toHTML(`<embed src="./headings.md#setext-heading"></embed>`, options);
        expect(setextOutput).toContain('Setext body.');
        expect(setextOutput).toContain('Sub body.');
        expect(setextOutput).toContain('Fenced body.');
        expect(setextOutput).not.toContain('Another setext body.');
        expect(setextOutput).not.toContain('Last body.');

        const subOutput = await Markdown.toHTML(`<embed src="./headings.md#sub-heading"></embed>`, options);
        expect(subOutput).toContain('Sub body.');
        expect(subOutput).not.toContain('Setext body.');
        expect(subOutput).not.toContain('Fenced body.');

        const fencedOutput = await Markdown.toHTML(`<embed src="./headings.md#fake-heading"></embed>`, options);
        expect(fencedOutput).toContain(`can't resolve fragment fake-heading in ./headings.md`);

        const fencedHeadingOutput = await Markdown.toHTML(`<embed src="./headings.md#fenced-heading-example"></embed>`, options);
        expect(fencedHeadingOutput).toContain('Fenced body.');
        expect(fencedHeadingOutput).not.toContain('Another setext body.');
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

    it('should render consolidated source-embed fixture', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(fixture.src['source-embed.md'], {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('Source region:');
        expect(output).toContain('Source full:');
        expect(output).toContain('Source nested:');
        expect(output).toContain('Source line:');
        expect(output).toContain('Install body.');
        expect(output).toContain('Usage body.');
        expect(output).toContain('Duplicate heading body.');
        expect(output).toContain('Tips region body.');
        expect(output).toContain(`can't resolve fragment missing in ./guide.md`);
        expect(output).toContain(`can't resolve region missing in ./snippet.ts`);
    });

    it('should not resolve inherited object properties as language extensions', async () => {
        const fixture = await loadFixture('markdown-embed-snippets');
        const output = await Markdown.toHTML(`<embed src="./unknown.constructor"></embed><embed src="./unknown.__proto__"></embed>`, {
            absFilePath: fixture.getSrcPath('source-embed.md'),
        });
        expect(output).toContain('fromConstructorExtension');
        expect(output).toContain('fromProtoExtension');
        expect(output).not.toContain('language-constructor');
        expect(output).not.toContain('language-__proto__');
        expect(output).not.toContain(`can't resolve`);
    });
});
