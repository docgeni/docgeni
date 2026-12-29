import { cosmiconfigSync, OptionsSync } from 'cosmiconfig';
import { DocgeniConfig } from '@docgeni/core';
import { Argv } from 'yargs';

const moduleName = 'docgeni';

export function getConfiguration(options?: Partial<OptionsSync>): Partial<DocgeniConfig> {
    const exploreSync = cosmiconfigSync(moduleName, {
        ...options,
    });
    const result = exploreSync.search();
    if (result && !result.isEmpty) {
        if (!result.config || typeof result.config !== 'object') {
            throw Error(`[docgeni] Invalid configuration provided. Expected an object but found ${typeof result.config}.`);
        }
        return result.config;
    } else {
        // don't throw error when rc file has not exists.
        return {};
    }
}

/**
 * Load the Docgeni configuration into yargs while keeping `rewrites` keys intact.
 * yargs config parsing would otherwise split dotted keys such as `guide/old.md`.
 */
export function applyConfiguration(yargs: Argv) {
    const { rewrites, ...config } = getConfiguration();
    return yargs
        .config(config)
        .pkgConf('docgeni')
        .middleware((argv) => {
            if (rewrites !== undefined) {
                argv.rewrites = rewrites;
            }
        });
}
