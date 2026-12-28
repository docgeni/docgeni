import * as shell from './shell';
import { contributors, lastUpdatedTime } from './git';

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
