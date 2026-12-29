import {
    ChangeDetectorRef,
    Component,
    DestroyRef,
    HostBinding,
    OnInit,
    computed,
    contentChildren,
    effect,
    inject,
    input,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs/operators';
import { CategoryItem, NavigationItem } from '../../interfaces/public-api';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';
import { Logo } from '../logo/logo.component';
import { NgTemplateOutlet } from '@angular/common';
import { Icon } from '../icon/icon.component';
import { Label } from '../label/label.component';
import { Search } from '../search/search.component';
import { LocalesSelector } from '../locales-selector/locales-selector.component';
import { AppearanceSwitcher } from '../appearance-switcher/appearance-switcher.component';
import { TocOutlet } from '../toc/toc-outlet.component';
import { isExternalUrl } from '../../utils/is-external-url';
import { NavbarService } from '../navbar/navbar.service';

@Component({
    selector: 'dg-sidebar',
    templateUrl: './sidebar.component.html',
    providers: [ThemeTemplateRegistry],
    imports: [Logo, RouterLink, NgTemplateOutlet, Icon, RouterLinkActive, Label, Search, LocalesSelector, AppearanceSwitcher, TocOutlet],
})
export class Sidebar implements OnInit {
    global = inject(GlobalContext);
    navbar = inject(NavbarService);
    private navigationService = inject(NavigationService);
    private router = inject(Router);
    private activatedRoute = inject(ActivatedRoute);
    private cdr = inject(ChangeDetectorRef);
    private destroyRef = inject(DestroyRef);
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);

    @HostBinding(`class.dg-sidebar`) isSidebar = true;

    readonly menus = input<NavigationItem[] | undefined>(undefined);

    readonly resolvedMenus = computed(() => {
        const explicitMenus = this.menus();
        if (explicitMenus !== undefined) {
            return explicitMenus;
        }
        const menus = this.navigationService.sidebarMenus();
        if (menus.length > 0 || !this.global.isSidebarLayout || this.navigationService.channel()) {
            return menus;
        }
        return this.navigationService.navs();
    });

    menuDisplayMap = new Map<CategoryItem, boolean>();

    readonly initDisplay = true;

    constructor() {
        this.templates.bind(this.templateDefs);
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

    isExternalNav(item: CategoryItem): boolean {
        const nav = item as CategoryItem & { isExternal?: boolean; path?: string };
        return !!nav.isExternal || isExternalUrl(nav.path);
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
