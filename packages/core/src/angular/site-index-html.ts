import { DocgeniConfig, Locale } from '../interfaces';

/** Keep in sync with packages/template/src/utils/locale-attributes.ts */
const RTL_LANGUAGES = ['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ji', 'ps', 'sd', 'ug', 'ur', 'yi'];

const BOOTSTRAP_SCRIPT_PATTERN = /\s*<script data-docgeni-bootstrap>[\s\S]*?<\/script>/;

function resolveLocaleLang(key: string, locale?: Locale): string {
    return (locale?.lang || key || '').trim().replace(/_/g, '-');
}

function resolveLocaleDir(key: string, locale?: Locale): 'ltr' | 'rtl' {
    if (locale?.dir === 'ltr' || locale?.dir === 'rtl') {
        return locale.dir;
    }
    const language = resolveLocaleLang(key, locale).split('-')[0].toLowerCase();
    return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}

function escapeAttribute(value: string) {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toScriptJson(value: unknown) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

function setHtmlAttribute(attributes: string, name: string, value: string | undefined) {
    const pattern = new RegExp(`\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?(?=[\\s/]|$)`, 'i');
    const rest = attributes.replace(pattern, '');
    return value === undefined ? rest : `${rest} ${name}="${escapeAttribute(value)}"`;
}

/**
 * Writes the default locale's lang/dir onto <html> and injects a blocking bootstrap
 * script that restores the stored appearance before the first paint.
 */
export function applySiteIndexHtmlBootstrap(html: string, config: Partial<DocgeniConfig>): string {
    const headPattern = /<\/head>/i;
    const htmlPattern = /<html((?:\s[^>]*)?)>/i;
    if (!headPattern.test(html) || !htmlPattern.test(html)) {
        return html;
    }

    const locales = config.locales || [];
    const defaultLocale = config.defaultLocale || '';
    const defaultEntry = locales.find((locale) => locale.key === defaultLocale);
    const defaultLang = resolveLocaleLang(defaultLocale, defaultEntry);
    const defaultDir = resolveLocaleDir(defaultLocale, defaultEntry);

    let result = html.replace(BOOTSTRAP_SCRIPT_PATTERN, '');
    if (defaultLang) {
        result = result.replace(htmlPattern, (_match, attributes: string) => {
            const withLang = setHtmlAttribute(attributes, 'lang', defaultLang);
            return `<html${setHtmlAttribute(withLang, 'dir', defaultDir === 'rtl' ? 'rtl' : undefined)}>`;
        });
    }

    const appearanceEnabled = !!(config.appearance ?? config.switchTheme);
    const localeEntries = locales.map((locale) => [
        locale.key,
        resolveLocaleLang(locale.key, locale),
        resolveLocaleDir(locale.key, locale),
    ]);

    const statements = [
        'var d=document.documentElement,s;',
        'try{s=window.localStorage}catch(e){}',
        'function g(k){try{return s?s.getItem(k):null}catch(e){return null}}',
        "var a=g('docgeni-theme');",
        "if(a==='dark'||(a==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)){d.setAttribute('theme','dark');d.style.setProperty('color-scheme','dark')}",
    ];
    if (appearanceEnabled) {
        statements.push("else{d.setAttribute('theme','light')}");
    }
    if (localeEntries.length > 1) {
        statements.push(
            `var l=${toScriptJson(localeEntries)},f=${toScriptJson(defaultLocale)},p=location.pathname,b=new URL(document.baseURI).pathname;`,
            "if(b.slice(-1)!=='/'){b+='/'}",
            "if(p.indexOf(b)===0){p='/'+p.slice(b.length)}",
            "function n(v){return (v||'').toLowerCase().replace(/_/g,'-')}",
            'var c,i,x;',
            "for(i=0;i<l.length&&!c;i++){x='/'+l[i][0];if(p===x||p.indexOf(x+'/')===0){c=l[i]}}",
            "if(!c){var t=n(g('docgeni-locale')||navigator.language);for(i=0;i<l.length&&!c;i++){if(n(l[i][0])===t){c=l[i]}}}",
            'if(!c){for(i=0;i<l.length&&!c;i++){if(l[i][0]===f){c=l[i]}}}',
            "if(c){d.setAttribute('lang',c[1]);if(c[2]==='rtl'){d.setAttribute('dir','rtl')}else{d.removeAttribute('dir')}}",
        );
    }

    const script = `<script data-docgeni-bootstrap>(function(){try{${statements.join('')}}catch(e){}})();</script>`;
    return result.replace(/\s*<\/head>/i, (head) => `\n    ${script}${head}`);
}
