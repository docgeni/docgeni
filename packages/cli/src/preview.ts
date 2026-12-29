import { CommandModule } from 'yargs';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_CONFIG, DocgeniConfig } from '@docgeni/core';
import { getConfiguration } from './configuration';
import { DEFAULT_PREVIEW_HOST, DEFAULT_PREVIEW_PORT, PreviewServerOptions, startPreviewServer } from './preview-server';

export interface PreviewArgv {
    port?: number | string;
    host?: string;
}

export function resolvePreviewOptions(argv: PreviewArgv, config: Partial<DocgeniConfig>, cwd = process.cwd()): PreviewServerOptions {
    return {
        outputDir: path.resolve(cwd, config.outputDir || DEFAULT_CONFIG.outputDir),
        baseHref: config.baseHref || undefined,
        host: argv.host ? String(argv.host) : DEFAULT_PREVIEW_HOST,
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
            const preview = await startPreviewServer(options);
            console.log(`Docgeni preview is running at ${preview.url}`);
            if (preview.root !== fs.realpathSync(options.outputDir)) {
                console.log(`Serving the SSR browser output in "${preview.root}" as static files without server-side rendering.`);
            }
        } catch (error) {
            console.error(error instanceof Error ? error.message : String(error));
            process.exitCode = 1;
        }
    },
};
