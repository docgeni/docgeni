import { createComponentFactory } from '@ngneat/spectator';
import { DocgeniCodeCopy } from './code-copy.component';
import { CopierService } from '../../shared/copier/copier.service';

describe('#built-in-code-copy', () => {
    const createComponent = createComponentFactory({
        component: DocgeniCodeCopy,
        imports: [DocgeniCodeCopy],
    });

    it('should copy code from the parent pre element', () => {
        const spectator = createComponent();
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = 'curl -X GET https://example.com';
        pre.appendChild(code);
        pre.appendChild(spectator.element);

        spectator.click(spectator.element);
        expect(copyText).toHaveBeenCalledWith('curl -X GET https://example.com');
    });

    it('should copy marked and numbered code lines without line numbers', () => {
        const spectator = createComponent();
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        const pre = document.createElement('pre');
        pre.className = 'language-ts dg-code-has-line-marks dg-code-focus dg-code-line-numbers';
        pre.innerHTML =
            '<span class="code-block-actions"><span class="lang">ts</span></span>' +
            '<code class="language-ts"><div class="dg-code-focus" style="--dg-code-line-digits: 2">' +
            '<span class="dg-code-line dg-code-line-focus dg-code-line-add" data-dg-line="10"><span class="token keyword">const</span> a = 1;</span>\n' +
            '<span class="dg-code-line" data-dg-line="11"></span>\n' +
            '<span class="dg-code-line dg-code-line-error" data-dg-line="12">    run();</span>' +
            '</div></code>';
        pre.querySelector('.code-block-actions')!.appendChild(spectator.element);

        spectator.click(spectator.element);
        expect(copyText).toHaveBeenCalledWith('const a = 1;\n\n    run();');
    });

    it('should fall back to the openapi code container when code-copy is outside pre', () => {
        const spectator = createComponent();
        const copyText = vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        const container = document.createElement('div');
        container.className = 'dg-openapi-code';
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = 'console.log(1)';
        pre.appendChild(code);
        container.appendChild(pre);
        container.appendChild(spectator.element);

        spectator.click(spectator.element);
        expect(copyText).toHaveBeenCalledWith('console.log(1)');
    });

    it('should animate to the check icon after a successful copy and restore the copy icon', () => {
        vi.useFakeTimers();
        const spectator = createComponent();
        vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = 'const copied = true;';
        pre.appendChild(code);
        pre.appendChild(spectator.element);
        spectator.detectChanges();

        expect(spectator.element.querySelectorAll('svg')).toHaveLength(2);
        expect(spectator.element.classList.contains('dg-copied')).toBe(false);

        spectator.click(spectator.element);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(true);
        expect(spectator.element.getAttribute('title')).toBe('Copied!');
        expect(spectator.element.getAttribute('aria-label')).toBe('Copied!');

        vi.advanceTimersByTime(2000);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(false);
        expect(spectator.element.getAttribute('title')).toBe('Copy');
        expect(spectator.element.getAttribute('aria-label')).toBe('Copy');
        vi.useRealTimers();
    });

    it('should keep the copied state when copy is clicked again before reset', () => {
        vi.useFakeTimers();
        const spectator = createComponent();
        vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(true);
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = 'const copied = true;';
        pre.appendChild(code);
        pre.appendChild(spectator.element);

        spectator.click(spectator.element);
        vi.advanceTimersByTime(1500);
        spectator.click(spectator.element);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(true);

        vi.advanceTimersByTime(1500);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(true);

        vi.advanceTimersByTime(500);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(false);
        vi.useRealTimers();
    });

    it('should stay on the copy icon when copying fails', () => {
        const spectator = createComponent();
        vi.spyOn(spectator.inject(CopierService), 'copyText').mockReturnValue(false);
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = 'const copied = false;';
        pre.appendChild(code);
        pre.appendChild(spectator.element);
        spectator.detectChanges();

        spectator.click(spectator.element);
        spectator.detectChanges();
        expect(spectator.element.classList.contains('dg-copied')).toBe(false);
        expect(spectator.element.getAttribute('title')).toBe('Copy');
    });
});
