import { toolkit } from '@docgeni/toolkit';
import { DocgeniContext } from '../../docgeni.interface';
import { ComponentDocItem, DocItem, HomeDocMeta, Locale, NavigationItem } from '../../interfaces';
import { isHomepageConfigured } from '../../theme-config';
import { resolveGithubContributorLogins } from '../../github-contributor-login';
import { ascendingSortByOrder, createDocContributors, createEditLink, DOCS_ENTRY_FILE_NAMES, getDocTitle, isEntryDoc } from '../../utils';
import { DocSourceFile } from '../doc-file';
import { ConfigNavsPreparer } from './config-navs-preparer';
import { mergeDocsNavs } from './docs-nav-merger';
import { LocaleNavigationArtifact } from './navigation-types';
import { SearchIndexBuilder } from '../search-index-builder';
import { DocLinkProcessor } from '../links/doc-link-processor';
import { getRewriteSource, resolveRewrites, verifyRewriteRoutes } from '../rewrites';
import { ValidationError } from '../../errors';
import * as path from 'path';

function toNavigationDocItem(docItem: DocItem): DocItem {
    const { content, searchText, ...rest } = docItem;
    return rest as DocItem;
}

export class NavsBuilder {
    private configNavsPreparer?: ConfigNavsPreparer;
    private navigationArtifact: Record<string, LocaleNavigationArtifact> = {};
    private rewrites = new Map<string, string>();
    private rewrittenContainers = new Map<NavigationItem, string>();

    private get config() {
        return this.docgeni.config;
    }

    constructor(private docgeni: DocgeniContext) {}

    public async run() {
        await this.build();
        await this.emit();
    }

    public async emit() {
        const navsByLocale: Record<string, NavigationItem[]> = {};
        const docItemsByLocale: Record<string, DocItem[]> = {};

        for (const localeKey of Object.keys(this.navigationArtifact)) {
            const artifact = this.navigationArtifact[localeKey];
            navsByLocale[localeKey] = artifact.navs;
            const publicDocs = artifact.docs.map((doc) => toNavigationDocItem(doc));
            docItemsByLocale[localeKey] = publicDocs;

            const contents = this.docgeni.openApiBuilder?.getContents(localeKey);
            let contentsPath: string | undefined;
            if (contents && Object.keys(contents).length) {
                contentsPath = `openapi-contents-${localeKey}.json`;
                await this.docgeni.host.writeFile(
                    `${this.docgeni.paths.absSiteAssetsContentPath}/${contentsPath}`,
                    JSON.stringify(contents),
                );
            }

            await this.docgeni.host.writeFile(
                `${this.docgeni.paths.absSiteAssetsContentPath}/navigations-${localeKey}.json`,
                JSON.stringify(
                    {
                        navs: artifact.navs,
                        docs: publicDocs,
                        homeMeta: artifact.homeMeta,
                        ...(contentsPath ? { contentsPath } : {}),
                    },
                    null,
                    2,
                ),
            );
        }

        await this.docgeni.host.writeFile(
            `${this.docgeni.paths.absSiteContentPath}/navigations.json`,
            JSON.stringify(navsByLocale, null, 2),
        );

        await new SearchIndexBuilder(this.docgeni).emit(this.navigationArtifact);

        this.docgeni.hooks.navsEmitSucceed.call(this, docItemsByLocale);
    }

    private prepareConfigNavs() {
        this.configNavsPreparer = new ConfigNavsPreparer(this.config.locales);
        this.configNavsPreparer.prepare(this.config.navs as Array<NavigationItem | null>);
    }

    private ensureConfigNavsPrepared() {
        if (!this.configNavsPreparer) {
            this.prepareConfigNavs();
        }
    }

    public async build() {
        this.ensureConfigNavsPrepared();
        this.navigationArtifact = {};
        this.rewrites = resolveRewrites(this.config);
        this.rewrittenContainers.clear();
        for (const doc of this.docgeni.docsBuilder?.getDocs() || []) {
            await resolveGithubContributorLogins(this.config.repoUrl, doc.contributors);
        }

        const localeKeys = this.config.locales.map((locale) => locale.key);

        for (const locale of this.config.locales) {
            const artifact: LocaleNavigationArtifact = {
                locale: locale.key,
                navs: [],
                docs: [],
            };

            const isDefaultLocale = locale.key === this.config.defaultLocale;
            const localeDocsPath = await this.getLocaleDocsPath(locale);
            const configNavs = this.configNavsPreparer!.cloneNavsForLocale(locale.key);
            let docsNavs: NavigationItem[] = [];
            if (await this.docgeni.host.pathExists(localeDocsPath)) {
                const localNavsResult = await this.buildLocalNavs(localeDocsPath, artifact.docs, isDefaultLocale ? localeKeys : []);
                docsNavs = localNavsResult.navs;
                artifact.homeMeta = localNavsResult.homeMeta;
            }
            const openApiNavs = this.docgeni.openApiBuilder?.getNavs(locale.key) || [];
            const openApiDocs = this.docgeni.openApiBuilder?.getDocs(locale.key) || [];
            artifact.navs = mergeDocsNavs(configNavs, [...docsNavs, ...openApiNavs], this.configNavsPreparer!.docsNavInsertIndex);
            artifact.docs = artifact.docs.concat(openApiDocs);

            let componentDocItems: ComponentDocItem[] = [];
            this.docgeni.librariesBuilder.libraries.forEach((libraryBuilder) => {
                componentDocItems = componentDocItems.concat(libraryBuilder.generateDocsAndNavsForLocale(locale.key, artifact.navs));
            });

            artifact.docs = artifact.docs.concat(componentDocItems);
            verifyRewriteRoutes(this.docgeni, this.rewrites, artifact, this.rewrittenContainers);
            this.rewrittenContainers.clear();
            this.navigationArtifact[locale.key] = artifact;
        }
        await this.processLinks();
    }

    private async processLinks() {
        const docFiles: DocSourceFile[] = [...(this.docgeni.docsBuilder?.getDocs() || [])];
        (this.docgeni.librariesBuilder?.libraries || []).forEach((library) => {
            library.components.forEach((component) => {
                docFiles.push(...(component.getOverviewSourceFiles?.() || []));
            });
        });
        if (docFiles.length === 0) {
            return;
        }
        const linkProcessor = new DocLinkProcessor(this.docgeni, this.navigationArtifact);
        await linkProcessor.initialize();
        await linkProcessor.process(docFiles);
    }

    private async buildLocalNavs(dirPath: string, docItems: DocItem[], excludeDirs?: string[]) {
        const navs = await this.buildLocalNavItems(dirPath, docItems, undefined, excludeDirs);
        const homeMeta = this.resolveHomeMeta(dirPath, undefined);
        return { navs, homeMeta };
    }

    private async buildLocalNavItems(
        dirPath: string,
        docItems: DocItem[],
        parentItem?: NavigationItem,
        excludeDirs?: string[],
    ): Promise<NavigationItem[]> {
        const dirsAndFiles = await this.docgeni.host.getDirsAndFiles(dirPath, { exclude: excludeDirs });
        const items: NavigationItem[] = [];

        for (const dirname of dirsAndFiles) {
            const absDocPath = toolkit.path.resolve(dirPath, dirname);
            if (await this.docgeni.host.isDirectory(absDocPath)) {
                const entryFile = this.tryGetEntryFile(absDocPath);
                const currentPath = this.getCurrentRoutePath(dirname, entryFile);
                const fullRoutePath = this.getFullRoutePath(currentPath, parentItem);
                // 当 parent item 的 path 为空时，说明有子频道，父频道就是一个分组
                const parentIsActualChannel = parentItem && parentItem.path;
                const navItem: NavigationItem = {
                    id: fullRoutePath,
                    path: fullRoutePath,
                    channelPath: parentIsActualChannel ? parentItem.channelPath : fullRoutePath,
                    title: getDocTitle(entryFile && entryFile.meta.title, dirname),
                    subtitle: entryFile && entryFile.meta.subtitle,
                    description: entryFile && entryFile.meta.description,
                    hidden: entryFile && entryFile.meta.hidden,
                    items: [],
                    order: entryFile && toolkit.utils.isNumber(entryFile.meta.order) ? entryFile.meta.order : Number.MAX_SAFE_INTEGER,
                };
                const firstDocIndex = docItems.length;
                navItem.items = await this.buildLocalNavItems(absDocPath, docItems, navItem, excludeDirs);
                const entryRewrite = entryFile ? this.getRewrite(entryFile) : undefined;
                if (entryRewrite === '') {
                    throw new ValidationError(
                        `rewrites["${getRewriteSource(this.docgeni, entryFile.path)}"] cannot rewrite a directory entry to the root route`,
                    );
                }
                if (entryRewrite !== undefined) {
                    this.applyDirectoryRewrite(navItem, docItems.slice(firstDocIndex), entryRewrite, !parentIsActualChannel);
                    this.rewrittenContainers.set(navItem, getRewriteSource(this.docgeni, entryFile.path));
                }
                // hide it when hidden is true
                if (!navItem.hidden) {
                    items.push(navItem);
                }
                continue;
            }
            if (path.extname(absDocPath) !== '.md') {
                continue;
            }
            const docFile = this.docgeni.docsBuilder.getDoc(absDocPath);
            if (!docFile) {
                throw new Error(`Can't find doc file for ${absDocPath}`);
            }
            const isEntry = isEntryDoc(docFile.name);
            if (isEntry && !parentItem && isHomepageConfigured(docFile.meta)) {
                if (this.getRewrite(docFile) !== undefined) {
                    throw new ValidationError(
                        `rewrites["${getRewriteSource(this.docgeni, docFile.path)}"] cannot rewrite the configured homepage`,
                    );
                }
                continue;
            }
            if (isEntry && toolkit.utils.isEmpty(docFile.output)) {
                continue;
            }

            const docItem = this.buildLocalDocItem(docFile, parentItem);
            // hide it when hidden is true
            if (!docItem.hidden) {
                items.push(docItem);
                docItems.push(docItem);
            }
        }

        return ascendingSortByOrder(items);
    }

    private buildLocalDocItem(docFile: DocSourceFile, parentItem?: NavigationItem): NavigationItem {
        const isEntry = isEntryDoc(docFile.name);
        const currentPath = this.getCurrentRoutePath(isEntry ? '' : toolkit.strings.paramCase(docFile.name), docFile);
        const rewrite = this.getRewrite(docFile);
        const fullRoutePath = rewrite ?? this.getFullRoutePath(currentPath, parentItem, isEntry);

        const docItem: NavigationItem = {
            id: docFile.name,
            path: fullRoutePath,
            channelPath: parentItem ? parentItem.channelPath : '',
            title: getDocTitle(docFile.meta.title, docFile.name),
            subtitle: docFile.meta.subtitle,
            description: docFile.meta.description,
            order: toolkit.utils.isNumber(docFile.meta.order) ? docFile.meta.order : Number.MAX_SAFE_INTEGER,
            hidden: docFile.meta.hidden,
            toc: toolkit.utils.isUndefinedOrNull(docFile.meta.toc)
                ? (this.docgeni.config.themeConfig?.toc ?? this.docgeni.config.toc)
                : docFile.meta.toc,
            tocLevels: docFile.meta.tocLevels,
            prev: docFile.meta.prev,
            next: docFile.meta.next,
            headings: docFile.headings,
        };
        docItem.contentPath = docFile.getRelativeOutputPath();
        docItem.originPath = docFile.relative;
        if (docFile.lastUpdatedTime !== undefined) {
            docItem.lastUpdatedTime = docFile.lastUpdatedTime;
        }
        const contributors = createDocContributors(this.docgeni.config.repoUrl, docFile.contributors);
        if (contributors?.length) {
            docItem.contributors = contributors;
        }
        const editLink = createEditLink(this.docgeni.config.repoUrl, docFile.relative, this.docgeni.config.editBranch);
        if (editLink) {
            docItem.editLink = editLink;
        }
        return docItem;
    }

    private getRewrite(docFile: DocSourceFile): string | undefined {
        if (!this.rewrites.size) {
            return undefined;
        }
        return this.rewrites.get(getRewriteSource(this.docgeni, docFile.path));
    }

    /**
     * Point a directory's nav item at its rewritten entry page. Children keep their original routes.
     */
    private applyDirectoryRewrite(navItem: NavigationItem, docs: DocItem[], rewrite: string, isChannelRoot: boolean) {
        const previousPath = navItem.path;
        navItem.path = rewrite;
        navItem.id = rewrite;
        if (!isChannelRoot || !previousPath) {
            return;
        }
        navItem.channelPath = rewrite;
        const updateItems = (items: NavigationItem[] | undefined) => {
            (items || []).forEach((item) => {
                if (item && item.channelPath === previousPath) {
                    item.channelPath = rewrite;
                }
                updateItems(item?.items as NavigationItem[]);
            });
        };
        updateItems(navItem.items as NavigationItem[]);
        docs.forEach((doc) => {
            if (doc.channelPath === previousPath) {
                doc.channelPath = rewrite;
            }
        });
    }

    private resolveHomeMeta(dirPath: string, parentItem?: NavigationItem): HomeDocMeta | undefined {
        if (parentItem) {
            return undefined;
        }
        const entryFile = this.tryGetEntryFile(dirPath);
        if (!entryFile || !isEntryDoc(entryFile.name) || !isHomepageConfigured(entryFile.meta)) {
            return undefined;
        }
        const homeMeta = entryFile.meta;
        homeMeta.contentPath = entryFile.getRelativeOutputPath();
        return homeMeta;
    }

    private tryGetEntryFile(dirPath: string) {
        const fullPath = DOCS_ENTRY_FILE_NAMES.map((name) => {
            return toolkit.path.resolve(dirPath, `${name}.md`);
        }).find((path) => {
            return this.docgeni.docsBuilder.getDoc(path);
        });
        if (fullPath) {
            return this.docgeni.docsBuilder.getDoc(fullPath);
        } else {
            return undefined;
        }
    }

    private getFullRoutePath(currentPath: string, parentNav?: NavigationItem, isEntry?: boolean): string {
        if (parentNav && parentNav.path) {
            if (isEntry && currentPath === parentNav.path) {
                return '';
            }
            if (!currentPath || isEntry) {
                return parentNav.path;
            } else {
                return `${parentNav.path}/${currentPath.toLowerCase()}`;
            }
        } else {
            return currentPath;
        }
    }

    private getCurrentRoutePath(dirname: string, file?: DocSourceFile) {
        let currentPath = dirname;
        if (file && !toolkit.utils.isUndefinedOrNull(file.meta.path)) {
            currentPath = file.meta.path;
        }
        return currentPath;
    }

    private async getLocaleDocsPath(locale: Locale) {
        const isDefaultLocale = locale.key === this.config.defaultLocale;
        if (isDefaultLocale) {
            const dir = toolkit.path.resolve(this.docgeni.paths.absDocsPath, locale.key);
            if (await this.docgeni.host.pathExists(dir)) {
                return dir;
            }
        }
        return isDefaultLocale ? this.docgeni.paths.absDocsPath : toolkit.path.resolve(this.docgeni.paths.absDocsPath, locale.key);
    }
}
