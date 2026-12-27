import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { CONFIG_TOKEN, GlobalContext } from '../../services/global-context';
import { ThemeTemplateDef } from '../../theme/theme-template-def';
import { Footer } from './footer.component';

@Component({
    selector: 'test-footer-slots-host',
    imports: [Footer, ThemeTemplateDef],
    template: `
        <dg-footer>
            <ng-template dgName="footer-before"><div class="slot-footer-before">before footer</div></ng-template>
            <ng-template dgName="footer-after"><div class="slot-footer-after">after footer</div></ng-template>
        </dg-footer>
    `,
})
class TestFooterSlotsHost {}

describe('#footer', () => {
    let spectator: Spectator<Footer>;
    const createComponent = createComponentFactory({
        component: Footer,
        providers: [
            {
                provide: GlobalContext,
                useValue: {
                    footerHtml: 'My Footer Content',
                    config: {
                        footer: 'My Footer Content',
                    },
                },
            },
        ],
    });

    it('should get correct footer', () => {
        spectator = createComponent();
        expect(spectator.element.classList.contains('dg-footer')).toBeTruthy();
        expect(spectator.element.classList.contains('dg-hidden')).toBeFalsy();
        expect(spectator.element.textContent).toContain('My Footer Content');
    });

    it('should hidden footer when footer is empty', () => {
        spectator = createComponent({
            providers: [
                {
                    provide: GlobalContext,
                    useValue: {
                        footerHtml: undefined,
                        config: {
                            footer: undefined,
                        },
                    },
                },
            ],
        });
        expect(spectator.element.classList.contains('dg-footer')).toBeTruthy();
        expect(spectator.element.classList.contains('dg-hidden')).toBeTruthy();
        expect(spectator.element.textContent).toBeFalsy();
    });

    it('should reactively update footer html and visibility when themeConfig.footer changes', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [Footer],
            providers: [
                GlobalContext,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                    },
                },
            ],
        });

        const global = TestBed.inject(GlobalContext);
        const fixture = TestBed.createComponent(Footer);
        fixture.detectChanges();

        const el: HTMLElement = fixture.nativeElement;
        expect(el.classList.contains('dg-hidden')).toBe(true);

        global.setThemeConfig({ footer: '<p>Dynamic Footer</p>' });
        fixture.detectChanges();
        expect(el.classList.contains('dg-hidden')).toBe(false);
        expect(el.querySelector('.dg-footer-content')?.innerHTML).toContain('<p>Dynamic Footer</p>');

        global.setThemeConfig({ footer: undefined });
        fixture.detectChanges();
        expect(el.classList.contains('dg-hidden')).toBe(true);
        expect(el.querySelector('.dg-footer-content')).toBeNull();
    });

    it('should render footer-before and footer-after templates even when footerHtml is empty', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [TestFooterSlotsHost],
            providers: [
                GlobalContext,
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        defaultLocale: 'zh-cn',
                    },
                },
            ],
        });

        const global = TestBed.inject(GlobalContext);
        const fixture = TestBed.createComponent(TestFooterSlotsHost);
        fixture.detectChanges();

        const footerEl = fixture.nativeElement.querySelector('dg-footer') as HTMLElement;
        expect(footerEl.classList.contains('dg-hidden')).toBe(false);
        expect(footerEl.querySelector('.slot-footer-before')?.textContent).toBe('before footer');
        expect(footerEl.querySelector('.slot-footer-after')?.textContent).toBe('after footer');

        global.setThemeConfig({ footer: '<span>Middle</span>' });
        fixture.detectChanges();
        const children = Array.from(footerEl.children);
        expect(children.map((child) => child.className)).toEqual(['slot-footer-before', 'dg-footer-content', 'slot-footer-after']);
    });
});
