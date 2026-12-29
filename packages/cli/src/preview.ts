import { CommandModule } from 'yargs';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_CONFIG, DocgeniConfig } from '@docgeni/core';
import { getConfiguration } from './configuration';
import {
    DEFAULT_PREVIEW_HOST,
    DEFAULT_PREVIEW_PORT,
    findPreviewEntry,
    PreviewServerOptions,
    resolvePreviewOutputDir,
    startPreviewServer,
} from './preview-server';

export interface PreviewArgv {
    port?: number | string;
    host?: string;
}

export function readBuiltBaseHref(outputDir: string): string | undefined {
    const html = fs.readFileSync(path.join(outputDir, findPreviewEntry(outputDir)), 'utf8');
    const match = /<base\s[^>]*href\s*=\s*["']([^"']*)["']/i.exec(html);
    return match?.[1] || undefined;
}

export function resolvePreviewOptions(argv: PreviewArgv, config: Partial<DocgeniConfig>, cwd = process.cwd()): PreviewServerOptions {
    const outputDir = path.resolve(cwd, config.outputDir || DEFAULT_CONFIG.outputDir);
    return {
        outputDir,
        baseHref: config.baseHref || undefined,
        host: argv.host === undefined ? DEFAULT_PREVIEW_HOST : String(argv.host),
        port: argv.port === undefined ? DEFAULT_PREVIEW_PORT : Number(argv.port),
    };
}

export const previewCommand: CommandModule = {
    command: ['preview'],
    describe: 'Preview the built documentation site',
    builder: (yargs) =>
        yargs
            .option('port', {
                desc: 'Preview server port',
                type: 'number',
                default: DEFAULT_PREVIEW_PORT,
            })
            .option('host', {
                desc: 'Preview server host',
                type: 'string',
                default: DEFAULT_PREVIEW_HOST,
            }),
    handler: async (argv: any) => {
        try {
            const options = resolvePreviewOptions(argv, getConfiguration());
            if (!options.baseHref) {
                // `docgeni build --base-href` is only recorded in the built output.
                options.baseHref = readBuiltBaseHref(resolvePreviewOutputDir(options.outputDir));
            }
            const preview = await startPreviewServer(options);
            console.log(`Docgeni preview is running at ${preview.url}`);
        } catch (error) {
            console.error(error instanceof Error ? error.message : String(error));
            process.exitCode = 1;
        }
    },
};
