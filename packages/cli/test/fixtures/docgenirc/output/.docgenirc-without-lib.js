/**
 * @type {import('@docgeni/core').DocgeniConfig}
 */
module.exports = {
    theme: 'default',
    themeConfig: {
        layout: 'sidebar',
        navbar: {
            nav: false,
            actions: false
        }
    },
    title: 'test-workspace',
    description: '',
    docsDir: 'docs',
    navs: [
        null,
        {
            title: 'Components',
            path: 'components',
            lib: 'lib-test',
            locales: {}
        }
    ],
    lib: [
        {
            name: 'lib-test',
            rootDir: 'projects/lib-test',
            include: [
                'src'
            ],
            exclude: [],
            apiMode: 'automatic',
            categories: []
        }
    ]
};
