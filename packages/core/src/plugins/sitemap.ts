import { Plugin } from './plugin';
import { DocgeniContext } from '../docgeni.interface';
import { toolkit } from '@docgeni/toolkit';
import { DocItem } from '../interfaces';
import { normalizeBaseHref } from '../builders/links/link-utils';

const PLUGIN_NAME = 'SitemapPlugin';

export default class SitemapPlugin implements Plugin {
    generateUrls(docgeni: DocgeniContext, docItemsMap: Record<string, DocItem[]>): string[] {
        const host = (docgeni.config.sitemap?.host || '').trim().replace(/\/+$/, '');
        if (!host) {
            return [];
        }
        const baseHref = normalizeBaseHref(docgeni.config.baseHref);
        const baseHrefPath = baseHref === '/' ? '' : baseHref.replace(/^\/+|\/+$/g, '');
        const defaultLocale = docgeni.config.defaultLocale;
        const urls: string[] = [];
        const addedUrls = new Set<string>();
        const addUrl = (url: string) => {
            if (!addedUrls.has(url)) {
                addedUrls.add(url);
                urls.push(url);
            }
        };
        const buildUrl = (localeKey: string, routePath: string) => {
            const parts: string[] = [];
            if (baseHrefPath) {
                parts.push(baseHrefPath);
            }
            if (localeKey && localeKey !== defaultLocale) {
                parts.push(encodeURIComponent(localeKey));
            }
            const pathSegments = (routePath || '')
                .split('/')
                .filter(Boolean)
                .map((segment) => encodeURIComponent(segment));
            if (pathSegments.length) {
                parts.push(pathSegments.join('/'));
            }
            if (!pathSegments.length) {
                return `${host}/${parts.length ? `${parts.join('/')}/` : ''}`;
            }
            return `${host}/${parts.join('/')}`;
        };

        docgeni.config.locales.forEach((locale) => {
            const items = docItemsMap[locale.key] || [];
            if (!items.length) {
                return;
            }
            addUrl(buildUrl(locale.key, ''));
            items.forEach((item) => {
                if (!item || item.path === undefined || item.path === null) {
                    return;
                }
                addUrl(buildUrl(locale.key, item.path));
            });
        });

        return urls;
    }

    apply(docgeni: DocgeniContext): void {
        if (docgeni.config.sitemap?.host) {
            docgeni.hooks.navsEmitSucceed.tap(PLUGIN_NAME, async (navsBuild, config: Record<string, DocItem[]>) => {
                const outputConfigPath = toolkit.path.resolve(docgeni.paths.absSitePath, 'src/sitemap.xml');
                const content = toolkit.template.compile('sitemap-xml.hbs', {
                    urls: this.generateUrls(docgeni, config),
                });

                await docgeni.host.writeFile(outputConfigPath, content);
            });
        }
    }
}
