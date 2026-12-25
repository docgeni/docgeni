import { getHeadingText } from './toc.service';

describe('getHeadingText', () => {
    it('should remove heading anchor text from toc name', () => {
        const heading = document.createElement('h2');
        heading.innerHTML = '<a class="header-anchor" href="#安装">#</a>安装 <code>npm</code>';

        expect(getHeadingText(heading)).toBe('安装 npm');
    });

    it('should keep heading text without anchor', () => {
        const heading = document.createElement('h2');
        heading.textContent = 'TocLink安装指南';

        expect(getHeadingText(heading)).toBe('安装指南');
    });
});
