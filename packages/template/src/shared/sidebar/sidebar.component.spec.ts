import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { DocgeniSiteConfig, DocgeniSocialLink } from '../../interfaces';
import { CONFIG_TOKEN, GlobalContext } from '../../services/global-context';
import { Sidebar } from './sidebar.component';

describe('Sidebar social links', () => {
    function setup(options: { repoUrl?: string; socialLinks?: DocgeniSocialLink[] }) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [Sidebar],
            providers: [
                {
                    provide: CONFIG_TOKEN,
                    useValue: {
                        title: 'Docgeni',
                        mode: 'lite',
                        defaultLocale: 'zh-cn',
                        repoUrl: options.repoUrl,
                        themeConfig: {
                            layout: 'sidebar',
                            navbar: { nav: false, actions: false },
                            toc: 'content',
                            search: { disable: true, provider: 'local' },
                            socialLinks: options.socialLinks,
                        },
                    } as Partial<DocgeniSiteConfig>,
                },
                provideHttpClient(withXhr(), withInterceptorsFromDi()),
                provideHttpClientTesting(),
                provideRouter([]),
            ],
        });
        const global = TestBed.inject(GlobalContext);
        global.navs = [{ id: 'guides', path: 'guides', title: 'Guides' }];
        const fixture = TestBed.createComponent(Sidebar);
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    function getRepoLinks(root: HTMLElement): HTMLAnchorElement[] {
        return Array.from(root.querySelectorAll('.action-items a:not(.social-link-item)')) as HTMLAnchorElement[];
    }

    function getSocialLinks(root: HTMLElement): HTMLAnchorElement[] {
        return Array.from(root.querySelectorAll('.action-items a.social-link-item')) as HTMLAnchorElement[];
    }

    it('should render one GitHub icon when repoUrl and socialLinks github URLs match after normalization', () => {
        const root = setup({
            repoUrl: 'https://github.com/docgeni/docgeni',
            socialLinks: [
                { icon: 'github', link: ' https://github.com/docgeni/docgeni/ ' },
                { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
                { icon: 'discord', link: 'https://discord.gg/docgeni' },
            ],
        });
        expect(getRepoLinks(root).length).toBe(1);
        expect(getRepoLinks(root)[0].getAttribute('href')).toBe('https://github.com/docgeni/docgeni');
        expect(getSocialLinks(root).map((link) => link.getAttribute('aria-label'))).toEqual(['Docgeni on X', 'discord']);
    });

    it('should keep both GitHub icons when repoUrl and socialLinks github URLs differ', () => {
        const root = setup({
            repoUrl: 'https://github.com/docgeni/docgeni',
            socialLinks: [
                { icon: 'github', link: 'https://github.com/docgeni/docgeni-site' },
                { icon: 'x', link: 'https://x.com/docgeni', ariaLabel: 'Docgeni on X' },
            ],
        });
        expect(getRepoLinks(root).length).toBe(1);
        const socialGithub = root.querySelector('.social-link-item[aria-label="github"]') as HTMLAnchorElement;
        expect(socialGithub).toBeTruthy();
        expect(socialGithub.getAttribute('href')).toBe('https://github.com/docgeni/docgeni-site');
        expect(getSocialLinks(root).length).toBe(2);
    });

    it('should preserve repoUrl-only and socialLinks-only behavior', () => {
        let root = setup({ repoUrl: 'https://github.com/docgeni/docgeni' });
        expect(getRepoLinks(root).length).toBe(1);
        expect(getSocialLinks(root).length).toBe(0);

        root = setup({ socialLinks: [{ icon: 'github', link: 'https://github.com/docgeni/docgeni' }] });
        expect(getRepoLinks(root).length).toBe(0);
        const socialGithub = root.querySelector('.social-link-item[aria-label="github"]') as HTMLAnchorElement;
        expect(socialGithub).toBeTruthy();
        expect(socialGithub.getAttribute('href')).toBe('https://github.com/docgeni/docgeni');
    });
});
