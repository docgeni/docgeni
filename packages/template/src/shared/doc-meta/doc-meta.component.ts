import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal, input, effect, untracked } from '@angular/core';
import { DocItem } from '../../interfaces';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { filter } from 'rxjs/operators';
import { DOCUMENT, SlicePipe, DatePipe } from '@angular/common';
import { TranslatePipe } from '../pipes/translate.pipe';

interface GitHubCommieInfo {
    author: { avatar_url: string; login: string };
    commit: { author: { date: string } };
}

@Component({
    selector: 'dg-doc-meta',
    templateUrl: './doc-meta.component.html',
    host: {
        class: 'dg-doc-meta',
        '[class.dg-d-none]': 'hideDocMeta()',
    },
    imports: [SlicePipe, DatePipe, TranslatePipe],
})
export class DocMeta {
    protected readonly hideDocMeta = signal(false);
    lastUpdatedTime = signal<Date | undefined>(undefined);
    contributors = signal<string[] | undefined>(undefined);
    private http = inject(HttpClient);
    private globalContext = inject(GlobalContext);
    private navigationService = inject(NavigationService);
    private document = inject(DOCUMENT);

    readonly docItem = input<DocItem | null | undefined>(undefined);

    private readonly resolvedDocItem = computed(() => {
        const explicit = this.docItem();
        return explicit !== undefined ? explicit : this.navigationService.docItem();
    });

    constructor() {
        const isLocal = this.document.location.hostname.includes('localhost');
        effect(() => {
            const docItem = this.resolvedDocItem();
            untracked(() => {
                if (!isLocal && docItem?.originPath && this.globalContext.owner && this.globalContext.repo) {
                    this.http
                        .get<GitHubCommieInfo[]>(
                            `https://api.github.com/repos/${this.globalContext.owner}/${this.globalContext.repo}/commits`,
                            {
                                params: { path: docItem.originPath },
                            },
                        )
                        .pipe(filter((result) => !!result.length))
                        .subscribe({
                            next: (result) => {
                                this.contributors.set(Array.from(new Set(result.map((item) => item.author.login))));
                                this.lastUpdatedTime.set(new Date(result[0].commit.author.date));
                                this.hideDocMeta.set(false);
                            },
                            error: () => {
                                this.contributors.set(undefined);
                                this.lastUpdatedTime.set(undefined);
                                this.hideDocMeta.set(true);
                            },
                        });
                } else {
                    this.contributors.set(undefined);
                    this.lastUpdatedTime.set(undefined);
                    this.hideDocMeta.set(true);
                }
            });
        });
    }
}
