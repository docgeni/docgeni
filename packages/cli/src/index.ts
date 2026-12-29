import * as yargs from 'yargs';
import { buildCommand } from './build';
import { serveCommand } from './serve';
import { initCommand } from './init';
import { previewCommand } from './preview';

async function main() {
    const argv = await yargs
        .scriptName('docgeni')
        .usage('Usage: $0 <build|serve|preview|init> [options]')
        .option('docs-dir', {
            desc: `Docs dir`,
        })
        .command(buildCommand)
        .command(serveCommand)
        .command(previewCommand)
        .command(initCommand)
        .demandCommand(1, 'must provide a valid command')
        .detectLocale(false)
        .wrap(120)
        .version()
        .showHelpOnFail(false)
        .help().argv;

    const command = argv._[0] as string;
    if (command && !['build', 'dev', 'serve', 'preview', 'init', ''].includes(command)) {
        yargs.showHelp();
    }
}

main();
