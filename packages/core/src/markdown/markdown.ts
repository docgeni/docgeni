import { Marked } from 'marked';
import { DocsMarkdownRenderer, MarkdownRendererOptions } from './renderer';
import fm from 'front-matter';
import { highlight } from '../utils';
import { embed } from './embed';
import { codeGroup } from './code-group';
import { tabs } from './tabs';
import { containers } from './containers';
import { githubAlert } from './github-alert';
import { footnoteRef, extractFootnoteDefinitions } from './footnote';
import { emoji } from './emoji';
import { DocgeniMarkdownOptions, HeadingLink } from '../interfaces';

function escapeHtmlAttr(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface MarkdownParseResult<TAttributes = unknown> {
    attributes: TAttributes;
    body: string;
    bodyBegin: number;
    frontmatter: string;
}

export class Markdown {
    private static marked: Marked;
    private static imageLazyLoading = true;
    private static lineNumbers = false;

    static initializeConfig(options?: DocgeniMarkdownOptions) {
        const marked = new Marked({ async: true });
        this.imageLazyLoading = options?.image?.lazyLoading ?? true;
        this.lineNumbers = options?.lineNumbers ?? false;
        marked.use({
            gfm: true,
            breaks: false,
            pedantic: false,
            extensions: [embed, containers, codeGroup, tabs, githubAlert, footnoteRef, emoji],
        });

        options?.config?.(marked);
        this.marked = marked;
    }

    private static ensureMarked() {
        if (!this.marked) {
            this.initializeConfig();
        }
    }

    static async toHTML(src: string, options?: MarkdownRendererOptions) {
        const { html } = await this.parseMarkdown(src, options);
        return html;
    }

    static async compile<TMate>(
        src: string,
        options?: MarkdownRendererOptions,
    ): Promise<{
        html: string;
        headings?: HeadingLink[];
        meta: TMate;
    }> {
        const result = this.frontMatter(src);
        const { html, renderer } = await this.parseMarkdown(result.body, options);
        return {
            html: html,
            meta: result.attributes as TMate,
            headings: renderer.headingLinks,
        };
    }

    private static async parseMarkdown(
        src: string,
        options?: MarkdownRendererOptions,
    ): Promise<{ html: string; renderer: DocsMarkdownRenderer }> {
        this.ensureMarked();
        const renderer = new DocsMarkdownRenderer({
            highlight,
            imageLazyLoading: Markdown.imageLazyLoading,
            lineNumbers: Markdown.lineNumbers,
        });
        const { absFilePath, ...markedOptions } = options ?? {};
        const { content, definitions } = extractFootnoteDefinitions(src);
        renderer.setFootnoteDefinitions(definitions);

        const parseOptions = {
            gfm: true,
            breaks: false,
            pedantic: false,
            async: true,
            renderer,
            ...markedOptions,
            ...(absFilePath ? { absFilePath } : {}),
        } as MarkdownRendererOptions & { async: true; renderer: DocsMarkdownRenderer };

        const html = (await this.marked.parse(content, parseOptions)) as string;
        const footnotesHtml = await this.renderFootnotes(renderer, parseOptions);

        return { html: html + footnotesHtml, renderer };
    }

    private static async renderFootnotes(
        renderer: DocsMarkdownRenderer,
        parseOptions: MarkdownRendererOptions & { async: true; renderer: DocsMarkdownRenderer },
    ): Promise<string> {
        const order = renderer.getFootnoteOrder();
        if (!order.length) {
            return '';
        }

        const items: string[] = [];
        for (const id of order) {
            const definition = renderer.getFootnoteDefinition(id);
            if (definition === undefined) {
                continue;
            }
            const rendered = (await this.marked.parse(definition, parseOptions)) as string;
            let body = rendered.trim();
            const refIds = renderer.getFootnoteRefIds(id);
            const backrefs = refIds
                .map((refId, index) => {
                    const suffix = refIds.length > 1 ? ` ${index + 1}` : '';
                    return `<a href="#${escapeHtmlAttr(refId)}" class="dg-footnote-backref" aria-label="Back to content${suffix}">↩</a>`;
                })
                .join(' ');
            if (backrefs) {
                body = body.endsWith('</p>') ? `${body.slice(0, -4)} ${backrefs}</p>` : `${body} ${backrefs}`;
            }
            items.push(`<li id="fn-${escapeHtmlAttr(id)}" class="dg-footnote-item">${body}</li>`);
        }

        if (!items.length) {
            return '';
        }

        return `<section class="dg-footnotes" aria-label="Footnotes">\n<hr class="dg-footnotes-separator">\n<ol class="dg-footnotes-list">\n${items.join('\n')}\n</ol>\n</section>\n`;
    }

    private static frontMatter<TAttributes>(content: string): MarkdownParseResult<TAttributes> {
        const result = fm(content);
        return result as MarkdownParseResult<TAttributes>;
    }
}
