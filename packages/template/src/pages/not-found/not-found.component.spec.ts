import { RESPONSE_INIT } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { createComponentFactory, Spectator } from '@ngneat/spectator';
import { CONFIG_TOKEN } from '../../services/global-context';
import { NotFound } from './not-found.component';

describe('#not-found', () => {
    let responseInit: ResponseInit;
    let spectator: Spectator<NotFound>;

    const createComponent = createComponentFactory({
        component: NotFound,
        providers: [
            {
                provide: CONFIG_TOKEN,
                useValue: {
                    title: 'Docgeni',
                    mode: 'full',
                    defaultLocale: 'zh-cn',
                    locales: [{ key: 'zh-cn', name: '中文' }],
                },
            },
            provideRouter([{ path: '**', component: NotFound }]),
            {
                provide: RESPONSE_INIT,
                useFactory: () => responseInit,
            },
        ],
    });

    beforeEach(() => {
        responseInit = { status: 200 };
        spectator = createComponent();
    });

    it('should render 404 page and set document title', () => {
        expect(spectator.element.querySelector('.dg-not-found-code')?.textContent?.trim()).toEqual('404');
        expect(spectator.element.querySelector('.dg-not-found-title')?.textContent?.trim()).toEqual('页面不存在');
        expect(spectator.inject(Title).getTitle()).toEqual('404 - Docgeni');
    });

    it('should set response status to 404 during server-side rendering', () => {
        expect(responseInit.status).toEqual(404);
    });
});
