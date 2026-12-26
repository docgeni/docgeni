import { HttpClient } from '@angular/common/http';
import { Component, OnInit, NgZone, ElementRef, inject, signal } from '@angular/core';
import { ComponentViewer } from '../component-viewer.component';
import { GlobalContext } from '../../../services/public-api';
import { ApiDeclaration } from '../../../interfaces';
import { take } from 'rxjs/operators';
import { TocService } from '../../../services/toc.service';
import { TableOfContents } from '../../../shared/toc/toc.component';
import { PropertyNamePipe } from '../../../shared/pipes/property-name.pipe';

@Component({
    selector: 'dg-component-api',
    templateUrl: './component-api.component.html',
    providers: [TocService],
    host: {
        class: 'dg-component-api',
    },
    imports: [TableOfContents, PropertyNamePipe],
})
export class ComponentApi implements OnInit {
    apiDeclarations = signal<ApiDeclaration[] | undefined>(undefined);
    componentViewer = inject(ComponentViewer);
    private global: GlobalContext = inject(GlobalContext);
    private http: HttpClient = inject(HttpClient);
    private ngZone: NgZone = inject(NgZone);
    private elementRef: ElementRef = inject(ElementRef);
    private tocService: TocService = inject(TocService);

    constructor() {}

    ngOnInit(): void {
        // this.contentUrl = this.global.getAssetsContentPath(
        //     `api-docs/${this.componentViewer.docItem.importSpecifier}/${this.global.locale}.html`
        // );
        const apiUrl = this.global.getAssetsContentPath(
            `api-docs/${this.componentViewer.docItem().importSpecifier}/${this.global.locale}.json`,
        );
        this.http.get<ApiDeclaration[]>(apiUrl).subscribe({
            next: (data) => {
                this.apiDeclarations.set(data);
                if (this.elementRef.nativeElement) {
                    setTimeout(() => {
                        this.tocService.generateToc(this.elementRef.nativeElement);
                    });
                }
            },
        });
    }
}
