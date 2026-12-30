import * as shell from './shell';
import { clearFileInfoIndex, contributors, fileInfo, indexedContributors, lastUpdatedTime, preloadFileInfo } from './git';

describe('git', () => {
    it('should get lastUpdatedTime with name quotation', () => {
        const time = Math.floor(Date.now() / 1000);
        const fileName = `"test a".js`;
        spyOn(shell, 'spawnSync').and.callFake((command, args, options) => {
            expect(command).toBe('git');
            expect(args).toEqual([`log`, `--pretty=format:"%at"`, '-n', '1', fileName]);
            return {
                stdout: Buffer.from(`"${time}"`),
            } as any;
        });
        const result = lastUpdatedTime(fileName);
        expect(result).toBe(time);
    });
    it('should get lastUpdatedTime with name space ', () => {
        const time = Math.floor(Date.now() / 1000);
        const fileName = `test a.js`;
        spyOn(shell, 'spawnSync').and.callFake((command, args, options) => {
            expect(command).toBe('git');
            expect(args).toEqual([`log`, `--pretty=format:"%at"`, '-n', '1', fileName]);
            return {
                stdout: Buffer.from(`"${time}"`),
            } as any;
        });
        const result = lastUpdatedTime(fileName);
        expect(result).toBe(time);
    });
    it('should get contributors', () => {
        const fileName = `"test a".js`;
        spyOn(shell, 'spawnSync').and.callFake((command, args, options) => {
            expect(command).toBe('git');
            expect(args).toEqual([`log`, `--pretty=format:"%an"`, fileName]);
            return {
                stdout: Buffer.from(`"a"
"b"`),
            } as any;
        });
        const result = contributors(fileName);
        expect(result).toEqual(['a', 'b']);
    });
});

describe('git.fileInfo', () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');

    it('should parse lastUpdatedTime and contributors from git log output', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-'));
        const file = path.join(dir, 'doc.md');
        fs.writeFileSync(file, 'content');
        spyOn(shell, 'spawnSync').and.returnValue({
            status: 0,
            stdout: Buffer.from(
                '1700000000\tAlice\talice@users.noreply.github.com\n1690000000\tBob\tbob@example.com\n1680000000\tAlice\talice@example.com\n',
            ),
        } as any);

        const result = require('./git').fileInfo(file, dir);
        expect(result).toEqual({
            lastUpdatedTime: 1700000000000,
            contributors: [
                { name: 'Alice', email: 'alice@users.noreply.github.com', login: 'alice' },
                { name: 'Bob', email: 'bob@example.com' },
            ],
        });
    });

    it('should return empty info when file does not exist', () => {
        const result = require('./git').fileInfo('/not/exists/doc.md');
        expect(result).toEqual({});
    });

    it('should return empty info when git command fails', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-'));
        const file = path.join(dir, 'doc.md');
        fs.writeFileSync(file, 'content');
        spyOn(shell, 'spawnSync').and.returnValue({
            status: 128,
            stdout: Buffer.from(''),
        } as any);
        const result = require('./git').fileInfo(file, dir);
        expect(result).toEqual({});
    });

    it('should pass a posix relative path to git so it works on Windows', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-'));
        const file = path.join(dir, 'docs', 'guide', 'intro.md');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, 'content');
        const spawnSpy = spyOn(shell, 'spawnSync').and.returnValue({
            status: 0,
            stdout: Buffer.from('1700000000\tAlice\n'),
        } as any);

        const result = require('./git').fileInfo(file, dir);

        expect(spawnSpy).toHaveBeenCalledWith(
            'git',
            ['log', '--pretty=format:%at%x09%an%x09%ae', '--', ':(literal)docs/guide/intro.md'],
            jasmine.objectContaining({ cwd: dir, stdio: 'pipe' }),
        );
        expect(result).toEqual({
            lastUpdatedTime: 1700000000000,
            contributors: [{ name: 'Alice' }],
        });
    });

    it('should read lastUpdatedTime and contributors from a real local git repository', () => {
        if (shell.spawnSync('git', ['--version'], { stdio: 'pipe' }).status !== 0) {
            pending('git is not available');
            return;
        }
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-repo-'));
        try {
            const file = path.join(dir, 'docs', 'guide.md');
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, 'content');
            expect(shell.spawnSync('git', ['init', '-q'], { cwd: dir, stdio: 'pipe' }).status).toBe(0);
            expect(shell.spawnSync('git', ['add', 'docs/guide.md'], { cwd: dir, stdio: 'pipe' }).status).toBe(0);
            expect(
                shell.spawnSync(
                    'git',
                    [
                        '-c',
                        'user.name=Docgeni Tester',
                        '-c',
                        'user.email=tester@example.com',
                        '-c',
                        'commit.gpgsign=false',
                        'commit',
                        '-q',
                        '-m',
                        'docs: init',
                    ],
                    { cwd: dir, stdio: 'pipe' },
                ).status,
            ).toBe(0);

            const result = require('./git').fileInfo(file, dir);
            expect(result.lastUpdatedTime).toEqual(jasmine.any(Number));
            expect(result.contributors).toEqual([{ name: 'Docgeni Tester', email: 'tester@example.com' }]);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('should read a file whose name contains glob characters literally', () => {
        if (shell.spawnSync('git', ['--version'], { stdio: 'pipe' }).status !== 0) {
            pending('git is not available');
            return;
        }
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-glob-'));
        try {
            const literalFile = path.join(dir, 'docs', 'guide[1].md');
            const globFile = path.join(dir, 'docs', 'guide1.md');
            fs.mkdirSync(path.dirname(literalFile), { recursive: true });
            fs.writeFileSync(literalFile, 'literal');
            const runGit = (args: string[], author: string) =>
                shell.spawnSync(
                    'git',
                    ['-c', `user.name=${author}`, '-c', 'user.email=tester@example.com', '-c', 'commit.gpgsign=false', ...args],
                    { cwd: dir, stdio: 'pipe' },
                );
            expect(shell.spawnSync('git', ['init', '-q'], { cwd: dir, stdio: 'pipe' }).status).toBe(0);
            expect(runGit(['add', '--', ':(literal)docs/guide[1].md'], 'Literal Author').status).toBe(0);
            expect(runGit(['commit', '-q', '-m', 'docs: add literal file'], 'Literal Author').status).toBe(0);
            fs.writeFileSync(globFile, 'glob');
            expect(runGit(['add', '--all'], 'Glob Author').status).toBe(0);
            expect(runGit(['commit', '-q', '-m', 'docs: add glob file'], 'Glob Author').status).toBe(0);

            const result = require('./git').fileInfo(literalFile, dir);
            expect(result.lastUpdatedTime).toEqual(jasmine.any(Number));
            expect(result.contributors).toEqual([{ name: 'Literal Author', email: 'tester@example.com' }]);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe('git.preloadFileInfo', () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    let dir: string;

    const runGit = (args: string[], author = 'Alice') => {
        const result = shell.spawnSync(
            'git',
            ['-c', `user.name=${author}`, '-c', `user.email=${author.toLowerCase()}@example.com`, '-c', 'commit.gpgsign=false', ...args],
            { cwd: dir, stdio: 'pipe' },
        );
        expect(result.status).toBe(0);
    };
    const write = (file: string, content: string) => {
        fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        fs.writeFileSync(path.join(dir, file), content);
    };
    const commit = (author: string) => {
        runGit(['add', '--all'], author);
        runGit(['commit', '-q', '-m', `docs: ${author}`], author);
    };

    beforeEach(() => {
        if (shell.spawnSync('git', ['--version'], { stdio: 'pipe' }).status !== 0) {
            pending('git is not available');
            return;
        }
        dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-index-')));
        runGit(['init', '-q']);
        write('docs/guide.md', 'one');
        write('docs/中文[1].md', 'one');
        write('other/readme.md', 'one');
        commit('Alice');
        write('docs/guide.md', 'two');
        commit('Bob');
    });

    afterEach(() => {
        clearFileInfoIndex();
        if (dir) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('should serve indexed files without spawning git per file', async () => {
        const expectedGuide = fileInfo('docs/guide.md', dir);
        const expectedLiteral = fileInfo('docs/中文[1].md', dir);
        write('docs/untracked.md', 'new');

        await preloadFileInfo(dir, { scopes: ['docs', 'docs/nested'] });
        const spawnSpy = spyOn(shell, 'spawnSync').and.callThrough();

        const guide = fileInfo('docs/guide.md', dir);
        expect(guide).toEqual(expectedGuide);
        expect(fileInfo('docs/中文[1].md', dir)).toEqual(expectedLiteral);
        expect(fileInfo('docs/untracked.md', dir)).toEqual({});
        expect(spawnSpy).not.toHaveBeenCalled();
        expect(
            indexedContributors(dir)
                .map((item) => item.name)
                .sort(),
        ).toEqual(['Alice', 'Bob']);

        guide.contributors[0].login = 'changed';
        expect(fileInfo('docs/guide.md', dir)).toEqual(expectedGuide);

        expect(fileInfo('other/readme.md', dir).contributors[0].name).toBe('Alice');
        expect(spawnSpy).toHaveBeenCalledTimes(1);
    });

    it('should index paths relative to a subdirectory cwd', async () => {
        const cwd = path.join(dir, 'docs');
        const expected = fileInfo('guide.md', cwd);
        await preloadFileInfo(cwd, { scopes: [cwd] });
        const spawnSpy = spyOn(shell, 'spawnSync').and.callThrough();
        expect(fileInfo('guide.md', cwd)).toEqual(expected);
        expect(spawnSpy).not.toHaveBeenCalled();
    });

    it('should reuse the disk cache until HEAD changes', async () => {
        const cacheFile = path.join(dir, '.git', 'docgeni-cache', 'git-history.json');
        await preloadFileInfo(dir, { scopes: ['docs'], cacheFile });
        const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        cache.files['docs/guide.md'] = { lastUpdatedTime: 1 };
        fs.writeFileSync(cacheFile, JSON.stringify(cache));

        await preloadFileInfo(dir, { scopes: ['docs'], cacheFile });
        expect(fileInfo('docs/guide.md', dir)).toEqual({ lastUpdatedTime: 1 });

        write('docs/guide.md', 'three');
        commit('Carol');
        await preloadFileInfo(dir, { scopes: ['docs'], cacheFile });
        expect(fileInfo('docs/guide.md', dir).contributors[0].name).toBe('Carol');
    });

    it('should keep conflict-resolution merge commits in the history index', async () => {
        const repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-merge-')));
        const run = (args: string[], author: string, timestamp: number) => {
            const date = `${timestamp} +0000`;
            const result = shell.spawnSync(
                'git',
                [
                    '-c',
                    `user.name=${author}`,
                    '-c',
                    `user.email=${author.toLowerCase()}@example.com`,
                    '-c',
                    'commit.gpgsign=false',
                    ...args,
                ],
                {
                    cwd: repo,
                    stdio: 'pipe',
                    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
                },
            );
            expect(result.status)
                .withContext(result.stderr ? result.stderr.toString() : args.join(' '))
                .toBe(0);
        };
        try {
            run(['init', '-q'], 'Base', 1700000000);
            fs.writeFileSync(path.join(repo, 'f.md'), 'base\n');
            run(['add', 'f.md'], 'Base', 1700000000);
            run(['commit', '-q', '-m', 'docs: base'], 'Base', 1700000000);
            run(['checkout', '-q', '-b', 'feat'], 'Feat', 1700000100);
            fs.writeFileSync(path.join(repo, 'f.md'), 'feat\n');
            run(['commit', '-q', '-am', 'docs: feat'], 'Feat', 1700000100);
            run(['checkout', '-q', '-'], 'Main', 1700000200);
            fs.writeFileSync(path.join(repo, 'f.md'), 'main\n');
            run(['commit', '-q', '-am', 'docs: main'], 'Main', 1700000200);
            const merge = shell.spawnSync(
                'git',
                ['-c', 'user.name=Merger', '-c', 'user.email=merger@example.com', '-c', 'commit.gpgsign=false', 'merge', 'feat'],
                {
                    cwd: repo,
                    stdio: 'pipe',
                    env: { ...process.env, GIT_AUTHOR_DATE: '1700000300 +0000', GIT_COMMITTER_DATE: '1700000300 +0000' },
                },
            );
            expect(merge.status).not.toBe(0);
            fs.writeFileSync(path.join(repo, 'f.md'), 'resolved\n');
            run(['add', 'f.md'], 'Merger', 1700000300);
            run(['commit', '-q', '-m', 'docs: resolve conflict'], 'Merger', 1700000300);

            const expected = fileInfo('f.md', repo);
            expect(expected.contributors.map((item) => item.name)).toContain('Merger');
            expect(expected.lastUpdatedTime).toBe(1700000300 * 1000);

            await preloadFileInfo(repo, { scopes: ['.'] });
            const spawnSpy = spyOn(shell, 'spawnSync').and.callThrough();
            expect(fileInfo('f.md', repo)).toEqual(expected);
            expect(spawnSpy).not.toHaveBeenCalled();
        } finally {
            clearFileInfoIndex(repo);
            fs.rmSync(repo, { recursive: true, force: true });
        }
    });

    it('should fall back to per-file lookup outside a git repository', async () => {
        const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'docgeni-git-none-'));
        try {
            fs.writeFileSync(path.join(plain, 'doc.md'), 'content');
            await preloadFileInfo(plain, { scopes: [plain] });
            const spawnSpy = spyOn(shell, 'spawnSync').and.callThrough();
            expect(fileInfo('doc.md', plain)).toEqual({});
            expect(spawnSpy).toHaveBeenCalledTimes(1);
        } finally {
            fs.rmSync(plain, { recursive: true, force: true });
        }
    });
});
