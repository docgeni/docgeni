import { NgModule } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptorsFromDi } from '@angular/common/http';
import { loadBuiltInComponents } from './built-in/loader';
import { Root } from './pages/root/root.component';
import { CONFIG_TOKEN, DEFAULT_CONFIG } from './services/global-context';

@NgModule({
    imports: [Root],
    exports: [Root],
    providers: [
        {
            provide: CONFIG_TOKEN,
            useValue: DEFAULT_CONFIG,
        },
        provideHttpClient(withInterceptorsFromDi(), withFetch()),
    ],
})
export class DocgeniTemplateModule {
    constructor() {
        loadBuiltInComponents();
    }
}
