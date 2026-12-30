import { getOnlySelectorExample, matchOnlySelector, parseOnlySelectors } from './only-filter';

describe('#only-filter', () => {
    it('should prefer lib/component when the first segment matches a library name', () => {
        const selectors = parseOnlySelectors(['button/foo'], ['button', 'alib']);
        expect(selectors[0].kind).toEqual('lib-component');
        expect(selectors[0].lib).toEqual('button');
        expect(selectors[0].component).toEqual('foo');
        expect(matchOnlySelector(selectors[0], 'button', 'foo')).toEqual('component');
        expect(matchOnlySelector(selectors[0], 'alib', 'button')).toEqual('none');
    });

    it('should treat two segments as component/example when the first segment is not a library name', () => {
        const selectors = parseOnlySelectors(['button/basic'], ['alib']);
        expect(selectors[0].kind).toEqual('component-example');
        expect(matchOnlySelector(selectors[0], 'alib', 'button')).toEqual('example');
        expect(getOnlySelectorExample(selectors[0])).toEqual('basic');
        expect(matchOnlySelector(selectors[0], 'other', 'button')).toEqual('example');
    });

    it('should parse component and lib/component/example selectors', () => {
        const selectors = parseOnlySelectors(['button', 'alib/button/basic'], ['alib']);
        expect(selectors[0].kind).toEqual('component');
        expect(matchOnlySelector(selectors[0], 'alib', 'button')).toEqual('component');
        expect(selectors[1].kind).toEqual('lib-component-example');
        expect(matchOnlySelector(selectors[1], 'alib', 'button')).toEqual('example');
        expect(matchOnlySelector(selectors[1], 'other', 'button')).toEqual('none');
        expect(getOnlySelectorExample(selectors[1])).toEqual('basic');
    });
});
