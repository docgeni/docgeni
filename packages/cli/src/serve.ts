import { CommandModule } from 'yargs';
import { Docgeni, DocgeniConfig, readNgServeOptions } from '@docgeni/core';
import { getConfiguration } from './configuration';
import { yargsOptionsGenerate } from './util/yargs-options-generate';
import { parseOnlyOption } from './util/only-option';
import { VERSION } from './version';

export const serveCommand: CommandModule = {
    command: ['serve'],
    describe: 'Serve documentation site for development',
    builder: (yargs) => {
        yargsOptionsGenerate(yargs, readNgServeOptions())
            .parserConfiguration({ 'dot-notation': false })
            .option('siteProjectName', {
                desc: `Site project name`,
                default: '',
            })
            .option('progress', {
                desc: `Build progress`,
                default: true,
            })
            .option('only', {
                desc: `Compile only matching components or examples (for example: button, alib/button, alib/button/basic). Repeatable or comma-separated.`,
                array: true,
                string: true,
            })
            .config(getConfiguration())
            .pkgConf('docgeni');

        return yargs;
    },
    handler: async (argv: any) => {
        const config = argv as DocgeniConfig;

        const docgeni = new Docgeni({
            watch: true,
            config,
            only: parseOnlyOption((argv as any).only),
            version: VERSION,
            progress: config.progress,
        });
        await docgeni.run();
    },
};
