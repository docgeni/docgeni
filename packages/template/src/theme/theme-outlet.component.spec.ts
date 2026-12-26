import { Component, ChangeDetectionStrategy } from '@angular/core';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { ThemeOutletComponent } from './theme-outlet.component';
import { DEFAULT_THEME_OUTLETS, THEME_OUTLETS, ThemeOutletRegistry } from './theme-outlets';
import { TestBed } from '@angular/core/testing';

@Component({
    selector: 'stub-navbar',
    template: 'stub-navbar',
    changeDetection: ChangeDetectionStrategy.Eager,
})
class StubNavbarComponent {}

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
