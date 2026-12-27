import { Component, HostListener, OnDestroy, input, inject, signal } from '@angular/core';
import { CopierService } from '../copier/copier.service';
import { Icon } from '../icon/icon.component';

@Component({
    selector: 'dg-copy,[dgCopy]',
    templateUrl: './copy.component.html',
    host: {
        class: 'dg-copy',
        '[class.dg-copied]': "icon() === 'check'",
    },
    imports: [Icon],
})
export class Copy implements OnDestroy {
    private copier = inject(CopierService);

    private resetTimer: number | null = null;

    public icon = signal('copy');

    public readonly dgCopy = input<string>('');

    ngOnDestroy(): void {
        this.clearResetTimer();
    }

    @HostListener('click', ['$event'])
    copy($event: Event) {
        $event.preventDefault();
        const text = this.dgCopy();
        if (!text || !this.copier.copyText(text)) {
            return;
        }
        this.icon.set('check');
        this.clearResetTimer();
        this.resetTimer = window.setTimeout(() => {
            this.icon.set('copy');
            this.resetTimer = null;
        }, 2000);
    }

    private clearResetTimer(): void {
        if (this.resetTimer !== null) {
            window.clearTimeout(this.resetTimer);
            this.resetTimer = null;
        }
    }
}
