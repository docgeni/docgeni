import { toolkit } from '@docgeni/toolkit';
import { DocgeniCompilationImpl } from '../../compilation';
import { createTestDocgeniContext, DEFAULT_TEST_ROOT_PATH, updateContext, updateContextConfig } from '../../testing';
import { NavsBuilder } from '../navs/navs-builder';

const HOME_DOC = `---
title: Home
order: 10
---

Home content.
`;

const GUIDES_DOC = `---
title: Guides
order: 10
---
`;

const INTRO_DOC = `---
title: Introduce
order: 20
---

Intro content.
`;

const MARKDOWN_DOC = `---
title: Markdown
order: 30
---

## Local anchor

[Intro](../intro)
[Intro md](../intro.md?from=md#usage)
[Navigation](./nav-menu)
[Root link](/guides/intro#section-1)
[External](https://example.com/book)
[Hash only](#local-anchor)
![Logo](assets/images/logo.png)
`;

const EN_MARKDOWN_DOC = `---
title: Markdown
order: 30
---

[Intro](../intro)
[Navigation](./nav-menu)
`;

const EN_INTRO_DOC = `---
title: Introduce
order: 20
---

Intro content.
`;

const EN_NAV_MENU_DOC = `---
title: Navigation
order: 40
---

Nav menu content.
`;

const NAV_MENU_DOC = `---
title: Navigation
order: 40
---

Nav menu content.
`;

async function buildDocs(files: Record<string, string>, baseHref = '/'): Promise<Record<string, string>> {
    spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(files).filter((file) => file.endsWith('.md')));
    const context = createTestDocgeniContext({ initialFiles: files });
    updateContextConfig(context, {
        defaultLocale: 'zh-cn',
        baseHref,
    });
    updateContext(context, {
        navsBuilder: new NavsBuilder(context),
    });
    spyOn(context.logger, 'error');
    const compilation = new DocgeniCompilationImpl(context);
    await compilation.run();
    const result: Record<string, string> = {};
    context.docsBuilder.getDocs().forEach((doc) => {
        result[doc.relative] = doc.output;
    });
    return result;
}

describe('#doc-link-processor', () => {
    const baseFiles: Record<string, string> = {
        [`${DEFAULT_TEST_ROOT_PATH}/docs/index.md`]: HOME_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/index.md`]: GUIDES_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/intro.md`]: INTRO_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/basic/markdown.md`]: MARKDOWN_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/basic/nav-menu.md`]: NAV_MENU_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/en-us/guides/basic/markdown.md`]: EN_MARKDOWN_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/en-us/guides/intro.md`]: EN_INTRO_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/docs/en-us/guides/basic/nav-menu.md`]: EN_NAV_MENU_DOC,
        [`${DEFAULT_TEST_ROOT_PATH}/.docgeni/public/assets/images/logo.png`]: 'png',
    };

    it('should normalize internal page links and keep external links unchanged', async () => {
        const outputs = await buildDocs(baseFiles);
        const html = outputs['docs/guides/basic/markdown.md'];

        expect(html).toContain('<a target="_blank" href="https://example.com/book">External</a>');
        expect(html).toContain('<a href="/guides/intro">Intro</a>');
        expect(html).toContain('<a href="/guides/intro?from=md#usage">Intro md</a>');
        expect(html).toContain('<a href="/guides/basic/nav-menu">Navigation</a>');
        expect(html).toContain('<a href="/guides/intro#section-1">Root link</a>');
        expect(html).toContain('<a href="#local-anchor">Hash only</a>');
        expect(html).toContain('<img src="/assets/images/logo.png" alt="Logo" loading="lazy">');
    });

    it('should prefix normalized links and assets with baseHref and strip existing baseHref from hrefs', async () => {
        const files = {
            ...baseFiles,
            [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/basic/markdown.md`]: `${MARKDOWN_DOC}[Base prefixed link](/docs/guides/intro)\n`,
        };
        const outputs = await buildDocs(files, '/docs/');
        const html = outputs['docs/guides/basic/markdown.md'];

        expect(html).toContain('<a href="/docs/guides/intro">Intro</a>');
        expect(html).toContain('<a href="/docs/guides/intro?from=md#usage">Intro md</a>');
        expect(html).toContain('<a href="/docs/guides/basic/nav-menu">Navigation</a>');
        expect(html).toContain('<a href="/docs/guides/intro#section-1">Root link</a>');
        expect(html).toContain('<a href="/docs/guides/intro">Base prefixed link</a>');
        expect(html).toContain('<img src="/docs/assets/images/logo.png" alt="Logo" loading="lazy">');
    });

    it('should resolve locale docs to their locale prefixed routes', async () => {
        const outputs = await buildDocs(baseFiles);
        const html = outputs['docs/en-us/guides/basic/markdown.md'];

        expect(html).toContain('<a href="/en-us/guides/intro">Intro</a>');
        expect(html).toContain('<a href="/en-us/guides/basic/nav-menu">Navigation</a>');
    });

    it('should treat excluded components as valid link targets when only is active', async () => {
        const files: Record<string, string> = {
            ...baseFiles,
            [`${DEFAULT_TEST_ROOT_PATH}/docs/index.md`]: `---
title: Home
---

[Selected](/components/selected)
[Excluded](/components/excluded)
[Excluded sub page](/components/excluded/overview)
`,
            [`${DEFAULT_TEST_ROOT_PATH}/a-lib/package.json`]: `{"name":"@test/alib"}`,
            [`${DEFAULT_TEST_ROOT_PATH}/a-lib/selected/doc/zh-cn.md`]: `---
title: Selected
---
Selected component.
`,
            [`${DEFAULT_TEST_ROOT_PATH}/a-lib/excluded/doc/zh-cn.md`]: `---
title: Excluded
---
Excluded component.
`,
        };
        spyOn(toolkit.fs, 'globSync').and.callFake(() => Object.keys(files).filter((file) => file.endsWith('.md')));
        const context = createTestDocgeniContext({
            initialFiles: files,
            only: ['alib/selected'],
            libs: [
                {
                    name: 'alib',
                    rootDir: `${DEFAULT_TEST_ROOT_PATH}/a-lib`,
                    include: [''],
                    exclude: '',
                    categories: [],
                },
            ],
        });
        updateContextConfig(context, {
            defaultLocale: 'zh-cn',
            libs: [
                {
                    name: 'alib',
                    rootDir: `${DEFAULT_TEST_ROOT_PATH}/a-lib`,
                    include: [''],
                    exclude: '',
                    categories: [],
                },
            ],
            navs: [
                {
                    title: 'Components',
                    path: 'components',
                    lib: 'alib',
                },
            ],
        });
        // createTestDocgeniContext stores libs on config but populates normalized config when Docgeni is used;
        // set the field used by LibrariesBuilder directly.
        context.config.lib = context.config.libs;
        updateContext(context, { navsBuilder: new NavsBuilder(context) });
        spyOn(context.logger, 'error');
        const compilation = new DocgeniCompilationImpl(context);
        await expectAsync(compilation.run()).toBeResolved();
        const docs = context.docsBuilder.getDocs();
        const home = docs.find((doc) => doc.relative === 'docs/index.md')!;
        expect(home.output).toContain('href="/components/excluded"');
        expect(home.output).toContain('href="/components/excluded/overview"');
        const navs = JSON.parse(await context.host.readFile(`${context.paths.absSiteAssetsContentPath}/navigations-zh-cn.json`));
        expect(navs.docs.some((item: any) => item.path === 'components/selected')).toBeTrue();
        expect(navs.docs.some((item: any) => item.path === 'components/excluded')).toBeFalse();
    });

    it('should throw a validation error when dead page or asset links exist', async () => {
        const files = {
            ...baseFiles,
            [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/basic/markdown.md`]: `---
title: Broken
---

[Dead page](./missing-page)
[Dead asset](assets/images/missing.png)
`,
        };
        let error: Error | undefined;
        try {
            await buildDocs(files);
        } catch (err) {
            error = err as Error;
        }
        expect(error).toBeTruthy();
        expect(error!.name).toEqual('ValidationError');
        expect(error!.message).toContain('docs/guides/basic/markdown.md: "./missing-page"');
        expect(error!.message).toContain('page "docs/guides/basic/missing-page" not found');
        expect(error!.message).toContain('docs/guides/basic/markdown.md: "assets/images/missing.png"');
        expect(error!.message).toContain('asset "assets/images/missing.png" not found');
    });

    it('should report links to docs without a public route as dead links', async () => {
        const files = {
            ...baseFiles,
            [`${DEFAULT_TEST_ROOT_PATH}/docs/hidden.md`]: `---
title: Hidden
hidden: true
---

Hidden content.
`,
            [`${DEFAULT_TEST_ROOT_PATH}/docs/guides/basic/markdown.md`]: `---
title: Broken
---

[Linked hidden](../hidden.md)
`,
        };
        await expectAsync(buildDocs(files)).toBeRejectedWithError(
            /docs\/guides\/basic\/markdown\.md: "\.\.\/hidden\.md" \(page "docs\/guides\/hidden\.md" not found\)/,
        );
    });
});
