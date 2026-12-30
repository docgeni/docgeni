import { filterExamplesModuleSource, rewriteRelativeImportSpecifiers, toRelativeModuleSpecifier } from './example-imports';

describe('#example-imports', () => {
    it('should build a relative module specifier without .ts extension', () => {
        expect(
            toRelativeModuleSpecifier(
                '/D/test/.docgeni/site/src/app/content/components/alib/button/index.ts',
                '/D/test/alib/button/examples/basic/basic.component.ts',
            ),
        ).toEqual('../../../../../../../../alib/button/examples/basic/basic.component');
    });

    it('should rewrite relative imports, exports and dynamic imports', () => {
        const source = `
import { A } from './basic/a.component';
export * from './basic/b.exports';
const load = () => import('./basic/b.component');
const other = require('./basic/c.module');
import { NgModule } from '@angular/core';
`;
        const result = rewriteRelativeImportSpecifiers(
            source,
            '/D/test/alib/button/examples/module.ts',
            '/D/test/.docgeni/site/src/app/content/components/alib/button/module.ts',
        );
        expect(result).toContain(`from '../../../../../../../../alib/button/examples/basic/a.component'`);
        expect(result).toContain(`from '../../../../../../../../alib/button/examples/basic/b.exports'`);
        expect(result).toContain(`import('../../../../../../../../alib/button/examples/basic/b.component')`);
        expect(result).toContain(`require('../../../../../../../../alib/button/examples/basic/c.module')`);
        expect(result).toContain(`from '@angular/core'`);
    });

    it('should remove imports and metadata entries for excluded examples', () => {
        const source = `
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BasicComponent } from './basic/basic.component';
import { AdvanceComponent } from './advance/advance.component';

@NgModule({
    imports: [CommonModule, BasicComponent],
    declarations: [BasicComponent, AdvanceComponent],
    exports: [BasicComponent, AdvanceComponent]
})
export class DemoExamplesModule {}
`;
        const result = filterExamplesModuleSource(
            source,
            '/D/test/alib/button/examples/module.ts',
            '/D/test/.docgeni/site/src/app/content/components/alib/button/module.ts',
            '/D/test/alib/button/examples',
            ['advance'],
        );
        expect(result).toContain('BasicComponent');
        expect(result).not.toContain('AdvanceComponent');
        expect(result).toContain('CommonModule');
        expect(result).toContain('../../../../../../../../alib/button/examples/basic/basic.component');
    });
});
