import { Directive, Injectable, Signal, TemplateRef, computed, inject, input, signal } from '@angular/core';

export type DocgeniThemeTemplateName =
    // Layout
    | 'layout-top'
    | 'layout-bottom'
    // Navbar
    | 'navbar-brand-before'
    | 'navbar-brand-after'
    | 'navbar-nav-before'
    | 'navbar-nav-after'
    | 'navbar-actions-before'
    | 'navbar-actions-after'
    // Sidebar
    | 'sidebar-header-before'
    | 'sidebar-header-after'
    | 'sidebar-menu-before'
    | 'sidebar-menu-after'
    // Footer
    | 'footer-before'
    | 'footer-after'
    // Home
    | 'home-hero-before'
    | 'home-hero-after'
    | 'home-hero-actions-after'
    | 'home-features-before'
    | 'home-features-after'
    // DocPage
    | 'doc-top'
    | 'doc-before'
    | 'doc-after'
    | 'doc-bottom'
    // TableOfContents
    | 'toc-before'
    | 'toc-after'
    // ComponentViewer
    | 'component-header-before'
    | 'component-header-after'
    | 'component-bottom';

@Directive({
    selector: 'ng-template[dgName]',
    standalone: true,
})
export class ThemeTemplateDef {
    readonly dgName = input.required<DocgeniThemeTemplateName>();
    readonly templateRef = inject<TemplateRef<unknown>>(TemplateRef);
}

@Injectable()
export class ThemeTemplateRegistry {
    private readonly parent = inject(ThemeTemplateRegistry, { optional: true, skipSelf: true });
    private readonly source = signal<Signal<readonly ThemeTemplateDef[]> | null>(null);
    private readonly map = computed<ReadonlyMap<DocgeniThemeTemplateName, TemplateRef<unknown>>>(() => {
        const result = new Map<DocgeniThemeTemplateName, TemplateRef<unknown>>();
        const defs = this.source()?.() ?? [];
        for (const def of defs) {
            result.set(def.dgName(), def.templateRef);
        }
        return result;
    });

    bind(defs: Signal<readonly ThemeTemplateDef[]>): void {
        this.source.set(defs);
    }

    resolve(name: DocgeniThemeTemplateName): TemplateRef<unknown> | null {
        return this.map().get(name) ?? this.parent?.resolve(name) ?? null;
    }
}
