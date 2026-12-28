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
            stdout: Buffer.from('1700000000\tAlice\n1690000000\tBob\n1680000000\tAlice\n'),
        } as any);

        const result = require('./git').fileInfo(file, dir);
        expect(result).toEqual({
            lastUpdatedTime: 1700000000000,
            contributors: ['Alice', 'Bob'],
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
});
