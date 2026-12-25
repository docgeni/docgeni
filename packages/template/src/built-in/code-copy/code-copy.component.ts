import { effect, ChangeDetectionStrategy, Component, HostBinding, HostListener, OnDestroy, signal, inject } from '@angular/core';
import { BUILTIN_SVGS } from '../../shared/icon/svgs';
import { CopierService } from '../../shared/copier/copier.service';
import { DocgeniBuiltInComponent } from '../built-in-component';

const COPIED_RESET_MS = 2000;

@Component({
    selector: 'code-copy',
    template: '',
    host: {
        class: 'dg-code-copy dg-icon',
        role: 'button',
        tabindex: '0',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: true,
})
export class DocgeniCodeCopyComponent extends DocgeniBuiltInComponent implements OnDestroy {
    private copier = inject(CopierService);

    readonly copied = signal(false);

    private resetTimer: number | null = null;

    private iconsReady = false;

    @HostBinding('attr.title')
    title = 'Copy';

    @HostBinding('attr.aria-label')
    ariaLabel = 'Copy';

    private readonly copiedEffect = effect(() => {
        const copied = this.copied();
        const label = copied ? 'Copied!' : 'Copy';
        this.title = label;
        this.ariaLabel = label;
        this.renderCopiedState(copied);
        this.hostElement.setAttribute('title', label);
        this.hostElement.setAttribute('aria-label', label);
    });

    ngOnDestroy(): void {
        this.clearResetTimer();
    }

    private renderCopiedState(copied: boolean): void {
        if (!this.iconsReady) {
            this.hostElement.innerHTML = [
                `<span class="dg-code-copy-icon dg-code-copy-icon-copy" aria-hidden="true">${BUILTIN_SVGS['copy'] ?? ''}</span>`,
                `<span class="dg-code-copy-icon dg-code-copy-icon-check" aria-hidden="true">${BUILTIN_SVGS['check'] ?? ''}</span>`,
            ].join('');
            this.iconsReady = true;
        }
        this.hostElement.classList.toggle('dg-copied', copied);
    }

    private clearResetTimer(): void {
        if (this.resetTimer !== null) {
            window.clearTimeout(this.resetTimer);
            this.resetTimer = null;
        }
    }

    private setCopied(copied: boolean): void {
        this.copied.set(copied);
    }

    @HostListener('click', ['$event'])
    onCopy(event: Event) {
        event.preventDefault();
        event.stopPropagation();

        const pre = this.hostElement.closest('pre');
        const code = pre?.querySelector('code') ?? this.hostElement.closest('.dg-openapi-code')?.querySelector('pre code');
        const text = code?.textContent ?? '';
        if (!text || !this.copier.copyText(text)) {
            return;
        }

        this.setCopied(true);
        this.clearResetTimer();
        this.resetTimer = window.setTimeout(() => {
            this.setCopied(false);
            this.resetTimer = null;
        }, COPIED_RESET_MS);
    }
}

export default {
    selector: 'code-copy',
    component: DocgeniCodeCopyComponent,
};
