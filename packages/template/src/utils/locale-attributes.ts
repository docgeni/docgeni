import type { Locale } from '../interfaces/locale';

const RTL_LANGUAGES = ['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ji', 'ps', 'sd', 'ug', 'ur', 'yi'];

export function resolveLocaleLang(key: string, locale?: Pick<Locale, 'lang'>): string {
    return (locale?.lang || key || '').trim().replace(/_/g, '-');
}

export function resolveLocaleDir(key: string, locale?: Pick<Locale, 'lang' | 'dir'>): 'ltr' | 'rtl' {
    if (locale?.dir === 'ltr' || locale?.dir === 'rtl') {
        return locale.dir;
    }
    const language = resolveLocaleLang(key, locale).split('-')[0].toLowerCase();
    return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}
