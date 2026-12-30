import * as handlebars from 'handlebars';
import { readFileSync, writeFileSync, writeFile, throwErrorWhenNotExists } from './filesystem';
import * as path from 'path';

export interface TemplateOptions {
    baseDir: string;
}

export class Template {
    private compiledTemplates = new Map<string, ReturnType<typeof handlebars.compile>>();

    constructor(protected options: TemplateOptions) {}

    private getAbsPath(templatePath: string) {
        return path.resolve(this.options.baseDir, templatePath);
    }

    public compile<T>(templatePath: string, data?: T) {
        const absPath = this.getAbsPath(templatePath);
        let template = this.compiledTemplates.get(absPath);
        if (!template) {
            throwErrorWhenNotExists(absPath);
            const content = readFileSync(absPath, 'utf-8');
            template = handlebars.compile(content);
            this.compiledTemplates.set(absPath, template);
        }
        return template(data);
    }

    public async generate<T>(templatePath: string, destPath: string, data?: T) {
        const content = this.compile(templatePath, data);
        await writeFile(destPath, content, {});
    }
}
