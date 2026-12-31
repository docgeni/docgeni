import { ValidationError } from '../errors';
import { DocgeniRenderMode, DocgeniServerRoute, DocgeniServerRouteRenderMode } from '../interfaces';

export const EXAMPLES_SERVER_ROUTE_PATH = '~examples/:name';
export const WILDCARD_SERVER_ROUTE_PATH = '**';

const SERVER_ROUTE_RENDER_MODES: readonly DocgeniServerRouteRenderMode[] = ['client', 'prerender', 'server'];
const ANGULAR_RENDER_MODE: Record<DocgeniServerRouteRenderMode, string> = {
    client: 'Client',
    prerender: 'Prerender',
    server: 'Server',
};

export function assertServerRoutesConfig(
    renderMode: DocgeniRenderMode | undefined,
    serverRoutes: unknown,
): asserts serverRoutes is DocgeniServerRoute[] | undefined {
    if (serverRoutes === undefined) {
        return;
    }
    const siteRenderMode = renderMode || 'csr';
    if (siteRenderMode === 'csr') {
        throw new ValidationError('serverRoutes requires renderMode ssg or ssr');
    }
    if (!Array.isArray(serverRoutes)) {
        throw new ValidationError(`serverRoutes must be an array, current is ${JSON.stringify(serverRoutes)}`);
    }

    const seen = new Set<string>();
    serverRoutes.forEach((route, index) => {
        assertServerRoute(siteRenderMode, route, index);
        if (seen.has(route.path)) {
            throw new ValidationError(`serverRoutes path(${route.path}) is duplicated`);
        }
        seen.add(route.path);
        if (route.path === WILDCARD_SERVER_ROUTE_PATH && index !== serverRoutes.length - 1) {
            throw new ValidationError('serverRoutes catch-all path(**) must be the last item');
        }
    });
}

export function resolveServerRoutes(renderMode: 'ssg' | 'ssr', serverRoutes?: DocgeniServerRoute[]): DocgeniServerRoute[] {
    assertServerRoutesConfig(renderMode, serverRoutes);
    const customRoutes = serverRoutes || [];
    const customPaths = new Set(customRoutes.map((route) => route.path));
    const resolved = customRoutes.filter((route) => route.path !== WILDCARD_SERVER_ROUTE_PATH);

    if (!customPaths.has(EXAMPLES_SERVER_ROUTE_PATH)) {
        resolved.push({
            path: EXAMPLES_SERVER_ROUTE_PATH,
            renderMode: 'client',
        });
    }

    const customWildcard = customRoutes.find((route) => route.path === WILDCARD_SERVER_ROUTE_PATH);
    resolved.push(
        customWildcard || {
            path: WILDCARD_SERVER_ROUTE_PATH,
            renderMode: renderMode === 'ssr' ? 'server' : 'prerender',
        },
    );
    return resolved;
}

export function buildServerRoutesFile(renderMode: 'ssg' | 'ssr', serverRoutes?: DocgeniServerRoute[]): string {
    const routes = resolveServerRoutes(renderMode, serverRoutes);
    const body = routes
        .map((route) => {
            return `    {\n        path: ${quotePath(route.path)},\n        renderMode: RenderMode.${ANGULAR_RENDER_MODE[route.renderMode]},\n    },`;
        })
        .join('\n');
    return `import { RenderMode, ServerRoute } from '@angular/ssr';\n\nexport const serverRoutes: ServerRoute[] = [\n${body}\n];\n`;
}

function assertServerRoute(siteRenderMode: DocgeniRenderMode, route: DocgeniServerRoute, index: number): void {
    if (!route || typeof route !== 'object' || Array.isArray(route)) {
        throw new ValidationError(`serverRoutes[${index}] must be an object with path and renderMode, current is ${JSON.stringify(route)}`);
    }
    if (typeof route.path !== 'string' || !isServerRoutePath(route.path)) {
        throw new ValidationError(
            `serverRoutes[${index}].path must be a route path without a leading slash, whitespace or quotes, current is ${JSON.stringify(route.path)}`,
        );
    }
    if (!SERVER_ROUTE_RENDER_MODES.includes(route.renderMode)) {
        throw new ValidationError(
            `serverRoutes[${index}].renderMode must be client, prerender or server, current is ${JSON.stringify(route.renderMode)}`,
        );
    }
    if (siteRenderMode === 'ssg' && route.renderMode === 'server') {
        throw new ValidationError(`serverRoutes[${index}].renderMode server requires renderMode ssr`);
    }
}

function isServerRoutePath(path: string): boolean {
    if (path.startsWith('/') || path !== path.trim()) {
        return false;
    }
    return !/[\s\\'"`]/.test(path);
}

function quotePath(path: string): string {
    return `'${path}'`;
}
