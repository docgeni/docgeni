import { Component, ElementRef, OnDestroy, effect, signal, viewChild } from '@angular/core';
import { ContentRenderer } from '../content-renderer';
import { Copy } from '../copy/copy.component';

@Component({
    selector: 'dg-source-code, [dgSourceCode]',
    templateUrl: './source-code.component.html',
    host: {
        class: 'dg-source-code',
    },
    imports: [Copy],
})
export class SourceCode extends ContentRenderer implements OnDestroy {
    codeContent = viewChild<ElementRef<HTMLElement>>('codeContent');

    private readonly _textContent = signal('');

    readonly textContent = this._textContent.asReadonly();

    private pendingContent?: string;

    constructor() {
        super();
        effect(() => {
            const element = this.codeContent()?.nativeElement;
            if (element && this.pendingContent !== undefined) {
                const content = this.pendingContent;
                this.pendingContent = undefined;
                this.applyContent(element, content);
            }
        });
    }

    ngOnDestroy(): void {
        this.destroy();
    }

    updateDocument(content: string): void {
        const element = this.codeContent()?.nativeElement;
        if (element) {
            this.pendingContent = undefined;
            this.applyContent(element, content);
        } else {
            this.pendingContent = content;
        }
    }

    showError(url: string, error: any): void {
        console.log(error);
        this.pendingContent = undefined;
        this._textContent.set('');
        const element = this.codeContent()?.nativeElement;
        if (element) {
            element.textContent = `Failed to load document: ${url}. Error: ${error.statusText}`;
        }
    }

    private applyContent(element: HTMLElement, content: string): void {
        element.innerHTML = content;
        this._textContent.set(element.textContent ?? '');
    }
}
