import { Component, ChangeDetectionStrategy, InjectionToken } from '@angular/core';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { ThemeOutletComponent } from './theme-outlet.component';
import { DEFAULT_THEME_OUTLETS, THEME_OUTLETS, ThemeOutletRegistry } from './theme-outlets';
import { BUILTIN_THEMES, defineTheme, DOCGENI_THEME, provideDocgeniTheme, THEME_LAYOUT } from './theme';
import { TestBed } from '@angular/core/testing';

@Component({
    selector: 'stub-navbar',
    template: 'stub-navbar',
    changeDetection: ChangeDetectionStrategy.Eager,
})
class StubNavbarComponent {}

@Component({
    selector: 'stub-layout',
    template: 'stub-layout',
    changeDetection: ChangeDetectionStrategy.Eager,
})
class StubLayoutComponent {}

const EXTRA_TOKEN = new InjectionToken<string>('EXTRA_TOKEN');

describe('ThemeOutletRegistry', () => {
    it('should fall back to the built-in outlet components', () => {
        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(registry.resolve('navbar')).toBe(DEFAULT_THEME_OUTLETS.navbar);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
        expect(registry.resolve('home')).toBe(DEFAULT_THEME_OUTLETS.home);
        expect(registry.resolve('docPage')).toBe(DEFAULT_THEME_OUTLETS.docPage);
        expect(registry.resolve('componentPage')).toBe(DEFAULT_THEME_OUTLETS.componentPage);
    });

    it('should use a provided outlet override', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [
                ThemeOutletRegistry,
                {
                    provide: THEME_OUTLETS,
                    useValue: {
                        navbar: StubNavbarComponent,
                    },
                },
            ],
        });

        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(registry.resolve('navbar')).toBe(StubNavbarComponent);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
    });
});

describe('ThemeOutletComponent', () => {
    let spectator: Spectator<ThemeOutletComponent>;

    const createComponent = createComponentFactory({
        component: ThemeOutletComponent,
        providers: [
            {
                provide: THEME_OUTLETS,
                useValue: {
                    navbar: StubNavbarComponent,
                },
            },
        ],
    });

    it('should render the provided navbar outlet', () => {
        spectator = createComponent({
            props: {
                name: 'navbar',
            },
        });

        expect(spectator.element.classList.contains('dg-theme-outlet')).toBe(true);
        expect(spectator.element.textContent).toContain('stub-navbar');
    });
});

describe('provideDocgeniTheme', () => {
    it('should merge theme layers and provide outlets, layout, and custom providers', () => {
        const customTheme = defineTheme({
            name: 'custom',
            extends: 'vue',
            layout: StubLayoutComponent,
            outlets: {
                navbar: StubNavbarComponent,
            },
            providers: [{ provide: EXTRA_TOKEN, useValue: 'hello' }],
        });

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [...provideDocgeniTheme(BUILTIN_THEMES.default, BUILTIN_THEMES.vue, customTheme)],
        });

        const resolvedTheme = TestBed.inject(DOCGENI_THEME);
        const registry = TestBed.inject(ThemeOutletRegistry);
        expect(resolvedTheme.name).toBe('custom');
        expect(registry.resolve('navbar')).toBe(StubNavbarComponent);
        expect(registry.resolve('sidebar')).toBe(DEFAULT_THEME_OUTLETS.sidebar);
        expect(TestBed.inject(THEME_LAYOUT)).toBe(StubLayoutComponent);
        expect(TestBed.inject(EXTRA_TOKEN)).toBe('hello');
    });
});
