import { translateByLocale } from './translate.pipe';

describe('translate OVERVIEW ans EXAMPLE', () => {
    it('should translate correct zh-cn', () => {
        expect(translateByLocale('OVERVIEW', 'zh-cn')).toEqual('概览');
        expect(translateByLocale('EXAMPLES', 'zh-cn')).toEqual('示例');
        expect(translateByLocale('APPEARANCE_LIGHT', 'zh-cn')).toEqual('浅色');
        expect(translateByLocale('APPEARANCE_DARK', 'zh-cn')).toEqual('深色');
        expect(translateByLocale('APPEARANCE_SYSTEM', 'zh-cn')).toEqual('跟随系统');
        expect(translateByLocale('EXAMPLES_NOT_FOUND', 'zh-cn')).toEqual('EXAMPLES_NOT_FOUND');
    });

    it('should translate correct for en-us', () => {
        expect(translateByLocale('OVERVIEW', 'en-us')).toEqual('Overview');
        expect(translateByLocale('EXAMPLES', 'en-us')).toEqual('Examples');
        expect(translateByLocale('APPEARANCE_LIGHT', 'en-us')).toEqual('Light');
        expect(translateByLocale('APPEARANCE_DARK', 'en-us')).toEqual('Dark');
        expect(translateByLocale('APPEARANCE_SYSTEM', 'en-us')).toEqual('System');
    });

    it('should translate correct for en-US', () => {
        expect(translateByLocale('OVERVIEW', 'en-US')).toEqual('Overview');
        expect(translateByLocale('EXAMPLES', 'en-US')).toEqual('Examples');
        expect(translateByLocale('APPEARANCE_LIGHT', 'en-US')).toEqual('Light');
        expect(translateByLocale('APPEARANCE_DARK', 'en-US')).toEqual('Dark');
        expect(translateByLocale('APPEARANCE_SYSTEM', 'en-US')).toEqual('System');
    });

    it('should translate correct result for not support lang', () => {
        expect(translateByLocale('OVERVIEW', 'not-found')).toEqual('Overview');
        expect(translateByLocale('EXAMPLES', 'not-found')).toEqual('Examples');
        expect(translateByLocale('APPEARANCE_SYSTEM', 'not-found')).toEqual('System');
    });
});
