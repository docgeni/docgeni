import { Tree, move } from '@angular-devkit/schematics';
import { SchematicTestRunner, UnitTestTree } from '@angular-devkit/schematics/testing';
// import { DEPENDENCIES } from '../dependencies';
import { createTestWorkspaceFactory, getJsonFileContent, TestWorkspaceFactory } from '../testing';
import { addPackageToPackageJson } from '../utils';
import { ANGULAR_VERSION, VERSION } from '../../version';
import { addPackageJsonDependency, NodeDependencyType } from '@schematics/angular/utility/dependencies';
import { toolkit } from '@docgeni/toolkit';
import path from 'node:path';

describe('ng-add Schematic', () => {
    let tree: Tree;

    let schematicRunner: SchematicTestRunner;

    let workspaceTree: UnitTestTree;

    let factory: TestWorkspaceFactory;

    beforeEach(async () => {
        schematicRunner = new SchematicTestRunner('docgeni', require.resolve('../collection.json'));
        factory = createTestWorkspaceFactory(schematicRunner);
        await factory.create();
        await factory.addApplication({ name: 'docgeni-test-simple' });
        tree = factory.getTree();
    });

    it('should update package.json devDependencies', async () => {
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const packageJson = getJsonFileContent(workspaceTree, '/package.json');
        const devDependencies = packageJson[NodeDependencyType.Dev];
        expect(devDependencies['@docgei/angular']).toBeFalsy();
        expect(devDependencies['@docgeni/template']).toEqual(VERSION);
        expect(devDependencies['@docgeni/cli']).toEqual(VERSION);
        expect(schematicRunner.tasks.some((task) => task.name === 'node-package')).toBe(true);
    });

    it('should update package.json devDependencies without @angular/core', async () => {
        let packageJson = JSON.parse(tree.read('/package.json').toString());
        delete packageJson[NodeDependencyType.Default]['@angular/core'];
        tree.overwrite('/package.json', JSON.stringify(packageJson));
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        packageJson = getJsonFileContent(workspaceTree, '/package.json');
        const devDependencies = packageJson[NodeDependencyType.Dev];
        expect(devDependencies['@docgei/angular']).toEqual(ANGULAR_VERSION);
    });

    it('should update package.json command', async () => {
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const packageJson = getJsonFileContent(workspaceTree, '/package.json');
        expect(packageJson.scripts['start:docs']).toEqual('docgeni serve --port 4600');
        expect(packageJson.scripts['build:docs']).toEqual('docgeni build');
    });

    it('should init .docgenirc.js with sidebar layout hiding navbar nav and actions by default', async () => {
        const theme = 'angular';
        const layout = 'sidebar';
        const docsDir = 'test-docs';
        workspaceTree = await schematicRunner.runSchematic('ng-add', { theme, layout, docsDir }, tree);
        const exist = workspaceTree.exists('.docgenirc.js');
        expect(exist).toBeTruthy();
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).toContain(`theme: '${theme}'`);
        expect(config).toContain(`layout: 'sidebar'`);
        expect(config).toContain(`navbar: {`);
        expect(config).toContain(`nav: false`);
        expect(config).toContain(`actions: false`);
        expect(config).not.toContain(`mode:`);
        expect(config).toContain(`docsDir: '${docsDir}'`);
        expect(config).toContain(`@type {import('@docgeni/core').DocgeniConfig}`);
        const packageJson = getJsonFileContent(workspaceTree, '/package.json');
        expect(config).toContain(`title: '${packageJson.name}'`);
    });

    it('should init .docgenirc.js with site layout and navbar nav enabled', async () => {
        const theme = 'react';
        const layout = 'site';
        const docsDir = 'docs';
        workspaceTree = await schematicRunner.runSchematic('ng-add', { theme, layout, docsDir }, tree);
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).toContain(`theme: '${theme}'`);
        expect(config).toContain(`layout: 'site'`);
        expect(config).toContain(`navbar: {`);
        expect(config).toContain(`nav: true`);
        expect(config).not.toContain(`actions: false`);
        expect(config).not.toContain(`mode:`);
    });

    it('should create docsDir', async () => {
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        workspaceTree.getDir('docs');
        expect(workspaceTree.getDir('docs').subfiles.length).toBeTruthy();
        expect(workspaceTree.exists(`docs/getting-started.md`)).toBeTruthy();
    });

    it('should has library', async () => {
        const libraryName = 'lib-test';
        await factory.addLibrary({ name: libraryName });
        tree = factory.getTree();
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).toContain(`rootDir: 'projects/${libraryName}'`);
        expect(config).toContain(`lib: '${libraryName}'`);
        expect(config).toContain(`apiMode: 'automatic'`);
        const expectContent = await toolkit.fs.readFileContent(
            path.resolve(__dirname, '../../../test/fixtures/docgenirc/output/.docgenirc.js'),
        );
        expect(toolkit.strings.compatibleNormalize(config)).toEqual(toolkit.strings.compatibleNormalize(expectContent));
    });

    it('should include src without lib dir', async () => {
        const libraryName = 'lib-test';
        await factory.addLibrary({ name: libraryName });
        tree = factory.getTree();
        deleteDirFilesInTree(tree, `projects/${libraryName}/src/lib`);
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).toContain(`rootDir: 'projects/${libraryName}'`);
        expect(config).toContain(`lib: '${libraryName}'`);
        expect(config).toContain(`apiMode: 'automatic'`);
        const expectContent = await toolkit.fs.readFileContent(
            path.resolve(__dirname, '../../../test/fixtures/docgenirc/output/.docgenirc-without-lib.js'),
        );
        expect(toolkit.strings.compatibleNormalize(config)).toEqual(toolkit.strings.compatibleNormalize(expectContent));
    });

    it('should include src when sourceRoot is equal root', async () => {
        const libraryName = 'lib-test';
        await factory.addLibrary({ name: libraryName });
        tree = factory.getTree();
        const angularJSONText = tree.readText('angular.json');
        tree.overwrite('angular.json', angularJSONText.replace(`projects/lib-test/src`, `projects/lib-test`));
        deleteDirFilesInTree(tree, `projects/${libraryName}/src/lib`);
        deleteDirFilesInTree(tree, `projects/${libraryName}/src`);
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).toContain(`rootDir: 'projects/${libraryName}'`);
        expect(config).toContain(`lib: '${libraryName}'`);
        expect(config).toContain(`apiMode: 'automatic'`);
        const expectContent = await toolkit.fs.readFileContent(
            path.resolve(__dirname, '../../../test/fixtures/docgenirc/output/.docgenirc-root-equal-source-root.js'),
        );
        expect(toolkit.strings.compatibleNormalize(config)).toEqual(toolkit.strings.compatibleNormalize(expectContent));
    });

    it('should generate without angular.json', async () => {
        const libraryName = 'lib-test';
        await factory.addLibrary({ name: libraryName });
        factory.removeFile('angular.json');
        tree = factory.getTree();
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        const config = workspaceTree.read('.docgenirc.js').toString();
        expect(config).not.toContain(`libs: `);
        expect(config).not.toContain(`navs: `);
    });

    it('should create .gitignore if not exist', async () => {
        factory.removeFile('.gitignore');
        tree = factory.getTree();
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        expect(workspaceTree.exists('.gitignore')).toBeTruthy();
        const gitignoreContent = workspaceTree.read('.gitignore').toString();
        expect(gitignoreContent).toContain('.docgeni/site');
    });

    it('should has `.docgeni/site` in .gitignore', async () => {
        tree = factory.getTree();
        workspaceTree = await schematicRunner.runSchematic('ng-add', undefined, tree);
        expect(workspaceTree.exists('.gitignore')).toBeTruthy();
        const gitignoreContent = workspaceTree.read('.gitignore').toString();
        expect(gitignoreContent.split('\n').some((item) => item === '.docgeni/site')).toBeTruthy();
    });
});

function deleteDirFilesInTree(tree: Tree, dir: string) {
    const dirEntry = tree.getDir(dir);
    dirEntry.subfiles.forEach((subFile) => {
        tree.delete(`${dir}/${subFile}`);
    });
}
