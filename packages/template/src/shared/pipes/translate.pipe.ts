import { GlobalContext } from './../../services/global-context';
import { Pipe, PipeTransform, inject } from '@angular/core';

const TRANSLATES: Record<string, Record<string, string>> = {
    'zh-cn': {
        OVERVIEW: '概览',
        EXAMPLES: '示例',
        HOME: '首页',
        LAST_UPDATED_TIME: '最后更新',
        EDIT_THIS_PAGE: '编辑此页',
        PRE_PAGE: '上一篇',
        NEXT_PAGE: '下一篇',
        SEARCH: '搜索',
        APPEARANCE_LIGHT: '浅色',
        APPEARANCE_DARK: '深色',
        APPEARANCE_SYSTEM: '跟随系统',
        PAGE_NOT_FOUND: '页面不存在',
        PAGE_NOT_FOUND_DESCRIPTION: '你访问的页面不存在，或已被移动。',
        BACK_TO_HOME: '返回首页',
    },
    'en-us': {
        OVERVIEW: 'Overview',
        EXAMPLES: 'Examples',
        HOME: 'Home',
        LAST_UPDATED_TIME: 'Last updated',
        EDIT_THIS_PAGE: 'Edit this page',
        PRE_PAGE: 'Previous',
        NEXT_PAGE: 'Next',
        SEARCH: 'Search',
        APPEARANCE_LIGHT: 'Light',
        APPEARANCE_DARK: 'Dark',
        APPEARANCE_SYSTEM: 'System',
        PAGE_NOT_FOUND: 'Page not found',
        PAGE_NOT_FOUND_DESCRIPTION: "The page you're looking for doesn't exist or has been moved.",
        BACK_TO_HOME: 'Back to home',
    },
};

export function translateByLocale(key: string, locale: string): string {
    const langTranslates: Record<string, string> = TRANSLATES[locale.toLowerCase()] || TRANSLATES['en-us'];
    return langTranslates[key] ?? key;
}

@Pipe({ name: 'dgTranslate', pure: false })
export class TranslatePipe implements PipeTransform {
    private global = inject(GlobalContext);

    transform(key: string): string {
        return translateByLocale(key, this.global.locale);
    }
}
