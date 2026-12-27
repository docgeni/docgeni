import { ChangeDetectorRef, Component, DestroyRef, HostBinding, OnInit, computed, effect, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs/operators';
import { CategoryItem, NavigationItem } from '../../interfaces/public-api';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { Logo } from '../logo/logo.component';
import { NgTemplateOutlet } from '@angular/common';
import { Icon } from '../icon/icon.component';
import { Label } from '../label/label.component';
import { TableOfContents } from '../toc/toc.component';
import { Search } from '../search/search.component';
import { LocalesSelector } from '../locales-selector/locales-selector.component';
import { AppearanceSwitcher } from '../appearance-switcher/appearance-switcher.component';

@Component({
    selector: 'dg-sidebar',
    templateUrl: './sidebar.component.html',
    imports: [
        Logo,
        RouterLink,
        NgTemplateOutlet,
        Icon,
        RouterLinkActive,
        Label,
        TableOfContents,
        Search,
        LocalesSelector,
        AppearanceSwitcher,
    ],
})
export class Sidebar implements OnInit {
    global = inject(GlobalContext);
    private navigationService = inject(NavigationService);
    private router = inject(Router);
    private activatedRoute = inject(ActivatedRoute);
    private cdr = inject(ChangeDetectorRef);
    private destroyRef = inject(DestroyRef);

    @HostBinding(`class.dg-sidebar`) isSidebar = true;

    readonly menus = input<NavigationItem[] | undefined>(undefined);

    readonly resolvedMenus = computed(() => this.menus() ?? this.navigationService.sidebarMenus());

    menuDisplayMap = new Map<CategoryItem, boolean>();

    readonly initDisplay = true;

    constructor() {
        effect(() => {
            const menus = this.resolvedMenus();
            if (this.initDisplay) {
                this.setMenuDisplay(menus);
            }
            this.updateGroupsCollapseStates();
        });
    }

    ngOnInit(): void {
        this.router.events
            .pipe(
                filter((item) => item instanceof NavigationEnd),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe(() => {
                this.updateGroupsCollapseStates();
                this.cdr.markForCheck();
            });
    }

    toggle(menu: CategoryItem) {
        if (!menu.items || !menu.items.length) {
            return;
        }
        const status = this.menuDisplayMap.get(menu);
        this.setMenuOpen(menu, !status);
    }

    private setMenuOpen(menu: CategoryItem, open: boolean) {
        this.menuDisplayMap.set(menu, open);
    }

    private updateGroupsCollapseStates() {
        let ancestors: CategoryItem[] = [];
        for (const menu of this.global.docItems ?? []) {
            const urlTree = this.router.createUrlTree(['./' + menu.path], { relativeTo: this.activatedRoute });
            const result = this.router.isActive(urlTree, !menu.examples);
            if (result) {
                ancestors = menu.ancestors || [];
                break;
            }
        }
        ancestors.forEach((menu) => {
            this.setMenuOpen(menu, true);
        });
    }

    private setMenuDisplay(menus: CategoryItem[]) {
        for (const menu of menus) {
            this.menuDisplayMap.set(menu, true);
            if (menu.items && menu.items.length) {
                this.setMenuDisplay(menu.items);
            }
        }
    }
}
