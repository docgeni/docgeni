import { Plugin } from './plugin';
import { DocgeniContext } from '../docgeni.interface';
import { toolkit } from '@docgeni/toolkit';
import { ComponentDocItem, DocItem } from '../interfaces';
import { normalizeBaseHref } from '../builders/links/link-utils';

const PLUGIN_NAME = 'SitemapPlugin';

export interface SitemapUrl {
    loc: string;
    lastmod?: string;
}

function formatLastMod(lastUpdatedTime?: number): string | undefined {
    if (typeof lastUpdatedTime !== 'number' || !Number.isFinite(lastUpdatedTime) || lastUpdatedTime <= 0) {
        return undefined;
    }
    const date = new Date(lastUpdatedTime);
    if (Number.isNaN(date.getTime())) {
        return undefined;
    }
    return date.toISOString();
}

function joinRoutePath(basePath: string, segment: string): string {
    return [basePath.replace(/\/+$/, ''), segment].filter(Boolean).join('/');
}

export default class SitemapPlugin implements Plugin {
    generateUrls(docgeni: DocgeniContext, docItemsMap: Record<string, DocItem[]>): SitemapUrl[] {
        const host = (docgeni.config.sitemap?.host || '').trim().replace(/\/+$/, '');
        if (!host) {
            return [];
        }
        const baseHref = normalizeBaseHref(docgeni.config.baseHref);
        const baseHrefPath = baseHref === '/' ? '' : baseHref.replace(/^\/+|\/+$/g, '');
        const defaultLocale = docgeni.config.defaultLocale;
        const urls: SitemapUrl[] = [];
        const addedUrls = new Map<string, SitemapUrl>();
        const addUrl = (url: string, lastUpdatedTime?: number) => {
            const lastmod = formatLastMod(lastUpdatedTime);
            const existing = addedUrls.get(url);
            if (existing) {
                // Keep the most recent lastmod when the same page is collected more than once.
                if (lastmod && (!existing.lastmod || lastmod > existing.lastmod)) {
                    existing.lastmod = lastmod;
                }
                return;
            }
            const sitemapUrl: SitemapUrl = { loc: url };
            if (lastmod) {
                sitemapUrl.lastmod = lastmod;
            }
            addedUrls.set(url, sitemapUrl);
            urls.push(sitemapUrl);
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
        const addComponentSubPages = (localeKey: string, item: DocItem) => {
            const componentItem = item as ComponentDocItem;
            if (!componentItem.path) {
                return;
            }
            const enabledRoutes: string[] = [];
            if (componentItem.overview) {
                enabledRoutes.push('overview');
            }
            if (Array.isArray(componentItem.examples) && componentItem.examples.length) {
                enabledRoutes.push('examples');
            }
            if (componentItem.api) {
                enabledRoutes.push('api');
            }
            enabledRoutes.forEach((route) => {
                addUrl(buildUrl(localeKey, joinRoutePath(componentItem.path, route)), item.lastUpdatedTime);
            });
        };

        docgeni.config.locales.forEach((locale) => {
            const items = docItemsMap[locale.key] || [];
            if (!items.length) {
                return;
            }
            const lastUpdatedTimes = items
                .map((item) => item?.lastUpdatedTime)
                .filter((time): time is number => typeof time === 'number' && Number.isFinite(time) && time > 0);
            const rootLastUpdatedTime = lastUpdatedTimes.length ? Math.max(...lastUpdatedTimes) : undefined;
            addUrl(buildUrl(locale.key, ''), rootLastUpdatedTime);
            items.forEach((item) => {
                if (!item || item.path === undefined || item.path === null) {
                    return;
                }
                addUrl(buildUrl(locale.key, item.path), item.lastUpdatedTime);
                addComponentSubPages(locale.key, item);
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
