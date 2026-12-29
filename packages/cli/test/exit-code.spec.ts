import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const repoRoot = path.resolve(__dirname, '../../..');
const cliBin = path.resolve(__dirname, '../bin/docgeni');

function runBuild(config: object, docs: Record<string, string>): Promise<{ code: number; output: string }> {
    const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-exit-')));
    fs.writeFileSync(path.join(cwd, '.docgenirc.json'), JSON.stringify(config));
    fs.mkdirSync(path.join(cwd, 'docs'));
    for (const [file, content] of Object.entries(docs)) {
        fs.writeFileSync(path.join(cwd, 'docs', file), content);
    }
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            ['--require', require.resolve('ts-node/register/transpile-only'), cliBin, 'build', '--skip-site', '--progress=false'],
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
        child.stdout.on('data', (chunk) => (output += chunk));
        child.stderr.on('data', (chunk) => (output += chunk));
        const cleanup = () => fs.rmSync(cwd, { recursive: true, force: true });
        child.on('error', (error) => {
            cleanup();
            reject(error);
        });
        child.on('close', (code) => {
            cleanup();
            resolve({ code, output: output.replace(/\u001b\[[0-9;]*m/g, '') });
        });
    });
}

describe('#cli exit code', () => {
    const docs = { 'a.md': '# A', 'b.md': '# B' };
    const failures: { name: string; config: object; docs?: Record<string, string>; message: RegExp }[] = [
        { name: 'invalid rewrite', config: { rewrites: { '../a.md': 'x' } }, message: /rewrites key "\.\.\/a\.md" is invalid/ },
        { name: 'missing rewrite source', config: { rewrites: { 'missing.md': 'x' } }, message: /does not match any Markdown file/ },
        { name: 'duplicate rewrite target', config: { rewrites: { 'a.md': 'x', 'b.md': 'x' } }, message: /both target the route/ },
        { name: 'conflicting rewrite route', config: { rewrites: { 'a.md': 'b' } }, message: /conflicts with an existing route/ },
        {
            name: 'dead link to a rewritten route',
            config: { rewrites: { 'a.md': 'x' } },
            docs: { 'a.md': '# A', 'b.md': '[a](/a)' },
            message: /Dead links detected/,
        },
        { name: 'existing mode validation', config: { mode: 'unknown' }, message: /mode must be full or lite/ },
        { name: 'missing docs dir', config: { docsDir: 'nope' }, message: /docs dir\(nope\) has not exists/ },
    ];

    it('should exit with a non-zero code when validation fails', async () => {
        const results = await Promise.all(failures.map((failure) => runBuild(failure.config, failure.docs || docs)));
        results.forEach((result, index) => {
            const failure = failures[index];
            expect(result.code).withContext(`${failure.name}: ${result.output}`).toBe(1);
            expect(result.output).withContext(failure.name).toMatch(failure.message);
        });
    }, 120000);

    it('should exit with 0 when the build succeeds', async () => {
        const result = await runBuild({ rewrites: { 'a.md': 'x' } }, docs);
        expect(result.code).withContext(result.output).toBe(0);
    }, 60000);
});
