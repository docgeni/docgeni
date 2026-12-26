import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DocgeniLabel } from './label/label.component';
import { DocgeniAlert } from './alert/alert.component';
import { DocgeniTabs } from './tabs/tabs.component';
import { DocgeniSegments } from './segments/segments.component';
import { DocgeniCodeCopy } from './code-copy/code-copy.component';
import { loadBuiltInComponents } from './loader';

@NgModule({
    declarations: [],
    imports: [CommonModule, DocgeniTabs, DocgeniSegments, DocgeniLabel, DocgeniAlert, DocgeniCodeCopy],
    exports: [],
    providers: [],
})
export class DocgeniBuiltInModule {
    constructor() {
        loadBuiltInComponents();
    }
}
