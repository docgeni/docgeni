import * as systemPath from 'path';
import { toolkit } from '@docgeni/toolkit';
import { createTestDocgeniFsHost } from '../../toolkit/src/testing';
import { ValidationError } from './errors';
import { renderSiteThemeContent, ThemeResolver } from './theme-resolver';

describe('#theme-resolver', () => {
    const cwd = '/D/project';

    beforeAll(() => {
        toolkit.initialize({
            baseDir: systemPath.resolve(__dirname),
        });
    });

    it('should resolve built-in default, angular, vue, react, and ai themes', async () => {
        const host = createTestDocgeniFsHost({});
        const resolver = new ThemeResolver(host, cwd);

        const defaultTheme = await resolver.resolve('default');
        expect(defaultTheme.kind).toBe('builtin');
        expect(defaultTheme.name).toBe('default');
        expect(defaultTheme.chain.map((layer) => layer.name)).toEqual(['default']);
        expect(defaultTheme.defaults).toEqual({});
        expect(defaultTheme.styles).toEqual([]);

        const angularTheme = await resolver.resolve('angular');
        expect(angularTheme.kind).toBe('builtin');
        expect(angularTheme.name).toBe('angular');
        expect(angularTheme.chain.map((layer) => layer.name)).toEqual(['default', 'angular']);

        const vueTheme = await resolver.resolve('vue');
        expect(vueTheme.kind).toBe('builtin');
        expect(vueTheme.name).toBe('vue');
        expect(vueTheme.chain.map((layer) => layer.name)).toEqual(['default', 'vue']);
        expect(vueTheme.defaults).toEqual({
            layout: 'sidebar',
            navbar: { nav: true, actions: true },
            toc: 'content',
        });

        const reactTheme = await resolver.resolve('react');
        expect(reactTheme.kind).toBe('builtin');
        expect(reactTheme.name).toBe('react');
        expect(reactTheme.chain.map((layer) => layer.name)).toEqual(['default', 'react']);
        expect(reactTheme.defaults).toEqual({
            layout: 'site',
            navbar: { nav: true, actions: true },
            toc: 'content',
        });

        const aiTheme = await resolver.resolve('ai');
        expect(aiTheme.kind).toBe('builtin');
        expect(aiTheme.name).toBe('ai');
        expect(aiTheme.chain.map((layer) => layer.name)).toEqual(['default', 'ai']);
        expect(aiTheme.defaults).toEqual({
            layout: 'site',
            navbar: { nav: true, actions: true },
            toc: 'content',
        });
    });

    it('should parse themeConfig.socialLinks from a local theme and reject invalid literals', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/themes/social/index.ts`]: `
                export default {
                    name: 'social',
                    themeConfig: {
                        socialLinks: [
                            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
                            { icon: { svg: '<svg></svg>' }, link: 'https://example.com', ariaLabel: 'Custom' },
                        ],
                    },
                };
            `,
            [`${cwd}/themes/bad-social/index.ts`]: `
                export default {
                    name: 'bad-social',
                    themeConfig: {
                        socialLinks: [{ icon: 'github' }],
                    },
                };
            `,
        });
        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('./themes/social');
        expect(resolved.defaults.socialLinks).toEqual([
            { icon: 'github', link: 'https://github.com/docgeni/docgeni' },
            { icon: { svg: '<svg></svg>' }, link: 'https://example.com', ariaLabel: 'Custom' },
        ]);
        await expectAsync(resolver.resolve('./themes/bad-social')).toBeRejectedWithError(/socialLinks\[0\]/);
    });

    it('should resolve a local directory theme with explicit styles and extends', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/themes/brand/index.ts`]: `
                import { defineTheme } from '@docgeni/template';
                import { BrandNavbarComponent } from './navbar.component';

                export default defineTheme({
                    name: 'brand',
                    extends: 'vue',
                    themeConfig: {
                        navbar: { actions: false },
                        toc: 'menu',
                    },
                    outlets: {
                        navbar: BrandNavbarComponent,
                        footer: BrandFooterComponent,
                    },
                    styles: ['./styles/theme.scss'],
                });
            `,
            [`${cwd}/themes/brand/styles/theme.scss`]: `.brand { color: red; }`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('./themes/brand');
        expect(resolved.kind).toBe('local');
        expect(resolved.name).toBe('brand');
        expect(resolved.chain.map((layer) => layer.name)).toEqual(['default', 'vue', 'brand']);
        expect(resolved.defaults).toEqual({
            layout: 'sidebar',
            navbar: { nav: true, actions: false },
            toc: 'menu',
        });
        expect(resolved.styles).toEqual([`${cwd}/themes/brand/styles/theme.scss`]);
    });

    it('should auto-discover convention styles.scss in a local directory theme', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/.docgeni/my-theme/index.ts`]: `
                export default {
                    extends: 'default',
                };
            `,
            [`${cwd}/.docgeni/my-theme/styles.scss`]: `body { color: #333; }`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('./.docgeni/my-theme');
        expect(resolved.name).toBe('my-theme');
        expect(resolved.styles).toEqual([`${cwd}/.docgeni/my-theme/styles.scss`]);
    });

    it('should auto-discover convention styles.less and support explicit less styles in a local directory theme', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/.docgeni/less-theme/index.ts`]: `
                export default {
                    extends: 'default',
                };
            `,
            [`${cwd}/.docgeni/less-theme/styles.less`]: `@brand: #348fe4; body { color: @brand; }`,
            [`${cwd}/.docgeni/explicit-less-theme/index.ts`]: `
                export default {
                    extends: 'default',
                    styles: ['./theme.less'],
                };
            `,
            [`${cwd}/.docgeni/explicit-less-theme/theme.less`]: `@accent: #52c41a; .accent { color: @accent; }`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const autoResolved = await resolver.resolve('./.docgeni/less-theme');
        expect(autoResolved.name).toBe('less-theme');
        expect(autoResolved.styles).toEqual([`${cwd}/.docgeni/less-theme/styles.less`]);

        const explicitResolved = await resolver.resolve('./.docgeni/explicit-less-theme');
        expect(explicitResolved.name).toBe('explicit-less-theme');
        expect(explicitResolved.styles).toEqual([`${cwd}/.docgeni/explicit-less-theme/theme.less`]);
    });

    it('should resolve a local single-file theme with or without extension and variable reference', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/custom-theme.ts`]: `
                const theme = {
                    name: 'single-file',
                    themeConfig: {
                        layout: 'site',
                    },
                    styles: './custom.css',
                };
                export default theme;
            `,
            [`${cwd}/custom.css`]: `.custom {}`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('./custom-theme');
        expect(resolved.kind).toBe('local');
        expect(resolved.name).toBe('single-file');
        expect(resolved.chain[0].isSingleFile).toBe(true);
        expect(resolved.defaults).toEqual({ layout: 'site' });
        expect(resolved.styles).toEqual([`${cwd}/custom.css`]);
    });

    it('should resolve npm package themes (unscoped and scoped) and inheritance chain styles in order', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/node_modules/docgeni-theme-base/package.json`]: JSON.stringify({
                name: 'docgeni-theme-base',
                module: './fesm2022/index.mjs',
            }),
            [`${cwd}/node_modules/docgeni-theme-base/fesm2022/index.mjs`]: `
                export default {
                    name: 'base-pkg',
                    themeConfig: {
                        layout: 'site',
                        navbar: { nav: true },
                    },
                    styles: '../styles/base.css',
                };
            `,
            [`${cwd}/node_modules/docgeni-theme-base/styles/base.css`]: `.base {}`,
            [`${cwd}/node_modules/@acme/docgeni-theme-pro/package.json`]: JSON.stringify({
                name: '@acme/docgeni-theme-pro',
                exports: {
                    '.': {
                        default: './index.mjs',
                    },
                },
                docgeni: {
                    styles: ['./pro.scss'],
                },
            }),
            [`${cwd}/node_modules/@acme/docgeni-theme-pro/index.mjs`]: `
                export default {
                    name: 'acme-pro',
                    extends: 'docgeni-theme-base',
                    themeConfig: {
                        toc: 'hidden',
                    },
                };
            `,
            [`${cwd}/node_modules/@acme/docgeni-theme-pro/pro.scss`]: `.pro {}`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('@acme/docgeni-theme-pro');
        expect(resolved.kind).toBe('package');
        expect(resolved.name).toBe('acme-pro');
        expect(resolved.chain.map((layer) => layer.name)).toEqual(['base-pkg', 'acme-pro']);
        expect(resolved.defaults).toEqual({
            layout: 'site',
            navbar: { nav: true },
            toc: 'hidden',
        });
        expect(resolved.styles).toEqual([
            `${cwd}/node_modules/docgeni-theme-base/styles/base.css`,
            `${cwd}/node_modules/@acme/docgeni-theme-pro/pro.scss`,
        ]);
    });

    it('should render content/theme.ts for built-in, local, and npm package themes', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/node_modules/docgeni-theme-base/package.json`]: JSON.stringify({
                name: 'docgeni-theme-base',
                main: './index.js',
            }),
            [`${cwd}/node_modules/docgeni-theme-base/index.js`]: `export default { name: 'base' };`,
            [`${cwd}/my-theme/index.ts`]: `
                export default {
                    name: 'local-child',
                    extends: 'docgeni-theme-base',
                };
            `,
        });

        const resolver = new ThemeResolver(host, cwd);
        const builtinResolved = await resolver.resolve('vue');
        const builtinContent = renderSiteThemeContent(builtinResolved, `${cwd}/.docgeni/site/src/app/content`);
        expect(builtinContent).toContain(`import { ɵprovideDocgeniTheme, ɵBUILTIN_THEMES } from '@docgeni/template';`);
        expect(builtinContent).toContain(`ɵBUILTIN_THEMES['default']`);
        expect(builtinContent).toContain(`ɵBUILTIN_THEMES['vue']`);
        expect(builtinContent).not.toContain(`&#x27;`);

        const resolved = await resolver.resolve('./my-theme');
        const content = renderSiteThemeContent(resolved, `${cwd}/.docgeni/site/src/app/content`).replace(/\r\n/g, '\n');
        expect(content).toContain(`import themeLayer0 from 'docgeni-theme-base';`);
        expect(content).toContain(`import themeLayer1 from '../../../../../my-theme/index';`);
        expect(content).toContain(`ɵprovideDocgeniTheme(\n    themeLayer0,\n    themeLayer1,\n)`);
    });

    it('should use subpath import specifier when package.json docgeni.theme points to a dedicated theme entry', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/node_modules/@acme/ui-kit/package.json`]: JSON.stringify({
                name: '@acme/ui-kit',
                exports: {
                    '.': './fesm2022/ui-kit.mjs',
                    './theme': './fesm2022/theme.mjs',
                },
                docgeni: {
                    theme: './fesm2022/theme.mjs',
                },
            }),
            [`${cwd}/node_modules/@acme/ui-kit/fesm2022/ui-kit.mjs`]: `export const Button = {};`,
            [`${cwd}/node_modules/@acme/ui-kit/fesm2022/theme.mjs`]: `export default { name: 'acme-ui-theme', extends: 'vue' };`,
        });

        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('@acme/ui-kit');
        const content = renderSiteThemeContent(resolved, `${cwd}/.docgeni/site/src/app/content`);
        expect(content).toContain(`import themeLayer2 from '@acme/ui-kit/theme';`);
    });

    it('should parse themeConfig.tocLevels and reject invalid values', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/toc-levels-theme/index.ts`]: `
                export default {
                    name: 'toc-levels',
                    themeConfig: {
                        tocLevels: [2, 5],
                    },
                };
            `,
            [`${cwd}/invalid-toc-levels-theme/index.ts`]: `
                export default {
                    name: 'invalid-toc-levels',
                    themeConfig: {
                        tocLevels: [1, 7],
                    },
                };
            `,
            [`${cwd}/invalid-toc-levels-type-theme/index.ts`]: `
                export default {
                    name: 'invalid-toc-levels-type',
                    themeConfig: {
                        tocLevels: 'deep',
                    },
                };
            `,
        });
        const resolver = new ThemeResolver(host, cwd);
        const resolved = await resolver.resolve('./toc-levels-theme');
        expect(resolved.defaults.tocLevels).toEqual([2, 5]);
        await expectAsync(resolver.resolve('./invalid-toc-levels-theme')).toBeRejectedWithError(
            ValidationError,
            /themeConfig\.tocLevels must be a \[min, max\] heading level pair between 1 and 6/,
        );
        await expectAsync(resolver.resolve('./invalid-toc-levels-type-theme')).toBeRejectedWithError(
            ValidationError,
            /themeConfig\.tocLevels must be a \[min, max\] array literal/,
        );
    });

    it('should fail when local theme path does not exist or directory has no entry file', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/empty-theme/README.md`]: '# empty',
        });
        const resolver = new ThemeResolver(host, cwd);

        await expectAsync(resolver.resolve('./missing-theme')).toBeRejectedWithError(
            ValidationError,
            /Theme path "\.\/missing-theme" does not exist/,
        );
        await expectAsync(resolver.resolve('./empty-theme')).toBeRejectedWithError(
            ValidationError,
            /Theme directory "\.\/empty-theme" has no entry file/,
        );
    });

    it('should fail when npm theme package cannot be resolved', async () => {
        const host = createTestDocgeniFsHost({});
        const resolver = new ThemeResolver(host, cwd);

        await expectAsync(resolver.resolve('docgeni-theme-non-existent-pkg')).toBeRejectedWithError(
            ValidationError,
            /Cannot resolve theme package "docgeni-theme-non-existent-pkg"/,
        );
    });

    it('should fail when theme default export is missing or invalid', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/no-default.ts`]: `export const foo = 1;`,
            [`${cwd}/non-object.ts`]: `export default 'not-an-object';`,
            [`${cwd}/unknown-key.ts`]: `export default { nope: true };`,
            [`${cwd}/bad-outlet.ts`]: `export default { outlets: { invalidSlot: Foo } };`,
            [`${cwd}/bad-theme-config.ts`]: `export default { themeConfig: { layout: 'grid' } };`,
            [`${cwd}/missing-style.ts`]: `export default { styles: './nope.scss' };`,
        });
        const resolver = new ThemeResolver(host, cwd);

        await expectAsync(resolver.resolve('./no-default.ts')).toBeRejectedWithError(ValidationError, /must have a default export/);
        await expectAsync(resolver.resolve('./non-object.ts')).toBeRejectedWithError(
            ValidationError,
            /default export must be a theme definition object/,
        );
        await expectAsync(resolver.resolve('./unknown-key.ts')).toBeRejectedWithError(ValidationError, /has unknown property "nope"/);
        await expectAsync(resolver.resolve('./bad-outlet.ts')).toBeRejectedWithError(
            ValidationError,
            /outlets has unknown slot "invalidSlot"/,
        );
        await expectAsync(resolver.resolve('./bad-theme-config.ts')).toBeRejectedWithError(
            ValidationError,
            /themeConfig\.layout must be sidebar or site/,
        );
        await expectAsync(resolver.resolve('./missing-style.ts')).toBeRejectedWithError(
            ValidationError,
            /style "\.\/nope\.scss" does not exist/,
        );
    });

    it('should fail on circular theme inheritance', async () => {
        const host = createTestDocgeniFsHost({
            [`${cwd}/theme-a.ts`]: `export default { extends: './theme-b.ts' };`,
            [`${cwd}/theme-b.ts`]: `export default { extends: './theme-a.ts' };`,
        });
        const resolver = new ThemeResolver(host, cwd);

        await expectAsync(resolver.resolve('./theme-a.ts')).toBeRejectedWithError(ValidationError, /Circular theme inheritance detected/);
    });
});
