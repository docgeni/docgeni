import { Component, contentChildren, inject } from '@angular/core';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { Router } from '@angular/router';
import { PageTitleService } from '../../services/page-title.service';
import { translateByLocale } from '../../shared/pipes/translate.pipe';
import { NgClass, NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ContentViewer } from '../../shared/content-viewer/content-viewer.component';
import { Footer } from '../../shared/footer/footer.component';
import { AssetsContentPathPipe } from '../../shared/pipes/assets-content-path.pipe';
import { HeroActionClassPipe } from '../../shared/pipes/hero.pipe';
import { THEME_OUTLETS } from '../../theme/theme';
import { ThemeTemplateDef, ThemeTemplateRegistry } from '../../theme/theme-template-def';

@Component({
    selector: 'dg-home',
    templateUrl: './home.component.html',
    host: {
        class: 'dg-home',
    },
    providers: [ThemeTemplateRegistry],
    imports: [NgClass, NgComponentOutlet, NgTemplateOutlet, ContentViewer, AssetsContentPathPipe, HeroActionClassPipe],
})
export class Home {
    public global = inject(GlobalContext);
    router = inject(Router);
    navigationService = inject(NavigationService);
    pageTitle = inject(PageTitleService);
    protected readonly templates = inject(ThemeTemplateRegistry);
    private readonly templateDefs = contentChildren(ThemeTemplateDef);
    private readonly themeOutlets = inject(THEME_OUTLETS, { optional: true });
    protected readonly footerComponent = this.themeOutlets?.footer ?? Footer;
    hasHome = false;

    get bannerImgSrc() {
        const banner = this.global.homeMeta?.hero?.banner;

        if (banner) {
            if (typeof banner === 'string') {
                return banner;
            }

            if (Array.isArray(banner)) {
                if (banner.length === 1) {
                    return banner[0];
                }

                if (banner.length === 2) {
                    if (this.global.isDarkTheme()) {
                        return banner[1];
                    } else {
                        return banner[0];
                    }
                }

                return false;
            }

            return false;
        }

        return false;
    }

    constructor() {
        this.templates.bind(this.templateDefs);
        if (!this.global.homeMeta) {
            if (this.global.channelNav) {
                const channels = this.navigationService.channels();
                const firstChannel = channels.find((channel) => channel.path && !channel.isExternal);
                if (firstChannel) {
                    this.router.navigateByUrl(firstChannel.path!, {
                        replaceUrl: true,
                    });
                }
            } else {
                const docItem = this.navigationService.searchFirstDocItem();
                if (docItem) {
                    this.router.navigateByUrl(docItem.path, {
                        replaceUrl: true,
                    });
                }
            }
            return;
        }
        this.pageTitle.setPage({
            title: translateByLocale('HOME', this.global.locale),
            description: this.global.homeMeta.description,
            path: '',
        });
        this.hasHome = true;
    }
}
