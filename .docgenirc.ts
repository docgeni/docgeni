import type { DocgeniConfig } from '@docgeni/core';
import { markedEmoji } from 'marked-emoji';

export default {
    mode: 'full',
    title: 'Docgeni',
    description: '为 Angular 组件开发场景而生的文档工具',
    logoUrl: './assets/images/logo.png',
    repoUrl: 'https://github.com/docgeni/docgeni',
    // algolia: {
    //     appId: 'EQYQQ0VW2G',
    //     apiKey: 'd5ade9b542071796c2a4e9bea5e73063',
    //     indexName: 'docgeni'
    // },
    renderMode: 'ssg',
    markdown: {
        config: (marked) => {
            marked.use(
                markedEmoji({
                    emojis: {
                        heart: '❤️',
                        tada: '🎉',
                    },
                    renderer: (token) => token.emoji,
                }),
            );
        },
    },
    navs: [
        null,
        {
            title: '组件',
            path: 'components',
            lib: 'alib',
            locales: {
                'en-us': {
                    title: 'Components',
                },
            },
        },
        {
            title: 'REST API',
            path: 'api',
            openapi: true,
        },
        {
            title: 'GitHub',
            path: 'https://github.com/docgeni/docgeni',
            isExternal: true,
        },
        {
            title: '更新日志',
            path: 'https://github.com/docgeni/docgeni/blob/master/CHANGELOG.md',
            isExternal: true,
            locales: {
                'en-us': {
                    title: 'Changelog',
                },
            },
        },
    ],
    lib: [
        {
            name: 'alib',
            rootDir: './packages/a-lib',
            tsConfig: 'tsconfig.lib.json',
            include: ['./', 'common'],
            exclude: '',
            apiMode: 'compatible',
            categories: [
                {
                    id: 'general',
                    title: '通用',
                    locales: {
                        'en-us': {
                            title: 'General',
                        },
                    },
                },
                {
                    id: 'layout',
                    title: '布局',
                    locales: {
                        'en-us': {
                            title: 'Layout',
                        },
                    },
                },
            ],
        },
    ],
    openapi: {
        spec: './docs/openapi.yaml',
        groupBy: 'tag',
        toc: false,
    },
    htmlPages: [
        {
            file: './docs/docgeni-3.1.html',
            path: 'docgeni-3.1',
        },
    ],
    locales: [
        {
            key: 'zh-cn',
            name: '中文',
        },
        {
            key: 'en-us',
            name: 'English',
        },
    ],
    defaultLocale: 'zh-cn',
    appearance: true,
    sitemap: {
        host: 'http://docgeni.com',
    },
    theme: './.docgeni/theme',
    themeConfig: {
        layout: 'site',
        navbar: {
            nav: true,
            actions: true,
        },
        footer: `Open-source MIT Licensed | Copyright © 2020-present Powered by <a href="https://pingcode.com" target="_blank">PingCode</a><br />
    <div class="beian"><a href="https://beian.miit.gov.cn/" target="_blank" class="beian-icp">京ICP备13017353号-13</a><a target="_blank" href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=11010802034808" class="beian-public-security"><img src="assets/images/obtain-icp.png"> 京公网安备 11010802034808号 </a></div>`,
    },
} satisfies DocgeniConfig;
