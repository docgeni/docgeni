import { toolkit } from '@docgeni/toolkit';
import { BUILTIN_ALLOWED_COMMONJS_DEPENDENCIES } from '../constants';
import { NormalizedDocgeniBuildConfig, normalizeBuildConfig } from '../defaults';
import { DocgeniContext } from '../docgeni.interface';
import { ValidationError } from '../errors';

export interface GeneratedSiteAsset {
    glob: string;
    input: string;
    output: string;
    ignore?: string[];
}

export interface GeneratedSiteBuildOptions {
    assets: GeneratedSiteAsset[];
    styleIncludePaths: string[];
    allowedCommonJsDependencies: string[];
    budgets: NormalizedDocgeniBuildConfig['budgets'];
}

export async function resolveGeneratedSiteBuildOptions(docgeni: DocgeniContext, siteRoot: string): Promise<GeneratedSiteBuildOptions> {
    const build = normalizeBuildConfig(docgeni.config.build);
    return {
        assets: await resolveAssets(docgeni, siteRoot, build),
        styleIncludePaths: await resolveStyleIncludePaths(docgeni, siteRoot, build),
        allowedCommonJsDependencies: unique([...BUILTIN_ALLOWED_COMMONJS_DEPENDENCIES, ...(build.allowedCommonJsDependencies || [])]),
        budgets: build.budgets,
    };
}

async function resolveAssets(
    docgeni: DocgeniContext,
    siteRoot: string,
    build: NormalizedDocgeniBuildConfig,
): Promise<GeneratedSiteAsset[]> {
    const assets: GeneratedSiteAsset[] = [];
    for (const [index, asset] of (build.assets || []).entries()) {
        if (!asset?.input) {
            throw new ValidationError(`build.assets[${index}].input is required`);
        }
        if (!asset.output) {
            throw new ValidationError(`build.assets[${index}].output is required`);
        }
        const absInput = docgeni.paths.getAbsPath(asset.input);
        if (!(await docgeni.host.exists(absInput))) {
            throw new ValidationError(`build asset input(${asset.input}) does not exist`);
        }
        const resolved: GeneratedSiteAsset = {
            glob: asset.glob || '**/*',
            input: toSiteRelativePath(siteRoot, absInput),
            output: normalizeAssetOutput(asset.output),
        };
        if (asset.ignore?.length) {
            resolved.ignore = asset.ignore;
        }
        assets.push(resolved);
    }
    return assets;
}

async function resolveStyleIncludePaths(docgeni: DocgeniContext, siteRoot: string, build: NormalizedDocgeniBuildConfig): Promise<string[]> {
    const includePaths: string[] = [];
    if (docgeni.config.publicDir) {
        const absPublicDir = docgeni.paths.getAbsPath(docgeni.config.publicDir);
        if (await docgeni.host.exists(absPublicDir)) {
            includePaths.push(toSiteRelativePath(siteRoot, absPublicDir));
            const absPublicStyles = toolkit.path.resolve(absPublicDir, 'styles');
            if (await docgeni.host.exists(absPublicStyles)) {
                includePaths.push(toSiteRelativePath(siteRoot, absPublicStyles));
            }
        }
    }

    for (const includePath of build.styleIncludePaths || []) {
        const absIncludePath = docgeni.paths.getAbsPath(includePath);
        if (!(await docgeni.host.exists(absIncludePath))) {
            throw new ValidationError(`style include path(${includePath}) does not exist`);
        }
        includePaths.push(toSiteRelativePath(siteRoot, absIncludePath));
    }

    return unique(includePaths);
}

function toSiteRelativePath(siteRoot: string, absPath: string): string {
    const relativePath = toolkit.path.normalize(toolkit.path.relative(siteRoot, absPath));
    return relativePath || '.';
}

function normalizeAssetOutput(output: string): string {
    const normalized = output.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    return `/${normalized}/`;
}

function unique(values: string[]): string[] {
    return [...new Set(values)];
}
