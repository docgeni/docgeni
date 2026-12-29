import { HttpClient } from '@angular/common/http';
import { Component, OnInit, ElementRef, computed, inject, signal } from '@angular/core';
import { ComponentPage } from '../component-page.component';
import { GlobalContext, NavigationService } from '../../../services/public-api';
import { ApiDeclaration } from '../../../interfaces';
import { TocService } from '../../../services/toc.service';
import { PropertyNamePipe } from '../../../shared/pipes/property-name.pipe';
import { TocOutlet } from '../../../shared/toc/toc-outlet.component';

@Component({
    selector: 'dg-component-api',
    templateUrl: './component-api.component.html',
    providers: [TocService],
    host: {
        class: 'dg-component-api',
    },
    imports: [TocOutlet, PropertyNamePipe],
})
export class ComponentApi implements OnInit {
    apiDeclarations = signal<ApiDeclaration[] | undefined>(undefined);
    componentPage = inject(ComponentPage, { optional: true });
    private navigationService = inject(NavigationService);
    private global: GlobalContext = inject(GlobalContext);
    private http: HttpClient = inject(HttpClient);
    private elementRef: ElementRef = inject(ElementRef);
    private tocService: TocService = inject(TocService);

    readonly docItem = computed(() => this.componentPage?.resolvedDocItem() ?? this.navigationService.componentDocItem());

    constructor() {}

    ngOnInit(): void {
        const importSpecifier = this.docItem()?.importSpecifier;
        if (!importSpecifier) {
            return;
        }
        const apiUrl = this.global.getAssetsContentPath(`api-docs/${importSpecifier}/${this.global.locale}.json`);
        this.http.get<ApiDeclaration[]>(apiUrl).subscribe({
            next: (data) => {
                this.apiDeclarations.set(data);
                if (this.elementRef.nativeElement) {
                    setTimeout(() => {
                        this.tocService.generateToc(this.elementRef.nativeElement, undefined, this.docItem()?.tocLevels);
                    });
                }
            },
        });
    }
}
