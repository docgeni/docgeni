import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import yargs from 'yargs/yargs';
import { AddressInfo } from 'net';
import { previewCommand, readBuiltBaseHref, resolvePreviewOptions } from './preview';
import { PreviewServer, resolvePreviewOutputDir, startPreviewServer } from './preview-server';
import { buildCommand } from './build';
import { serveCommand } from './serve';

interface Response {
    status: number;
    headers: http.IncomingHttpHeaders;
    body: string;
}

describe('#cli preview', () => {
    let cwd: string;
    let outputDir: string;
    const servers: PreviewServer[] = [];

    const write = (file: string, content: string) => {
        const absPath = path.join(outputDir, file);
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, content);
    };

    const start = async (baseHref?: string) => {
        const server = await startPreviewServer({ outputDir, baseHref, port: 0 });
        servers.push(server);
        return server;
    };

    const request = (server: PreviewServer, urlPath: string, method = 'GET') =>
        new Promise<Response>((resolve, reject) => {
            const { port } = server.server.address() as AddressInfo;
            http.request({ host: '127.0.0.1', port, path: urlPath, method }, (res) => {
                let body = '';
                res.setEncoding('utf8');
                res.on('data', (chunk) => (body += chunk));
                res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
            })
                .on('error', reject)
                .end();
        });

    beforeEach(() => {
        cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-preview-')));
        outputDir = path.join(cwd, 'dist/docgeni-site');
        write('index.html', '<html>home</html>');
        write('guide/index.html', '<html>guide</html>');
        write('about.html', '<html>about</html>');
        write('main.js', 'console.log(1);');
        write('styles.css', 'body{}');
        write('font.woff2', 'font');
        fs.writeFileSync(path.join(cwd, 'secret.txt'), 'secret');
    });

    afterEach(async () => {
        await Promise.all(servers.splice(0).map((server) => server.close()));
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    it('should serve the root, directories and clean URLs', async () => {
        const server = await start();
        expect((await request(server, '/')).body).toBe('<html>home</html>');
        for (const urlPath of ['/guide', '/guide/', '/guide/index.html', '/guide?x=1']) {
            expect((await request(server, urlPath)).body)
                .withContext(urlPath)
                .toBe('<html>guide</html>');
        }
        expect((await request(server, '/about')).body).toBe('<html>about</html>');
    });

    it('should set MIME types for static assets', async () => {
        const server = await start();
        expect((await request(server, '/main.js')).headers['content-type']).toBe('text/javascript; charset=utf-8');
        expect((await request(server, '/styles.css')).headers['content-type']).toBe('text/css; charset=utf-8');
        expect((await request(server, '/font.woff2')).headers['content-type']).toBe('font/woff2');
    });

    it('should fall back to index.html without 404.html', async () => {
        const server = await start();
        const res = await request(server, '/missing/page');
        expect(res.status).toBe(200);
        expect(res.body).toBe('<html>home</html>');
    });

    it('should return 404.html with status 404 for unknown routes', async () => {
        write('404.html', '<html>missing</html>');
        const server = await start();
        const res = await request(server, '/missing/page');
        expect(res.status).toBe(404);
        expect(res.body).toBe('<html>missing</html>');
    });

    it('should block path traversal', async () => {
        const server = await start();
        for (const urlPath of ['/../../secret.txt', '/%2e%2e/%2e%2e/secret.txt', '/..%2f..%2fsecret.txt', '/..%5csecret.txt']) {
            const res = await request(server, urlPath);
            expect(res.status).withContext(urlPath).toBe(403);
            expect(res.body).not.toContain('secret');
        }
        expect((await request(server, '/%E0%A4%A')).status).toBe(400);
        if (process.platform !== 'win32') {
            fs.symlinkSync(path.join(cwd, 'secret.txt'), path.join(outputDir, 'link.txt'));
            expect((await request(server, '/link.txt')).body).not.toContain('secret');
        }
    });

    it('should support HEAD and reject other methods', async () => {
        const server = await start();
        const head = await request(server, '/main.js', 'HEAD');
        expect(head.status).toBe(200);
        expect(head.body).toBe('');
        expect(head.headers['content-length']).toBe(String('console.log(1);'.length));
        expect((await request(server, '/', 'POST')).status).toBe(405);
    });

    it('should serve under baseHref', async () => {
        const server = await start('/docs');
        expect(server.url).toMatch(/\/docs\/$/);
        for (const urlPath of ['/', '/docs']) {
            const res = await request(server, urlPath);
            expect(res.status).toBe(302);
            expect(res.headers.location).toBe('/docs/');
        }
        expect((await request(server, '/docs/')).body).toBe('<html>home</html>');
        expect((await request(server, '/docs/guide')).body).toBe('<html>guide</html>');
        expect((await request(server, '/docs/main.js')).body).toBe('console.log(1);');
        expect((await request(server, '/guide')).status).toBe(404);
    });

    for (const entry of ['index.csr.html', 'index.html']) {
        it(`should serve the SSR browser output with ${entry}`, async () => {
            fs.rmSync(outputDir, { recursive: true, force: true });
            const shell = '<html><base href="/docs/">shell</html>';
            write(`browser/${entry}`, shell);
            write('browser/main.js', 'console.log(2);');
            write('browser/assets/logo.svg', '<svg></svg>');
            write('server/server.mjs', 'export {};');

            const baseHref = readBuiltBaseHref(resolvePreviewOutputDir(outputDir));
            expect(baseHref).toBe('/docs/');
            const server = await start(baseHref);
            expect((await request(server, '/')).headers.location).toBe('/docs/');
            expect((await request(server, '/docs/')).body).toBe(shell);
            expect((await request(server, '/docs/guide/intro')).body).toBe(shell);
            const script = await request(server, '/docs/main.js');
            expect(script.body).toBe('console.log(2);');
            expect(script.headers['content-type']).toBe('text/javascript; charset=utf-8');
            expect((await request(server, '/docs/assets/logo.svg')).body).toBe('<svg></svg>');
            expect((await request(server, '/docs/server/server.mjs')).body).toBe(shell);
        });
    }

    it('should prefer output in the root directory over a browser subdirectory', () => {
        write('browser/index.html', '<html>nested</html>');
        expect(resolvePreviewOutputDir(outputDir)).toBe(outputDir);
    });

    it('should fail when the build output is missing', async () => {
        await expectAsync(startPreviewServer({ outputDir: path.join(cwd, 'none'), port: 0 })).toBeRejectedWithError(/docgeni build/);
        fs.rmSync(path.join(outputDir, 'index.html'));
        await expectAsync(startPreviewServer({ outputDir, port: 0 })).toBeRejectedWithError(/index.html.*docgeni build/);
    });

    describe('command', () => {
        const parse = (command: typeof previewCommand, args: string[]) =>
            new Promise<any>((resolve, reject) => {
                yargs(args)
                    .exitProcess(false)
                    .command({ ...command, handler: (argv) => resolve(argv) })
                    .fail((message, error) => reject(error || new Error(message)))
                    .parse();
            });

        const withCwd = async (fn: () => Promise<void>, config = '') => {
            fs.writeFileSync(path.join(cwd, '.docgenirc.js'), `module.exports = { ${config} };`);
            const original = process.cwd();
            process.chdir(cwd);
            try {
                await fn();
            } finally {
                process.chdir(original);
            }
        };

        it('should parse default and custom options', async () => {
            expect(await parse(previewCommand, ['preview'])).toEqual(jasmine.objectContaining({ port: 4173, host: '127.0.0.1' }));
            expect(await parse(previewCommand, ['preview', '--port', '5000', '--host', '0.0.0.0'])).toEqual(
                jasmine.objectContaining({ port: 5000, host: '0.0.0.0' }),
            );
        });

        it('should resolve outputDir and baseHref from config', () => {
            expect(resolvePreviewOptions({}, {}, cwd)).toEqual({
                outputDir: path.join(cwd, 'dist/docgeni-site'),
                baseHref: undefined,
                host: '127.0.0.1',
                port: 4173,
            });
            expect(resolvePreviewOptions({}, { outputDir: 'out', baseHref: '/docs/' }, cwd)).toEqual(
                jasmine.objectContaining({ outputDir: path.join(cwd, 'out'), baseHref: '/docs/' }),
            );
        });

        it('should set a non-zero exit code when the output is missing', async () => {
            const error = spyOn(console, 'error');
            const previous = process.exitCode;
            try {
                await withCwd(async () => {
                    await previewCommand.handler({ port: 0, host: '127.0.0.1' } as any);
                    expect(process.exitCode).toBe(1);
                }, `outputDir: 'missing'`);
            } finally {
                process.exitCode = previous;
            }
            expect(error).toHaveBeenCalledWith(jasmine.stringMatching(/Run "docgeni build" first/));
        });

        it('should keep rewrites and hooks when building or serving from a config file', async () => {
            await withCwd(async () => {
                for (const [command, name] of [
                    [buildCommand, 'build'],
                    [serveCommand, 'serve'],
                ] as const) {
                    const argv = await parse(command, [name]);
                    expect(argv.rewrites).toEqual({ 'guide/old-page.md': 'start/new' });
                    expect(typeof argv.hooks.beforeBuild).toBe('function');
                }
            }, `rewrites: { 'guide/old-page.md': 'start/new' }, hooks: { beforeBuild() {} }`);
        });
    });
});
