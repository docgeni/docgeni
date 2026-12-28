import { CommandModule } from 'yargs';
import { main } from '@angular-devkit/schematics-cli/bin/schematics';

export const initCommand: CommandModule = {
    command: ['init', '$0'],
    describe: 'Init config',
    builder: (yargs) => {
        yargs
            .option('theme', {
                alias: 't',
                desc: `Theme of documentation site`,
                choices: ['default', 'angular', 'vue', 'react', 'ai'],
            })
            .option('layout', {
                alias: 'l',
                desc: `Layout of documentation site, site uses top navbar shell, sidebar uses left-right layout`,
                choices: ['site', 'sidebar'],
            });

        return yargs;
    },
    handler: async (argv) => {
        const params: string[] = [];
        if (argv.theme) {
            params.push('--theme', `${argv.theme}`);
        }
        if (argv.layout) {
            params.push('--layout', `${argv.layout}`);
        }
        if (argv.docsDir) {
            params.push(`--docsDir`, `${argv.docsDir}`);
        }
        main({ args: [`@docgeni/cli:ng-add`, ...params] })
            .then((exitCode) => (process.exitCode = exitCode))
            .catch((e) => {
                throw e;
            });
    },
};
