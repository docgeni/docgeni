import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { DocgeniSiteConfig } from '../interfaces/public-api';
import { GlobalContext } from './global-context';

export interface PageTitleOptions {
    /** Page title without the site title template */
    title?: string;
    /** Page-level description; falls back to the site description */
    description?: string;
    /** Route path used to build the canonical and Open Graph URL. Omit for pages without canonical URL */
    path?: string;
    /** Open Graph type, default is website */
    type?: string;
}

@Injectable({ providedIn: 'root' })
export class PageTitleService {
    private bodyTitle = inject(Title);
    private meta = inject(Meta);
    private globalContext = inject(GlobalContext);
    private document = inject(DOCUMENT);
    private platformId = inject(PLATFORM_ID);

    private page: PageTitleOptions = {};

    get title(): string {
        return this.page.title || '';
    }

    set title(title: string) {
        this.setPage({ ...this.page, title });
    }

    get description(): string {
        return this.page.description || '';
    }

    set description(description: string) {
        this.setPage({ ...this.page, description });
    }

    setPage(page: PageTitleOptions): void {
        this.page = { ...page };
        this.applyHead();
    }

    private applyHead(): void {
        const config: Partial<DocgeniSiteConfig> = this.globalContext.config || {};
        const siteTitle = (config.title || '').trim();
        const pageTitle = (this.page.title || '').trim();
        const fullTitle = this.formatTitle(pageTitle, siteTitle, config.titleTemplate);
        this.bodyTitle.setTitle(fullTitle);

        const description = (this.page.description || '').trim() || (config.description || '').trim();
        this.upsertMeta('name', 'description', description);
        this.upsertMeta('property', 'og:title', fullTitle || pageTitle || siteTitle);
        this.upsertMeta('property', 'og:description', description);
        this.upsertMeta('property', 'og:type', this.page.type || 'website');
        this.upsertMeta('property', 'og:site_name', siteTitle);

        const canonicalUrl = this.resolveCanonicalUrl(config, this.page.path);
        this.upsertMeta('property', 'og:url', canonicalUrl);
        this.upsertCanonicalLink(canonicalUrl);
    }

    private formatTitle(pageTitle: string, siteTitle: string, template?: string | false): string {
        if (!pageTitle) {
            return siteTitle;
        }
        if (template === false) {
            return pageTitle;
        }
        const effectiveTemplate = typeof template === 'string' ? template : siteTitle ? ':title - :siteTitle' : ':title';
        const title = effectiveTemplate
            .replace(/:title/g, pageTitle)
            .replace(/:siteTitle/g, siteTitle)
            .trim();
        return title || pageTitle;
    }

    private resolveCanonicalUrl(config: Partial<DocgeniSiteConfig>, pagePath?: string): string | undefined {
        if (pagePath === undefined) {
            return undefined;
        }
        const origin = this.resolveSiteOrigin(config);
        if (!origin) {
            return undefined;
        }
        const baseHref = this.normalizePath(config.baseHref || '/');
        const localeFromUrl = this.globalContext.getLocalKeyFromUrl();
        const locale = localeFromUrl && localeFromUrl !== config.defaultLocale ? localeFromUrl : '';
        const routePath = pagePath
            .split('/')
            .filter(Boolean)
            .map((segment) => encodeURIComponent(segment))
            .join('/');
        const parts: string[] = [];
        if (baseHref) {
            parts.push(baseHref);
        }
        if (locale) {
            parts.push(encodeURIComponent(locale));
        }
        if (routePath) {
            parts.push(routePath);
        }
        if (!routePath) {
            return `${origin}/${parts.length ? `${parts.join('/')}/` : ''}`;
        }
        return `${origin}/${parts.join('/')}`;
    }

    private resolveSiteOrigin(config: Partial<DocgeniSiteConfig>): string | undefined {
        const configured = (config.siteUrl || '').trim().replace(/\/+$/, '');
        if (configured) {
            return configured;
        }
        if (isPlatformBrowser(this.platformId)) {
            const location = this.document?.location;
            if (location && /^https?:$/i.test(location.protocol)) {
                return location.origin;
            }
        }
        return undefined;
    }

    private normalizePath(value: string): string {
        return value
            .trim()
            .replace(/^\/+|\/+$/g, '')
            .replace(/\/+/g, '/');
    }

    private upsertMeta(attribute: 'name' | 'property', key: string, content?: string): void {
        if (content) {
            this.meta.updateTag({ [attribute]: key, content });
        } else {
            this.meta.removeTag(`${attribute}='${key}'`);
        }
    }

    private upsertCanonicalLink(href?: string): void {
        const head = this.document?.head;
        if (!head) {
            return;
        }
        const links = head.getElementsByTagName('link');
        let canonicalLink: HTMLLinkElement | undefined;
        for (let i = 0; i < links.length; i++) {
            if ((links[i].getAttribute('rel') || '').toLowerCase() === 'canonical') {
                canonicalLink = links[i];
                break;
            }
        }
        if (!href) {
            if (canonicalLink?.parentNode) {
                canonicalLink.parentNode.removeChild(canonicalLink);
            }
            return;
        }
        if (!canonicalLink) {
            canonicalLink = this.document.createElement('link');
            canonicalLink.setAttribute('rel', 'canonical');
            head.appendChild(canonicalLink);
        }
        canonicalLink.setAttribute('href', href);
    }
}
