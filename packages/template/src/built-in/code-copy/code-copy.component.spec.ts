import { createComponentFactory } from '@ngneat/spectator';
import { DocgeniCodeCopyComponent } from './code-copy.component';
import { CopierService } from '../../shared/copier/copier.service';

describe('#built-in-code-copy', () => {
    const createComponent = createComponentFactory({
        component: DocgeniCodeCopyComponent,
        imports: [DocgeniCodeCopyComponent],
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
});
