import { ChildProcess, spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { AddressInfo } from 'net';
import yargs from 'yargs/yargs';
import { previewCommand, resolvePreviewOptions } from '../src/preview';
import { normalizePreviewBaseHref, PreviewServer, resolvePreviewOutputDir, startPreviewServer } from '../src/preview-server';

const repoRoot = path.resolve(__dirname, '../../..');
const cliBin = path.resolve(__dirname, '../bin/docgeni');

interface Response {
    status: number;
    headers: http.IncomingHttpHeaders;
    body: string;
}

function request(port: number, urlPath: string, method = 'GET') {
    return new Promise<Response>((resolve, reject) => {
        http.request({ host: '127.0.0.1', port, path: urlPath, method }, (res) => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => (body += chunk));
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
        })
            .on('error', reject)
            .end();
    });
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
        return (urlPath: string, method?: string) => request((server.server.address() as AddressInfo).port, urlPath, method);
    };

    beforeEach(() => {
        cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-preview-')));
        outputDir = path.join(cwd, 'dist/docgeni-site');
        write('index.html', '<html>home</html>');
        write('guide/index.html', '<html>guide</html>');
        write('about.html', '<html>about</html>');
        write('main.js', 'console.log(1);');
        write('styles.css', 'body{}');
        write('font.woff2', 'font');
        write('data.bin', 'bin');
        fs.writeFileSync(path.join(cwd, 'secret.txt'), 'secret');
    });

    afterEach(async () => {
        await Promise.all(servers.splice(0).map((server) => server.close()));
        fs.rmSync(cwd, { recursive: true, force: true });
    });

    it('should serve the entry, directory indexes and clean URLs', async () => {
        const get = await start();
        const home = await get('/');
        expect(home.status).toBe(200);
        expect(home.body).toBe('<html>home</html>');
        for (const urlPath of ['/guide', '/guide/', '/guide/index.html', '/guide?x=1']) {
            expect((await get(urlPath)).body)
                .withContext(urlPath)
                .toBe('<html>guide</html>');
        }
        expect((await get('/about')).body).toBe('<html>about</html>');
    });

    it('should set MIME types for static assets', async () => {
        const get = await start();
        const expected = {
            '/': 'text/html; charset=utf-8',
            '/main.js': 'text/javascript; charset=utf-8',
            '/styles.css': 'text/css; charset=utf-8',
            '/font.woff2': 'font/woff2',
            '/data.bin': 'application/octet-stream',
        };
        for (const [urlPath, type] of Object.entries(expected)) {
            expect((await get(urlPath)).headers['content-type'])
                .withContext(urlPath)
                .toBe(type);
        }
    });

    it('should support HEAD and reject other methods', async () => {
        const get = await start();
        const head = await get('/main.js', 'HEAD');
        expect(head.status).toBe(200);
        expect(head.body).toBe('');
        expect(head.headers['content-length']).toBe(String('console.log(1);'.length));
        const post = await get('/', 'POST');
        expect(post.status).toBe(405);
        expect(post.headers.allow).toBe('GET, HEAD');
    });

    it('should fall back to the entry for SPA routes', async () => {
        const get = await start();
        const res = await get('/missing/page');
        expect(res.status).toBe(200);
        expect(res.body).toBe('<html>home</html>');
        expect((await get('/missing.js')).status).toBe(404);
    });

    it('should treat a 404.html copied from the entry as an SPA fallback', async () => {
        write('404.html', '<html>home</html>');
        const res = await (await start())('/guide/intro');
        expect(res.status).toBe(200);
        expect(res.body).toBe('<html>home</html>');
    });

    it('should return a dedicated 404.html with status 404', async () => {
        write('404.html', '<html>missing</html>');
        const res = await (await start())('/missing/page');
        expect(res.status).toBe(404);
        expect(res.body).toBe('<html>missing</html>');
    });

    it('should serve under baseHref and redirect the root', async () => {
        const get = await start('/docs');
        expect(servers[0].url).toMatch(/\/docs\/$/);
        for (const urlPath of ['/', '/docs']) {
            const res = await get(urlPath);
            expect(res.status).toBe(302);
            expect(res.headers.location).toBe('/docs/');
        }
        expect((await get('/?a=1')).headers.location).toBe('/docs/?a=1');
        expect((await get('/docs/')).body).toBe('<html>home</html>');
        expect((await get('/docs/guide')).body).toBe('<html>guide</html>');
        expect((await get('/docs/main.js')).body).toBe('console.log(1);');
        expect((await get('/guide')).status).toBe(404);
        expect((await get('/docsx/guide')).status).toBe(404);
    });

    it('should normalize baseHref values', () => {
        expect(normalizePreviewBaseHref()).toBe('/');
        expect(normalizePreviewBaseHref('/')).toBe('/');
        expect(normalizePreviewBaseHref('./')).toBe('/');
        expect(normalizePreviewBaseHref('docs')).toBe('/docs/');
        expect(normalizePreviewBaseHref('https://example.com/docs')).toBe('/docs/');
    });

    it('should detect baseHref from the entry unless one is configured', async () => {
        write('index.html', '<html><base href="/built/">home</html>');
        expect((await (await start())('/')).headers.location).toBe('/built/');
        expect((await (await start('/configured/'))('/')).headers.location).toBe('/configured/');
    });

    it('should block path traversal', async () => {
        const get = await start();
        for (const urlPath of ['/../../secret.txt', '/%2e%2e/%2e%2e/secret.txt', '/..%2f..%2fsecret.txt', '/..%5csecret.txt', '/a%00']) {
            const res = await get(urlPath);
            expect(res.status).withContext(urlPath).toBe(403);
            expect(res.body).not.toContain('secret');
        }
        expect((await get('/%E0%A4%A')).status).toBe(400);
        if (process.platform !== 'win32') {
            fs.symlinkSync(path.join(cwd, 'secret.txt'), path.join(outputDir, 'link.txt'));
            expect((await get('/link.txt')).body).not.toContain('secret');
        }
    });

    for (const entry of ['index.csr.html', 'index.html']) {
        it(`should fall back to the SSR browser output with ${entry}`, async () => {
            fs.rmSync(outputDir, { recursive: true, force: true });
            const shell = '<html><base href="/docs/">shell</html>';
            write(`browser/${entry}`, shell);
            write('browser/main.js', 'console.log(2);');
            write('server/server.mjs', 'export {};');

            const get = await start();
            expect(servers[0].root).toBe(path.join(outputDir, 'browser'));
            expect(servers[0].url).toMatch(/\/docs\/$/);
            expect((await get('/')).headers.location).toBe('/docs/');
            expect((await get('/docs/')).body).toBe(shell);
            expect((await get('/docs/guide/intro')).body).toBe(shell);
            const script = await get('/docs/main.js');
            expect(script.body).toBe('console.log(2);');
            expect(script.headers['content-type']).toBe('text/javascript; charset=utf-8');
            expect((await get('/docs/server/server.mjs')).status).toBe(404);
            expect((await get('/docs/../server/server.mjs')).status).toBe(403);
        });
    }

    it('should prefer an entry in the output root over a browser subdirectory', async () => {
        write('browser/index.html', '<html><base href="/nested/">nested</html>');
        expect(resolvePreviewOutputDir(outputDir)).toBe(outputDir);
        const res = await (await start())('/');
        expect(res.status).toBe(200);
        expect(res.body).toBe('<html>home</html>');
    });

    it('should fail when the build output or entry is missing', async () => {
        await expectAsync(startPreviewServer({ outputDir: path.join(cwd, 'none'), port: 0 })).toBeRejectedWithError(
            /does not exist.*docgeni build/,
        );
        fs.rmSync(path.join(outputDir, 'index.html'));
        write('server/index.html', 'server');
        await expectAsync(startPreviewServer({ outputDir, port: 0 })).toBeRejectedWithError(/index.html.*docgeni build/);
    });

    it('should reject an invalid port', async () => {
        await expectAsync(startPreviewServer({ outputDir, port: 70000 })).toBeRejectedWithError(/Invalid preview port/);
    });

    describe('command', () => {
        const parse = (args: string[]) =>
            new Promise<any>((resolve, reject) => {
                yargs(args)
                    .exitProcess(false)
                    .command({ ...previewCommand, handler: (argv) => resolve(argv) })
                    .fail((message, error) => reject(error || new Error(message)))
                    .parse();
            });

        const runCli = (config: object, args: string[]) => {
            fs.writeFileSync(path.join(cwd, '.docgenirc.json'), JSON.stringify(config));
            const child: ChildProcess = spawn(
                process.execPath,
                ['--require', require.resolve('ts-node/register/transpile-only'), cliBin, 'preview', ...args],
                {
                    cwd,
                    env: {
                        ...process.env,
                        DOCGENI_ENV: 'test',
                        TS_NODE_PROJECT: path.join(repoRoot, 'tsconfig.spec-node.json'),
                    },
                    stdio: ['ignore', 'pipe', 'pipe'],
                },
            );
            let output = '';
            const exited = new Promise<number>((resolve, reject) => {
                child.on('error', reject);
                child.on('close', (code) => resolve(code));
            });
            const ready = new Promise<string>((resolve, reject) => {
                const onData = (chunk) => {
                    output += chunk;
                    const match = /running at (http:\/\/\S+)\r?\n/.exec(output);
                    if (match) {
                        resolve(match[1]);
                    }
                };
                child.stdout.on('data', onData);
                child.stderr.on('data', onData);
                exited.then(() => reject(new Error(output)), reject);
            });
            ready.catch(() => undefined);
            return { child, exited, ready, output: () => output };
        };

        it('should parse default and custom options', async () => {
            expect(await parse(['preview'])).toEqual(jasmine.objectContaining({ port: 4173, host: '127.0.0.1' }));
            expect(await parse(['preview', '--port', '5000', '--host', '0.0.0.0'])).toEqual(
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
            expect(resolvePreviewOptions({ port: 5000, host: '0.0.0.0' }, { outputDir: 'out', baseHref: '/docs/' }, cwd)).toEqual({
                outputDir: path.join(cwd, 'out'),
                baseHref: '/docs/',
                host: '0.0.0.0',
                port: 5000,
            });
        });

        it('should exit with a non-zero code when the output is missing', async () => {
            const cli = runCli({ outputDir: 'missing' }, ['--port', '0']);
            expect(await cli.exited)
                .withContext(cli.output())
                .toBe(1);
            expect(cli.output()).toContain('Run "docgeni build" first.');
            expect(fs.existsSync(path.join(cwd, '.docgeni'))).toBe(false);
        }, 60000);

        it('should serve the configured output without rebuilding', async () => {
            fs.renameSync(outputDir, path.join(cwd, 'out'));
            const cli = runCli({ outputDir: 'out', baseHref: '/docs/' }, ['--port', '0', '--host', '127.0.0.1']);
            try {
                const url = new URL(await cli.ready);
                expect(url.hostname).toBe('127.0.0.1');
                expect(url.pathname).toBe('/docs/');
                expect((await request(Number(url.port), '/docs/guide')).body).toBe('<html>guide</html>');
                expect(cli.output()).not.toContain('Usage:');
                expect(fs.existsSync(path.join(cwd, '.docgeni'))).toBe(false);
            } finally {
                cli.child.kill();
                await cli.exited;
            }
        }, 60000);
    });
});
