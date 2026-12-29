import { runInNewContext } from 'vm';
import { applySiteIndexHtmlBootstrap } from './site-index-html';

const INDEX_HTML = `<!doctype html>
<html lang="en">
  <head>
    <base href="/" />
  </head>
  <body><dg-root></dg-root></body>
</html>`;

describe('#site-index-html', () => {
    function runBootstrap(
        html: string,
        options: { storage?: Record<string, string>; pathname?: string; baseURI?: string; prefersDark?: boolean } = {},
    ) {
        const script = html.match(/<script data-docgeni-bootstrap>([\s\S]*?)<\/script>/)![1];
        const attributes: Record<string, string> = {};
        const styles: Record<string, string> = {};
        const context = {
            URL,
            document: {
                baseURI: options.baseURI || 'https://example.com/',
                documentElement: {
                    setAttribute: (name: string, value: string) => (attributes[name] = value),
                    removeAttribute: (name: string) => delete attributes[name],
                    style: { setProperty: (name: string, value: string) => (styles[name] = value) },
                },
            },
            window: {
                localStorage: { getItem: (key: string) => options.storage?.[key] ?? null },
                matchMedia: () => ({ matches: !!options.prefersDark }),
            },
            location: { pathname: options.pathname || '/' },
            navigator: { language: 'fr-FR' },
        };
        runInNewContext(script, context);
        return { attributes, styles };
    }

    it('should restore dark and system appearance before bootstrap', () => {
        const html = applySiteIndexHtmlBootstrap(INDEX_HTML, { defaultLocale: 'en-us', appearance: true });

        expect(runBootstrap(html, { storage: { 'docgeni-theme': 'dark' } })).toEqual({
            attributes: { theme: 'dark' },
            styles: { 'color-scheme': 'dark' },
        });
        expect(runBootstrap(html, { storage: { 'docgeni-theme': 'system' }, prefersDark: true }).attributes.theme).toBe('dark');
        expect(runBootstrap(html).attributes.theme).toBe('light');

        const disabled = applySiteIndexHtmlBootstrap(INDEX_HTML, { defaultLocale: 'en-us', appearance: false });
        expect(runBootstrap(disabled).attributes.theme).toBeUndefined();
    });

    it('should write default lang and dir and bootstrap the active locale', () => {
        const html = applySiteIndexHtmlBootstrap(INDEX_HTML, {
            defaultLocale: 'ar',
            locales: [
                { key: 'ar', name: 'العربية' },
                { key: 'en', name: 'English', lang: 'en-US' },
                { key: 'custom', name: 'Custom', dir: 'rtl' },
            ],
        });
        expect(html).toContain('<html lang="ar" dir="rtl">');

        const english = runBootstrap(html, { baseURI: 'https://example.com/docs/', pathname: '/docs/en/guides' });
        expect(english.attributes.lang).toBe('en-US');
        expect(english.attributes.dir).toBeUndefined();

        const cached = runBootstrap(html, { storage: { 'docgeni-locale': 'custom' } });
        expect(cached.attributes.lang).toBe('custom');
        expect(cached.attributes.dir).toBe('rtl');

        expect(runBootstrap(html).attributes.lang).toBe('ar');
    });

    it('should be idempotent and escape config values', () => {
        const config = {
            defaultLocale: '</script>',
            locales: [
                { key: '</script>', name: 'x', lang: '"><x>' },
                { key: 'en', name: 'English' },
            ],
        };
        const html = applySiteIndexHtmlBootstrap(INDEX_HTML, config);
        expect(applySiteIndexHtmlBootstrap(html, config)).toBe(html);
        expect(html).toContain('<html lang="&quot;&gt;&lt;x&gt;">');
        expect(html.match(/<\/script>/g)!.length).toBe(1);
    });

    it('should leave content without html structure untouched', () => {
        expect(applySiteIndexHtmlBootstrap('plain', { defaultLocale: 'en-us' })).toBe('plain');
    });
});
