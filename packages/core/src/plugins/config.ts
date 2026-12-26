import { Plugin } from './plugin';
import { DocgeniContext } from '../docgeni.interface';
import { DocgeniSiteConfig } from '../interfaces';
import { toolkit } from '@docgeni/toolkit';

const PLUGIN_NAME = 'SiteConfigPlugin';

export class ConfigPlugin implements Plugin {
    apply(docgeni: DocgeniContext): void {
        docgeni.hooks.compilation.tap(PLUGIN_NAME, (compilation) => {
            compilation.hooks.buildSucceed.tap(PLUGIN_NAME, () => {
                const siteConfig: DocgeniSiteConfig = {
                    title: docgeni.config.title,
                    description: docgeni.config.description,
                    mode: docgeni.config.mode,
                    theme: docgeni.config.theme,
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
                    algolia: docgeni.config.algolia,
                    search: docgeni.config.search,
                    renderMode: docgeni.config.renderMode,
                };
                const outputConfigPath = toolkit.path.resolve(docgeni.paths.absSiteContentPath, 'config.ts');
                const content = toolkit.template.compile('config.hbs', {
                    siteConfig: JSON.stringify(siteConfig, null, 4),
                });
                compilation.addEmitFiles(outputConfigPath, content);
            });
        });
    }
}

module.exports = ConfigPlugin;
