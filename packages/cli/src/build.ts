import { CommandModule } from 'yargs';
import { Docgeni, DocgeniConfig, readNgBuildOptions } from '@docgeni/core';
import { applyConfiguration } from './configuration';
import { yargsOptionsGenerate } from './util/yargs-options-generate';
import { VERSION } from './version';

export const buildCommand: CommandModule = {
    command: ['build'],
    describe: 'Build documentation site',
    builder: (yargs) => {
        applyConfiguration(
            yargsOptionsGenerate(yargs, readNgBuildOptions())
                .option('skip-site', {
                    desc: `skip build site`,
                    boolean: true,
                    default: false,
                })
                .option('siteProjectName', {
                    desc: `Site project name`,
                    default: '',
                })
                .option('progress', {
                    desc: `Build progress`,
                    default: true,
                }),
        );

        return yargs;
    },
    handler: async (argv: any) => {
        const config = argv as DocgeniConfig;
        const docgeni = new Docgeni({
            watch: argv.watch,
            config,
            version: VERSION,
            progress: config.progress,
        });
        await docgeni.run();
    },
};
