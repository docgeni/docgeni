import { existsSync } from 'fs';
import { createRequire } from 'module';
import * as systemPath from 'path';
import { toolkit } from '@docgeni/toolkit';
import { normalizeRoutePath } from '../builders/links/link-utils';
import { BUILTIN_ALLOWED_COMMONJS_DEPENDENCIES } from '../constants';
import { ALLOWED_STYLE_LANGUAGES, NormalizedDocgeniBuildConfig, normalizeBuildConfig } from '../defaults';
import { DocgeniContext } from '../docgeni.interface';
import { ValidationError } from '../errors';
import { DocgeniStyleLanguage } from '../interfaces';

const SUPPORTED_STYLE_EXT_PATTERN = /\.(?:css|scss|sass|less)$/i;
const GENERATED_SITE_ASSETS_DIR = '.docgeni-assets';
const GENERATED_HTML_PAGES_DIR = '.docgeni-html-pages';

export interface GeneratedSiteAsset {
    glob: string;
    input: string;
    output: string;
    ignore?: string[];
}

export interface GeneratedSiteBuildOptions {
    assets: GeneratedSiteAsset[];
    styles: string[];
    styleIncludePaths: string[];
    inlineStyleLanguage?: DocgeniStyleLanguage;
    allowedCommonJsDependencies: string[];
    budgets: NormalizedDocgeniBuildConfig['budgets'];
}

export async function resolveGeneratedSiteBuildOptions(docgeni: DocgeniContext, siteRoot: string): Promise<GeneratedSiteBuildOptions> {
    const build = normalizeBuildConfig(docgeni.config.build);
    if (build.inlineStyleLanguage !== undefined && !ALLOWED_STYLE_LANGUAGES.includes(build.inlineStyleLanguage)) {
        throw new ValidationError(
            `build.inlineStyleLanguage must be ${ALLOWED_STYLE_LANGUAGES.join(', ')}, current is ${build.inlineStyleLanguage}`,
        );
    }
    return {
        assets: [...(await resolveAssets(docgeni, siteRoot, build)), ...(await resolveHtmlPages(docgeni, siteRoot))],
        styles: await resolveStyles(docgeni, siteRoot, build),
        styleIncludePaths: await resolveStyleIncludePaths(docgeni, siteRoot, build),
        inlineStyleLanguage: build.inlineStyleLanguage,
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
        let assetInput = absInput;
        if (!isPathInside(siteRoot, absInput)) {
            const targetPath = toolkit.path.resolve(toolkit.path.resolve(siteRoot, GENERATED_SITE_ASSETS_DIR), String(index));
            await copyAssetToSite(docgeni, absInput, targetPath);
            assetInput = targetPath;
        }
        const resolved: GeneratedSiteAsset = {
            glob: asset.glob || '**/*',
            input: toSiteRelativePath(siteRoot, assetInput),
            output: normalizeAssetOutput(asset.output),
        };
        if (asset.ignore?.length) {
            resolved.ignore = asset.ignore;
        }
        assets.push(resolved);
    }
    return assets;
}

async function resolveHtmlPages(docgeni: DocgeniContext, siteRoot: string): Promise<GeneratedSiteAsset[]> {
    const htmlPages = docgeni.config.htmlPages;
    if (htmlPages !== undefined && !Array.isArray(htmlPages)) {
        throw new ValidationError('htmlPages must be an array');
    }

    const outputRoot = toolkit.path.resolve(siteRoot, GENERATED_HTML_PAGES_DIR);
    if (await docgeni.host.exists(outputRoot)) {
        const staleFiles = await docgeni.host.getFiles(outputRoot, { recursively: true, dot: true });
        await Promise.all(staleFiles.map((file) => docgeni.host.delete(toolkit.path.resolve(outputRoot, file))));
    }
    if (!htmlPages?.length) {
        return [];
    }

    for (const [index, page] of htmlPages.entries()) {
        if (typeof page?.file !== 'string' || !page.file.trim()) {
            throw new ValidationError(`htmlPages[${index}].file is required`);
        }
        const sourcePath = docgeni.paths.getAbsPath(page.file.trim());
        if (!(await docgeni.host.exists(sourcePath)) || !(await docgeni.host.isFile(sourcePath))) {
            throw new ValidationError(`htmlPages[${index}].file(${page.file}) does not exist`);
        }

        const defaultPath = systemPath.posix.parse(toolkit.path.normalize(sourcePath)).name;
        const routePath = normalizeRoutePath(page.path === undefined ? defaultPath : String(page.path).trim());
        if (!routePath) {
            throw new ValidationError(`htmlPages[${index}].path must be a non-empty route`);
        }
        await docgeni.host.copy(sourcePath, toolkit.path.resolve(outputRoot, `${routePath}/index.html`));
    }

    return [
        {
            glob: '**/*',
            input: GENERATED_HTML_PAGES_DIR,
            output: '/',
        },
    ];
}

async function resolveStyles(docgeni: DocgeniContext, siteRoot: string, build: NormalizedDocgeniBuildConfig): Promise<string[]> {
    const styles: string[] = [];
    for (const [index, rawStyle] of (build.styles || []).entries()) {
        if (typeof rawStyle !== 'string' || !rawStyle.trim()) {
            throw new ValidationError(`build.styles[${index}] must be a non-empty string`);
        }
        const style = rawStyle.trim();
        if (!SUPPORTED_STYLE_EXT_PATTERN.test(style)) {
            throw new ValidationError(`build style(${style}) must end with .css, .scss, .sass, or .less`);
        }

        const absStyle = docgeni.paths.getAbsPath(style);
        if (await docgeni.host.exists(absStyle)) {
            styles.push(toSiteRelativePath(siteRoot, absStyle));
            continue;
        }

        if (isExplicitFilePath(style)) {
            throw new ValidationError(`build style(${style}) does not exist`);
        }

        const absNodeModuleStyle = docgeni.paths.getAbsPath(`node_modules/${style}`);
        if (await docgeni.host.exists(absNodeModuleStyle)) {
            styles.push(toSiteRelativePath(siteRoot, absNodeModuleStyle));
            continue;
        }

        if (canResolvePackageStyle(docgeni.paths.cwd, style)) {
            styles.push(style);
            continue;
        }

        throw new ValidationError(`build style(${style}) does not exist`);
    }
    return unique(styles);
}

function isExplicitFilePath(specifier: string): boolean {
    return (
        specifier.startsWith('./') ||
        specifier.startsWith('../') ||
        specifier.startsWith('/') ||
        specifier.startsWith('node_modules/') ||
        /^[a-zA-Z]:[\\/]/.test(specifier)
    );
}

function canResolvePackageStyle(cwd: string, specifier: string): boolean {
    try {
        const sysCwd = toolkit.path.getSystemPath(cwd);
        if (!existsSync(sysCwd)) {
            return false;
        }
        const req = createRequire(systemPath.join(sysCwd, 'package.json'));
        req.resolve(specifier, { paths: [sysCwd] });
        return true;
    } catch {
        return false;
    }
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

function isPathInside(root: string, target: string): boolean {
    const relativePath = toolkit.path.normalize(toolkit.path.relative(root, target));
    return relativePath !== '..' && !relativePath.startsWith('../') && !systemPath.isAbsolute(relativePath);
}

async function copyAssetToSite(docgeni: DocgeniContext, sourcePath: string, targetPath: string): Promise<void> {
    if (await docgeni.host.exists(targetPath)) {
        if (await docgeni.host.isDirectory(targetPath)) {
            const files = await docgeni.host.getFiles(targetPath, { recursively: true, dot: true });
            await Promise.all(files.map((file) => docgeni.host.delete(toolkit.path.resolve(targetPath, file))));
        } else {
            await docgeni.host.delete(targetPath);
        }
    }
    await docgeni.host.copy(sourcePath, targetPath);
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
