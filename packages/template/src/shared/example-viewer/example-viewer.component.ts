import { ChangeDetectorRef, Component, OnInit, Type, input, inject, signal } from '@angular/core';
import { LiveExample } from '../../interfaces/public-api';
import { ExampleLoader } from '../../services/example-loader';
import { GlobalContext } from '../../services/public-api';
import { HttpClient } from '@angular/common/http';
import { StackblitzExampleService } from '../../services/stackblitz-example.service';
import { forkJoin } from 'rxjs';
import { coerceBooleanProperty } from '../../utils';
import { ExampleRenderer } from '../example-renderer/example-renderer.component';
import { Copy } from '../copy/copy.component';
import { Icon } from '../icon/icon.component';
import { NgClass } from '@angular/common';
import { SourceCode } from '../source-code/source-code.component';

const EXAMPLES_HIGHLIGHTED_PATH = `examples-highlighted`;

interface ExampleTab {
    name: string;
    path: string;
}

const nameOrdersMap: Record<string, number> = {
    HTML: 1,
    TS: 2,
    SCSS: 3,
    CSS: 4,
};

@Component({
    selector: 'dg-example-viewer',
    templateUrl: './example-viewer.component.html',
    host: {
        '[attr.id]': 'example()?.key',
        class: 'dg-example-viewer',
        '[class.dg-example-viewer-inline]': 'inline()',
    },
    imports: [ExampleRenderer, Copy, Icon, NgClass, SourceCode],
})
export class ExampleViewer implements OnInit {
    private exampleLoader = inject(ExampleLoader);
    private globalContext = inject(GlobalContext);
    private http = inject(HttpClient);
    private stackblitzExampleService = inject(StackblitzExampleService);
    private cdr = inject(ChangeDetectorRef);

    readonly name = input.required<string>();

    readonly inline = input(false, {
        transform: coerceBooleanProperty,
    });

    /** Component type for the current example. */
    exampleComponentType!: Type<any>;

    exampleModuleType!: Type<any>;

    example = signal<LiveExample | undefined>(undefined);

    showSource = false;

    exampleTabs: ExampleTab[] = [];

    selectedTab!: ExampleTab;

    get enableIvy() {
        return this.exampleLoader.enableIvy;
    }

    constructor() {}

    // Use short name such as TS, HTML, CSS replace exampleName.component.*, we need to transform
    // the file name to match the exampleName.component.* that displays main source files.
    private transformFileName(fileName: string, exampleName: string) {
        return fileName.startsWith(`${exampleName}.component.`)
            ? fileName.replace(`${exampleName}.component.`, '').toUpperCase()
            : fileName;
    }

    ngOnInit(): void {
        const example = this.exampleLoader.getExample?.(this.name());
        if (example) {
            this.applyExample(example);
        }
        this.exampleLoader.load(this.name()).then((result) => {
            this.exampleModuleType = result.moduleType;
            this.exampleComponentType = result.componentType;
            this.applyExample(result.example);
            this.cdr.markForCheck();
        });
    }

    private applyExample(example: LiveExample) {
        this.example.set(example);
        if (this.exampleTabs.length > 0) {
            return;
        }
        const rootDir = this.globalContext.getAssetsContentPath(
            `${EXAMPLES_HIGHLIGHTED_PATH}/${example.module.importSpecifier}/${example.name}`,
        );

        this.exampleTabs = example.sourceFiles
            .map((file) => {
                return {
                    name: this.transformFileName(file.name, example.name),
                    path: `${rootDir}/${file.highlightedPath}`,
                };
            })
            // The order we expect is TS > HTML > SCSS | CSS
            .sort((a, b) => {
                const aOrder = nameOrdersMap[a.name] || Number.MAX_SAFE_INTEGER;
                const bOrder = nameOrdersMap[b.name] || Number.MAX_SAFE_INTEGER;
                return aOrder > bOrder ? 1 : aOrder === bOrder ? 0 : -1;
            });
        this.selectedTab = this.exampleTabs[0];
    }

    selectExampleTab(tab: ExampleTab) {
        this.selectedTab = tab;
    }

    toggleSource() {
        this.showSource = !this.showSource;
    }

    openStackBlitz() {
        forkJoin({
            examplesSources: this.http.get<{ path: string; content: string }[]>(
                `assets/content/examples-source-bundle/${this.example()!.module.importSpecifier}/bundle.json`,
            ),
            sharedFiles: this.http.get<{ path: string; content: string }[]>(`assets/stack-blitz/bundle.json`),
        }).subscribe(
            (result: { examplesSources: { path: string; content: string }[]; sharedFiles: { path: string; content: string }[] }) => {
                const { examplesSources, sharedFiles } = result;
                this.stackblitzExampleService.open(
                    [
                        ...examplesSources.map((item) => {
                            return {
                                ...item,
                                path: `src/${item.path}`,
                            };
                        }),
                        ...sharedFiles,
                    ],
                    this.example()!.module,
                    {
                        name: this.example()!.componentName,
                        selector: this.example()!.key,
                    },
                );
            },
        );
    }
}
