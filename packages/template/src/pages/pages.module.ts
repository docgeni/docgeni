import { NgModule, ApplicationRef, inject } from '@angular/core';

import { ComponentViewer, ComponentEmpty } from './component-viewer/component-viewer.component';
import { DocViewer, DocViewerHome } from './doc-viewer/doc-viewer.component';
import { DocgeniSharedModule } from '../shared/shared.module';
import { Home } from './home/home.component';
import { ActualRoot, Root, RootComponent } from './root/root.component';
import { ComponentOverview } from './component-viewer/overview/component-overview.component';
import { ComponentApi } from './component-viewer/api/component-api.component';
import { ComponentExamples } from './component-viewer/examples/component-examples.component';
import { ExampleIsolatedViewer } from './example/example.component';

const COMPONENTS = [
    ActualRoot,
    Home,
    DocViewer,
    DocViewerHome,
    ComponentViewer,
    ComponentOverview,
    ComponentApi,
    ComponentExamples,
    ComponentEmpty,
    ExampleIsolatedViewer,
];
@NgModule({
    imports: [DocgeniSharedModule, Root, ...COMPONENTS],
    providers: [],
    exports: [...COMPONENTS, Root],
})
export class DocgeniPagesModule {
    appRef = inject(ApplicationRef);
}

export {
    ActualRoot,
    Root,
    RootComponent,
    Home,
    DocViewer,
    DocViewerHome,
    ComponentViewer,
    ComponentOverview,
    ComponentApi,
    ComponentExamples,
    ComponentEmpty,
};
