import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { DocgeniBuiltInComponent } from '../built-in-component';
import { AppendChildrenDom } from '../tabs/tabs.component';

export interface DocgeniSegmentItem {
    label: string;
    contentElement: Element;
}

@Component({
    selector: 'segments',
    templateUrl: './segments.component.html',
    host: {
        class: 'dg-segments-host dg-segments',
    },
    standalone: true,
    imports: [AppendChildrenDom],
})
export class DocgeniSegments extends DocgeniBuiltInComponent {
    private platformId = inject(PLATFORM_ID);
    private isBrowser = isPlatformBrowser(this.platformId);

    readonly segments = signal<DocgeniSegmentItem[]>([]);
    readonly activeIndex = signal(0);

    private readonly parseSegmentsEffect = afterNextRender(() => {
        this.parseSegmentsFromHost();
    });

    selectSegment(index: number): void {
        this.activeIndex.set(index);
    }

    private parseSegmentsFromHost(): void {
        if (!this.isBrowser) {
            return;
        }

        const segmentElements = Array.from(this.hostElement.querySelectorAll('segment'));
        if (segmentElements.length === 0) {
            return;
        }

        const items: DocgeniSegmentItem[] = segmentElements.map((element, index) => ({
            label: element.getAttribute('label')?.trim() || `Segment ${index + 1}`,
            contentElement: element,
        }));

        this.segments.set(items);
        this.activeIndex.set(0);
    }
}

export default {
    selector: 'segments',
    component: DocgeniSegments,
};
