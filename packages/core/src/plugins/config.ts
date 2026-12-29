import { Plugin } from './plugin';
import { DocgeniContext } from '../docgeni.interface';
import { DocgeniBuiltinTheme, DocgeniSiteConfig } from '../interfaces';
import { toolkit } from '@docgeni/toolkit';
import { isBuiltinTheme, renderSiteThemeContent, resolveBuiltinThemeSync } from '../theme-resolver';

const PLUGIN_NAME = 'SiteConfigPlugin';

export class ConfigPlugin implements Plugin {
    apply(docgeni: DocgeniContext): void {
        docgeni.hooks.compilation.tap(PLUGIN_NAME, (compilation) => {
            compilation.hooks.buildSucceed.tap(PLUGIN_NAME, () => {
                const resolvedTheme =
                    docgeni.resolvedTheme ||
                    resolveBuiltinThemeSync(
                        isBuiltinTheme(docgeni.config.theme) ? (docgeni.config.theme as DocgeniBuiltinTheme) : 'default',
                    );
                const siteConfig: DocgeniSiteConfig = {
                    title: docgeni.config.title,
                    description: docgeni.config.description,
                    titleTemplate: docgeni.config.titleTemplate,
                    siteUrl: docgeni.config.siteUrl || docgeni.config.sitemap?.host,
                    mode: docgeni.config.mode,
                    theme: resolvedTheme.name,
                    themeConfig: docgeni.config.themeConfig as DocgeniSiteConfig['themeConfig'],
                    baseHref: docgeni.config.baseHref,
                    locales: docgeni.config.locales,
                    defaultLocale: docgeni.config.defaultLocale,
                    appearance: docgeni.config.appearance,
                    switchTheme: docgeni.config.appearance,
                    logoUrl: docgeni.config.logoUrl,
                    repoUrl: docgeni.config.repoUrl,
                    footer: docgeni.config.themeConfig?.footer ?? docgeni.config.footer,
                    toc: docgeni.config.themeConfig?.toc ?? docgeni.config.toc,
                    tocLevels: docgeni.config.themeConfig?.tocLevels ?? docgeni.config.tocLevels,
                    algolia: docgeni.config.algolia,
                    renderMode: docgeni.config.renderMode,
                };
                const outputConfigPath = toolkit.path.resolve(docgeni.paths.absSiteContentPath, 'config.ts');
                const content = toolkit.template.compile('config.hbs', {
                    siteConfig: JSON.stringify(siteConfig, null, 4),
                });
                compilation.addEmitFiles(outputConfigPath, content);

                const outputThemePath = toolkit.path.resolve(docgeni.paths.absSiteContentPath, 'theme.ts');
                const themeContent = renderSiteThemeContent(resolvedTheme, docgeni.paths.absSiteContentPath);
                compilation.addEmitFiles(outputThemePath, themeContent);
            });
        });
    }
}

module.exports = ConfigPlugin;
