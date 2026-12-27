/**
 * @type {import('@docgeni/core').DocgeniConfig}
 */
module.exports = {
    theme: 'default',
    themeConfig: {
        layout: 'sidebar',
        nav: {
            channel: false,
            action: false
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
                'src/lib'
            ],
            exclude: [],
            apiMode: 'automatic',
            categories: []
        }
    ]
};
