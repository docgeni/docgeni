import { Component, inject } from '@angular/core';
import { GlobalContext } from '../../services/global-context';
import { NavigationService } from '../../services/navigation.service';
import { Router } from '@angular/router';
import { PageTitleService } from '../../services/page-title.service';
import { translateByLocale } from '../../shared/pipes/translate.pipe';
import { NgClass } from '@angular/common';
import { ContentViewer } from '../../shared/content-viewer/content-viewer.component';
import { Footer } from '../../shared/footer/footer.component';
import { AssetsContentPathPipe } from '../../shared/pipes/assets-content-path.pipe';
import { HeroActionClassPipe } from '../../shared/pipes/hero.pipe';

@Component({
    selector: 'dg-home',
    templateUrl: './home.component.html',
    host: {
        class: 'dg-home',
    },
    imports: [NgClass, ContentViewer, Footer, AssetsContentPathPipe, HeroActionClassPipe],
})
export class Home {
    public global = inject(GlobalContext);
    router = inject(Router);
    navigationService = inject(NavigationService);
    pageTitle = inject(PageTitleService);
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
        this.pageTitle.title = translateByLocale('HOME', this.global.locale);
        this.hasHome = true;
    }
}
