import { parseOnlyOption } from './only-option';

describe('only-option', () => {
    it('should parse repeated and comma-separated selectors', () => {
        expect(parseOnlyOption(['button, alert', 'alib/card', 'button'])).toEqual(['button', 'alert', 'alib/card']);
        expect(parseOnlyOption('button, alib/button/basic')).toEqual(['button', 'alib/button/basic']);
        expect(parseOnlyOption(undefined)).toEqual([]);
    });
});
