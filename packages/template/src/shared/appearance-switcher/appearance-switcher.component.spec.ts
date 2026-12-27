import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DocgeniSiteConfig } from '../../interfaces/config';
import { CONFIG_TOKEN, GlobalContext, NavigationService } from '../../services/public-api';
import { AppearanceSwitcher } from './appearance-switcher.component';

describe('AppearanceSwitcher', () => {
    function setup(locale: string) {
        TestBed.resetTestingModule();
        window.localStorage.clear();
        const config: Partial<DocgeniSiteConfig> = {
            title: 'Docgeni',
            defaultLocale: locale,
            locales: [
                { key: 'zh-cn', name: '中文' },
                { key: 'en-us', name: 'English' },
            ],
            mode: 'full',
            appearance: true,
        };
        TestBed.configureTestingModule({
            imports: [AppearanceSwitcher],
            providers: [
                GlobalContext,
                NavigationService,
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: CONFIG_TOKEN, useValue: config },
            ],
        });

        TestBed.inject(GlobalContext).setLocale(locale);
        const fixture = TestBed.createComponent(AppearanceSwitcher);
        fixture.detectChanges();
        return fixture;
    }

    it('should render localized Chinese appearance labels for zh-cn', () => {
        const fixture = setup('zh-cn');
        fixture.nativeElement.dispatchEvent(new MouseEvent('mouseenter'));
        fixture.detectChanges();

        const labels = Array.from(fixture.nativeElement.querySelectorAll('.theme')).map((el) => (el as HTMLElement).textContent?.trim());
        expect(labels).toEqual(['浅色', '深色', '跟随系统']);
    });

    it('should render localized English appearance labels for en-us', () => {
        const fixture = setup('en-us');
        fixture.nativeElement.dispatchEvent(new MouseEvent('mouseenter'));
        fixture.detectChanges();

        const labels = Array.from(fixture.nativeElement.querySelectorAll('.theme')).map((el) => (el as HTMLElement).textContent?.trim());
        expect(labels).toEqual(['Light', 'Dark', 'System']);
    });
});
