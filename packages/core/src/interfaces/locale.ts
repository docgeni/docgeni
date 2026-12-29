import type { DocgeniThemeConfig } from './config';

export interface Locale {
    key: string;
    name: string;
    /** Value of the html lang attribute for this locale; falls back to key **/
    lang?: string;
    /** Text direction for this locale; inferred from lang or key when omitted **/
    dir?: 'ltr' | 'rtl';
    /** Site title for this locale; falls back to the root title **/
    title?: string;
    /** Site description for this locale; falls back to the root description **/
    description?: string;
    /** Page title template for this locale; falls back to the root titleTemplate **/
    titleTemplate?: string | false;
    /** Per-locale theme layout, navbar, toc, footer and search overrides **/
    themeConfig?: DocgeniThemeConfig;
}
