import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { AddressInfo } from 'net';

export const DEFAULT_PREVIEW_HOST = '127.0.0.1';
export const DEFAULT_PREVIEW_PORT = 4173;

export interface PreviewServerOptions {
    outputDir: string;
    baseHref?: string;
    host?: string;
    port?: number;
}

export interface PreviewServer {
    server: http.Server;
    root: string;
    url: string;
    close(): Promise<void>;
}

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.cjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.yaml': 'text/yaml; charset=utf-8',
    '.yml': 'text/yaml; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.eot': 'application/vnd.ms-fontobject',
    '.wasm': 'application/wasm',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
};

export function normalizePreviewBaseHref(baseHref?: string): string {
    let value = (baseHref || '').trim().replace(/\\/g, '/');
    if (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(value)) {
        value = new URL(value, 'http://localhost').pathname;
    }
    try {
        value = decodeURIComponent(value);
    } catch {
        // Keep the raw value when it is not valid percent-encoding.
    }
    const segments = value.split('/').filter((segment) => segment && segment !== '.');
    return segments.length ? `/${segments.join('/')}/` : '/';
}

function isFile(filePath: string): boolean {
    try {
        return fs.statSync(filePath).isFile();
    } catch {
        return false;
    }
}

// `index.csr.html` is the only HTML entry of an SSR browser build.
const ENTRY_FILES = ['index.html', 'index.csr.html'];

export function findPreviewEntry(root: string): string | undefined {
    return ENTRY_FILES.find((file) => isFile(path.join(root, file)));
}

export function resolvePreviewOutputDir(outputDir: string): string {
    const root = path.resolve(outputDir);
    let isDirectory = false;
    try {
        isDirectory = fs.statSync(root).isDirectory();
    } catch {
        isDirectory = false;
    }
    if (!isDirectory) {
        throw new Error(`[docgeni] Output directory "${root}" does not exist. Run "docgeni build" first.`);
    }
    if (findPreviewEntry(root)) {
        return root;
    }
    // SSR builds put the browser output in `<outputDir>/browser`; `<outputDir>/server` is never served.
    const browserRoot = path.join(root, 'browser');
    if (findPreviewEntry(browserRoot) && fs.realpathSync(browserRoot) === path.join(fs.realpathSync(root), 'browser')) {
        return browserRoot;
    }
    throw new Error(`[docgeni] No "index.html" or "index.csr.html" was found in "${root}". Run "docgeni build" first.`);
}

/** Reads the base href recorded in the selected entry, e.g. from `docgeni build --base-href`. */
export function readBuiltBaseHref(root: string): string | undefined {
    const entry = findPreviewEntry(root);
    if (!entry) {
        return undefined;
    }
    const realRoot = fs.realpathSync(root);
    const entryPath = fs.realpathSync(path.join(realRoot, entry));
    if (!isInside(realRoot, entryPath)) {
        return undefined;
    }
    const html = fs.readFileSync(entryPath, 'utf8');
    const match = /<base\s[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(html);
    return (match && (match[1] ?? match[2] ?? match[3])) || undefined;
}

function isInside(root: string, target: string) {
    return target === root || target.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
}

function resolveSite(options: PreviewServerOptions) {
    const root = fs.realpathSync(resolvePreviewOutputDir(options.outputDir));
    const entry = findPreviewEntry(root);
    const base = normalizePreviewBaseHref(options.baseHref || readBuiltBaseHref(root));
    return { root, entry, base };
}

function createPreviewServer({ root, entry, base }: ReturnType<typeof resolveSite>): http.Server {
    const findFile = (relativePath: string): string | undefined => {
        const filePath = path.resolve(root, relativePath);
        if (!isInside(root, filePath) || !isFile(filePath)) {
            return undefined;
        }
        const realPath = fs.realpathSync(filePath);
        return isInside(root, realPath) ? realPath : undefined;
    };

    const entryPath = findFile(entry);
    if (!entryPath) {
        throw new Error(`[docgeni] "${entry}" in "${root}" points outside the output directory. Run "docgeni build" first.`);
    }
    // CSR builds copy index.html to 404.html, so an identical 404.html means routes are client-side.
    const notFoundPath = findFile('404.html');
    const notFoundPage = notFoundPath && !fs.readFileSync(notFoundPath).equals(fs.readFileSync(entryPath)) ? notFoundPath : undefined;

    const sendText = (res: http.ServerResponse, status: number, text: string, headers: http.OutgoingHttpHeaders = {}) => {
        res.writeHead(status, {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Length': Buffer.byteLength(text),
            ...headers,
        });
        res.end(text);
    };

    const sendFile = (req: http.IncomingMessage, res: http.ServerResponse, filePath: string, status = 200) => {
        const stat = fs.statSync(filePath);
        res.writeHead(status, {
            'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
        });
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        stream.pipe(res);
    };

    const handle = (req: http.IncomingMessage, res: http.ServerResponse) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
            return;
        }

        const rawUrl = req.url || '/';
        const queryIndex = rawUrl.search(/[?#]/);
        const rawPath = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
        const query = queryIndex === -1 ? '' : rawUrl.slice(queryIndex);

        let pathname: string;
        try {
            pathname = decodeURIComponent(rawPath);
        } catch {
            sendText(res, 400, 'Bad Request');
            return;
        }
        if (!pathname.startsWith('/')) {
            sendText(res, 400, 'Bad Request');
            return;
        }
        if (pathname.includes('\0') || pathname.includes('\\') || pathname.split('/').includes('..')) {
            sendText(res, 403, 'Forbidden');
            return;
        }

        if (base !== '/') {
            if (pathname === '/' || pathname === base.slice(0, -1)) {
                sendText(res, 302, 'Found', { Location: `${encodeURI(base)}${query}` });
                return;
            }
        }

        let filePath: string | undefined;
        if (pathname.startsWith(base)) {
            const relativePath = pathname.slice(base.length).replace(/\/+$/, '');
            if (!relativePath) {
                filePath = findFile(entry);
            } else {
                filePath = findFile(relativePath) || findFile(`${relativePath}/index.html`) || findFile(`${relativePath}.html`);
            }
        }
        if (filePath) {
            sendFile(req, res, filePath);
            return;
        }

        if (notFoundPage && isFile(notFoundPage)) {
            sendFile(req, res, notFoundPage, 404);
            return;
        }
        const extension = path.extname(pathname).toLowerCase();
        const isAsset = extension in MIME_TYPES && extension !== '.html' && extension !== '.htm';
        const fallback = pathname.startsWith(base) && !isAsset ? findFile(entry) : undefined;
        if (!fallback) {
            sendText(res, 404, 'Not Found');
            return;
        }
        sendFile(req, res, fallback);
    };

    return http.createServer((req, res) => {
        try {
            handle(req, res);
        } catch {
            if (res.headersSent) {
                res.destroy();
            } else {
                sendText(res, 500, 'Internal Server Error');
            }
        }
    });
}

export async function startPreviewServer(options: PreviewServerOptions): Promise<PreviewServer> {
    const host = options.host || DEFAULT_PREVIEW_HOST;
    const port = options.port ?? DEFAULT_PREVIEW_PORT;
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error(`[docgeni] Invalid preview port "${port}". Expected an integer between 0 and 65535.`);
    }
    const site = resolveSite(options);
    const server = createPreviewServer(site);
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
            server.off('error', reject);
            resolve();
        });
    });
    const address = server.address() as AddressInfo;
    const displayHost = host.includes(':') ? `[${host}]` : host;
    return {
        server,
        root: site.root,
        url: `http://${displayHost}:${address.port}${encodeURI(site.base)}`,
        close: () =>
            new Promise<void>((resolve, reject) => {
                server.close((error) => (error ? reject(error) : resolve()));
                server.closeAllConnections?.();
            }),
    };
}
