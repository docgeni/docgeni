import { ApiDeclaration, ComponentDocItem, LiveExample } from '../interfaces';
import type { DocSourceFile } from '../builders/doc-file';
import { EmitFiles } from './file';
import { Library } from './library-builder';

export interface LibraryComponent {
    readonly absPath: string;
    readonly absDocPath: string;
    readonly absApiPath: string;
    readonly absExamplesPath: string;
    readonly name: string;
    readonly examples: LiveExample[];
    readonly lib: Library;
    build(): Promise<void>;
    emit(): Promise<EmitFiles>;
    getDocItem(locale: string): ComponentDocItem;
    getApiDocs(locale: string): ApiDeclaration[];
    getOverviewContent(locale: string): string;
    getOverviewSourceFiles?(): DocSourceFile[];
    refreshContributors?(): void;
    getModuleKey(): string;
}
