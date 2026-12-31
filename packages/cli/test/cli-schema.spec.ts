import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

function readInterfaceMembers(file: string, name: string) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const declaration = source.statements.find(
        (statement): statement is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(statement) && statement.name.text === name,
    );
    return declaration.members.map((member) => ({
        name: (member.name as ts.Identifier).text,
        required: !member.questionToken,
    }));
}

describe('#cli schema', () => {
    const schema = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../cli.schema.json'), 'utf8'));
    const interfaces = path.resolve(__dirname, '../../core/src/interfaces');
    const configFile = path.join(interfaces, 'config.ts');

    it('should be parseable and contain the root title field', () => {
        expect(schema.type).toBe('object');
        expect(schema.properties.title.type).toBe('string');
        expect(schema.properties['title:']).toBeUndefined();
    });

    it('should cover every field of the config interfaces', () => {
        const targets: [string, string, any][] = [
            [configFile, 'DocgeniConfig', schema],
            [configFile, 'DocgeniNavItem', schema.definitions.DocgeniNavItem],
            [configFile, 'DocgeniBuildConfig', schema.properties.build],
            [configFile, 'DocgeniMarkdownOptions', schema.properties.markdown],
            [configFile, 'DocgeniMarkdownImageOptions', schema.properties.markdown.properties.image],
            [configFile, 'DocgeniOpenApiConfig', schema.definitions.DocgeniOpenApiConfig],
            [configFile, 'DocgeniServerRoute', schema.definitions.DocgeniServerRoute],
            [configFile, 'DocgeniAlgoliaConfig', schema.properties.algolia],
            [configFile, 'DocgeniSitemapConfig', schema.properties.sitemap],
            [configFile, 'DocgeniThemeConfig', schema.properties.themeConfig],
            [path.join(interfaces, 'library.ts'), 'DocgeniLibrary', schema.definitions.DocgeniLibrary],
            [path.join(interfaces, 'locale.ts'), 'Locale', schema.definitions.Locale],
        ];
        for (const [file, name, target] of targets) {
            const members = readInterfaceMembers(file, name);
            expect(
                Object.keys(target.properties)
                    .filter((key) => key !== '$schema')
                    .sort(),
            )
                .withContext(`${name} properties`)
                .toEqual(members.map((member) => member.name).sort());
            expect((target.required || []).slice().sort())
                .withContext(`${name} required`)
                .toEqual(
                    members
                        .filter((member) => member.required)
                        .map((member) => member.name)
                        .sort(),
                );
        }
    });

    it('should declare matching enums and shapes', () => {
        const { properties, definitions } = schema;
        expect(properties.renderMode.enum).toEqual(['csr', 'ssg', 'ssr']);
        expect(definitions.DocgeniServerRoute.properties.renderMode.enum).toEqual(['client', 'prerender', 'server']);
        expect(properties.build.properties.inlineStyleLanguage.enum).toEqual(['css', 'scss', 'sass', 'less']);
        expect(definitions.DocgeniLibrary.properties.apiMode.enum).toEqual(['compatible', 'manual', 'automatic']);
        expect(definitions.DocItemToc.enum).toEqual(['content', 'menu', 'hidden', false]);
        expect(definitions.DocgeniOpenApiConfig.properties.groupBy.enum).toEqual(['tag', 'path']);
        expect(properties.navs.items.anyOf).toContain(jasmine.objectContaining({ type: 'null' }));
        expect(properties.markdown.properties.config.description).toContain('Marked');
        expect(properties.progress.type).toBe('boolean');
    });

    it('should only use resolvable local references', () => {
        JSON.stringify(schema, (key, value) => {
            if (key === '$ref') {
                const target = value
                    .replace(/^#\//, '')
                    .split('/')
                    .reduce((node, segment) => node?.[segment], schema);
                expect(target).withContext(value).toBeDefined();
            }
            return value;
        });
    });
});
