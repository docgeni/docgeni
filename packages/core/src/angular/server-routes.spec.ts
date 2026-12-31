import { buildServerRoutesFile, resolveServerRoutes } from './server-routes';
import { ValidationError } from '../errors';

describe('#server-routes', () => {
    it('should keep examples client-rendered and prerender the rest for ssg', () => {
        expect(resolveServerRoutes('ssg')).toEqual([
            { path: '~examples/:name', renderMode: 'client' },
            { path: '**', renderMode: 'prerender' },
        ]);
    });

    it('should keep examples client-rendered and server-render the rest for ssr', () => {
        expect(resolveServerRoutes('ssr')).toEqual([
            { path: '~examples/:name', renderMode: 'client' },
            { path: '**', renderMode: 'server' },
        ]);
    });

    it('should prepend custom routes and allow overriding built-in paths', () => {
        expect(
            resolveServerRoutes('ssg', [
                { path: 'guides/playground', renderMode: 'client' },
                { path: '~examples/:name', renderMode: 'prerender' },
            ]),
        ).toEqual([
            { path: 'guides/playground', renderMode: 'client' },
            { path: '~examples/:name', renderMode: 'prerender' },
            { path: '**', renderMode: 'prerender' },
        ]);
    });

    it('should keep a custom catch-all last', () => {
        expect(
            resolveServerRoutes('ssr', [
                { path: 'admin/**', renderMode: 'client' },
                { path: '**', renderMode: 'client' },
            ]),
        ).toEqual([
            { path: 'admin/**', renderMode: 'client' },
            { path: '~examples/:name', renderMode: 'client' },
            { path: '**', renderMode: 'client' },
        ]);
    });

    it('should generate the Angular server routes file', () => {
        const content = buildServerRoutesFile('ssg', [{ path: 'components/button/examples', renderMode: 'client' }]);
        expect(content).toContain(`path: 'components/button/examples'`);
        expect(content).toContain('RenderMode.Client');
        expect(content).toContain(`path: '~examples/:name'`);
        expect(content).toContain('RenderMode.Prerender');
        expect(content).not.toContain('__WILDCARD_RENDER_MODE__');
    });

    it('should reject invalid server routes', () => {
        expect(() => resolveServerRoutes('ssg', [{ path: '/guides', renderMode: 'client' }])).toThrowError(
            ValidationError,
            'serverRoutes[0].path must be a route path without a leading slash, whitespace or quotes, current is "/guides"',
        );
        expect(() => resolveServerRoutes('ssg', [{ path: 'guides', renderMode: 'server' }])).toThrowError(
            ValidationError,
            'serverRoutes[0].renderMode server requires renderMode ssr',
        );
        expect(() =>
            resolveServerRoutes('ssr', [
                { path: '**', renderMode: 'server' },
                { path: 'admin', renderMode: 'client' },
            ]),
        ).toThrowError(ValidationError, 'serverRoutes catch-all path(**) must be the last item');
        expect(() =>
            resolveServerRoutes('ssg', [
                { path: 'guides', renderMode: 'client' },
                { path: 'guides', renderMode: 'prerender' },
            ]),
        ).toThrowError(ValidationError, 'serverRoutes path(guides) is duplicated');
    });
});
