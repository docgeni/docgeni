import { DocgeniContext } from '../docgeni.interface';
import { CategoryItem, ChannelItem, ComponentDocItem, ExampleSourceFile, LiveExample, NavigationItem } from '../interfaces';
import { toolkit, debug } from '@docgeni/toolkit';
import { ascendingSortByOrder, getItemLocaleProperty } from '../utils';
import { Path } from '@angular-devkit/core';
import { LibraryComponentImpl } from './library-component';
import { Library, LibraryBuilder, LibraryComponent } from '../types';
import { FileEmitter } from './emitter';
import { NgDocParser, DefaultNgParserHost } from '@docgeni/ngdoc';
import fm from 'front-matter';
import { getOnlySelectorExample, matchOnlySelector, parseOnlySelectors } from './only-filter';

const NAMESPACE = 'library-builder';
export class LibraryBuilderImpl extends FileEmitter implements LibraryBuilder {
    private absLibPath: string;
    private localeCategoriesMap: Record<string, CategoryItem[]> = {};
    private componentsMap = new Map<string, LibraryComponent>();
    private ngDocParser: NgDocParser;
    public matchedOnlySelectors = new Set<string>();
    public excludedComponentNames = new Set<string>();
    private allLibNames: string[];

    constructor(
        private docgeni: DocgeniContext,
        public lib: Library,
    ) {
        super();
        this.absLibPath = toolkit.path.resolve(this.docgeni.paths.cwd, lib.rootDir);
        this.allLibNames = toolkit.utils
            .coerceArray(this.docgeni.config.libs || this.docgeni.config.lib || [])
            .map((item) => item?.name)
            .filter(Boolean);
        if (!this.allLibNames.includes(lib.name)) {
            this.allLibNames.push(lib.name);
        }
    }

    public get components(): Map<string, LibraryComponent> {
        return this.componentsMap;
    }

    public getNgDocParser() {
        return this.ngDocParser;
    }

    public async initialize(): Promise<void> {
        this.buildLocaleCategoriesMap(this.lib.categories);

        const includes = this.lib.include ? toolkit.utils.coerceArray(this.lib.include) : [];
        // include 没有任何值包含 rootDir
        if (includes.length === 0) {
            includes.push('');
        }
        const excludes = [...this.lib.exclude];
        for (const include of includes) {
            // 比如示例中的 common/zoo, 那么 common 文件夹不是一个组件，所以需要把 includes 都排除
            if (include === '' || include === './') {
                excludes.push(...includes);
            }
            const includeAbsPath = toolkit.path.resolve(this.absLibPath, include);
            const dirExists = await this.docgeni.host.pathExists(includeAbsPath);
            if (dirExists) {
                const subDirs = await this.docgeni.host.getDirs(includeAbsPath, { exclude: excludes });
                for (const dir of subDirs) {
                    const absComponentPath = toolkit.path.resolve(includeAbsPath, dir);
                    const selection = await this.resolveOnlySelection(dir, absComponentPath);
                    if (!selection.selected) {
                        this.excludedComponentNames.add(dir);
                        await this.collectExcludedComponentAliases(dir, absComponentPath);
                        continue;
                    }
                    const component = new LibraryComponentImpl(this.docgeni, this.lib, dir, absComponentPath);
                    if (selection.examples) {
                        component.setExampleFilter(selection.examples);
                    }
                    this.componentsMap.set(absComponentPath, component);
                }
            }
        }

        this.watch();
        await this.initializeNgDocParser();
    }

    private async resolveOnlySelection(
        componentName: string,
        absComponentPath: string,
    ): Promise<{ selected: boolean; examples?: string[] }> {
        const selectors = parseOnlySelectors(this.docgeni.only, this.allLibNames);
        if (!selectors.length) {
            return { selected: true };
        }
        let selected = false;
        let wholeComponent = false;
        const selectedExamples = new Set<string>();
        const exampleDirs = new Set<string>();
        for (const selector of selectors) {
            const matched = matchOnlySelector(selector, this.lib.name, componentName);
            if (matched === 'none') {
                continue;
            }
            if (matched === 'component') {
                selected = true;
                wholeComponent = true;
                this.matchedOnlySelectors.add(selector.raw);
                continue;
            }
            const example = getOnlySelectorExample(selector);
            if (!example) {
                continue;
            }
            if (exampleDirs.size === 0) {
                const absExamplesPath = toolkit.path.resolve(absComponentPath, this.lib.examplesDir);
                if (await this.docgeni.host.pathExists(absExamplesPath)) {
                    (await this.docgeni.host.getDirs(absExamplesPath)).forEach((dir) => exampleDirs.add(dir));
                }
            }
            if (exampleDirs.has(example)) {
                selected = true;
                selectedExamples.add(example);
                this.matchedOnlySelectors.add(selector.raw);
            }
        }
        if (!selected) {
            return { selected: false };
        }
        return {
            selected: true,
            examples: wholeComponent ? undefined : Array.from(selectedExamples),
        };
    }

    private async collectExcludedComponentAliases(componentName: string, absComponentPath: string) {
        const defaultLocale = this.docgeni.config.defaultLocale;
        if (!defaultLocale) {
            return;
        }
        const docPath = toolkit.path.resolve(toolkit.path.resolve(absComponentPath, this.lib.docDir), `${defaultLocale}.md`);
        if (!(await this.docgeni.host.pathExists(docPath))) {
            return;
        }
        try {
            const content = await this.docgeni.host.readFile(docPath);
            const { attributes } = fm<{ name?: string; path?: string }>(content);
            if (attributes.name?.trim()) {
                this.excludedComponentNames.add(attributes.name.trim());
            }
            if (attributes.path?.trim()) {
                this.excludedComponentNames.add(attributes.path.trim());
            }
        } catch {
            // Keep the component directory name as the route fallback.
        }
    }

    private async initializeNgDocParser() {
        if (this.lib.apiMode !== 'manual') {
            const tsConfigPath = this.docgeni.paths.getAbsPath(toolkit.path.resolve(this.lib.rootDir, this.lib.tsConfig!));
            debug(`[${this.lib.name}] apiMode is ${this.lib.apiMode}, tsConfigPath is ${tsConfigPath}`, NAMESPACE);
            if (await this.docgeni.host.exists(tsConfigPath)) {
                const absRootDir = this.docgeni.paths.getAbsPath(this.lib.rootDir);
                debug(`[${this.lib.name}] absRootDir is ${absRootDir}`, NAMESPACE);
                const parserHost = DefaultNgParserHost.create({
                    tsConfigPath: tsConfigPath,
                    watch: this.docgeni.watch,
                    rootDir: absRootDir,
                    watcher: (event, filename) => {
                        const changedComponents: LibraryComponent[] = [];
                        for (const [key, component] of this.components) {
                            if (filename.includes(key)) {
                                changedComponents.push(component);
                            }
                        }
                        if (changedComponents.length > 0) {
                            this.docgeni.compile({
                                libraryBuilder: this,
                                libraryComponents: changedComponents,
                                changes: [{ type: toolkit.fs.HostWatchEventType.Changed, path: filename as Path, time: new Date() }],
                            });
                        }
                    },
                });
                this.ngDocParser = this.lib.ngDocParser = NgDocParser.create({ ngParserHost: parserHost });
            } else {
                debug(`[${this.lib.name}] tsConfigPath is not exists`, NAMESPACE);
                throw new Error(`tsConfigPath [${tsConfigPath}] is not exists`);
            }
        }
    }

    public async build(components: LibraryComponent[] = Array.from(this.componentsMap.values())): Promise<void> {
        this.resetEmitted();
        this.docgeni.hooks.libraryBuild.call(this, components);
        for (const component of components) {
            await this.buildComponent(component);
        }
        this.docgeni.hooks.libraryBuildSucceed.call(this, components);
    }

    public async onEmit(): Promise<void> {
        for (const component of this.componentsMap.values()) {
            const componentEmitFiles = await component.emit();
            this.addEmitFiles(componentEmitFiles);
        }
    }

    public watch() {
        if (!this.docgeni.watch) {
            return;
        }
        const watchedDirs: string[] = [];
        const componentDirs = [];
        const dirToComponent: Record<string, LibraryComponent> = {};
        for (const [key, component] of this.components) {
            componentDirs.push(key);
            dirToComponent[key] = component;
            watchedDirs.push(component.absDocPath);
            watchedDirs.push(component.absApiPath);
            watchedDirs.push(component.absExamplesPath);
        }
        if (!watchedDirs.length) {
            return;
        }
        this.docgeni.host.watchAggregated(watchedDirs).subscribe(async (changes) => {
            const changeComponents = new Map<string, LibraryComponent>();
            changes.forEach((change) => {
                const componentDir = componentDirs.find((componentDir) => {
                    return change.path.startsWith(componentDir + '/');
                });
                if (componentDir && dirToComponent[componentDir]) {
                    changeComponents.set(componentDir, dirToComponent[componentDir]);
                }
            });
            if (changeComponents.size > 0) {
                this.docgeni.compile({
                    libraryBuilder: this,
                    libraryComponents: Array.from(changeComponents.values()),
                    changes: changes,
                });
            }
        });
    }

    public generateDocsAndNavsForLocale(locale: string, rootNavs: NavigationItem[]): ComponentDocItem[] {
        let channel: ChannelItem = rootNavs.find((nav) => {
            return nav.lib === this.lib.name;
        });
        const categories: CategoryItem[] = JSON.parse(JSON.stringify(this.localeCategoriesMap[locale]));
        if (channel) {
            channel.items = categories;
        } else {
            // can't find channel from navs in config, generate a channel
            channel = {
                id: this.lib.name,
                lib: this.lib.name,
                path: this.lib.name,
                title: toolkit.strings.titleCase(this.lib.name),
                items: categories,
            };
            // rootNavs.push(channel as NavigationItem);
        }
        const categoriesMap = toolkit.utils.keyBy(categories, 'id');
        const docItems: ComponentDocItem[] = [];
        for (const component of this.componentsMap.values()) {
            const docItem = component.getDocItem(locale);
            if (docItem && !docItem.hidden) {
                docItem.channelPath = channel.path;
                docItem.path = `${channel.path}/${this.getPagePath(docItem, channel.path)}`;
                if (categoriesMap[docItem.category]) {
                    categoriesMap[docItem.category].items.push(docItem);
                } else {
                    channel.items.push(docItem);
                }
                docItems.push(docItem);
            }
        }
        channel.items.forEach((category: CategoryItem) => {
            if (category.items) {
                category.items = ascendingSortByOrder(category.items);
            }
        });
        channel.items = ascendingSortByOrder(channel.items);
        return docItems;
    }

    /**
     * The doc item instance is cached in the component and reused by every navs build, so the channel
     * path must be joined only once, otherwise paths grow as `components/components/...` on rebuilds.
     */
    private getPagePath(docItem: ComponentDocItem, channelPath: string): string {
        const channelPrefix = `${channelPath}/`;
        return docItem.path?.startsWith(channelPrefix) ? docItem.path.slice(channelPrefix.length) : docItem.path;
    }

    private async buildComponent(component: LibraryComponent) {
        this.docgeni.hooks.componentBuild.call(component);
        await component.build();
        this.docgeni.hooks.componentBuildSucceed.call(component);
    }

    private buildLocaleCategoriesMap(categories: CategoryItem[]): void {
        const localeCategories: Record<string, CategoryItem[]> = {};
        this.docgeni.config.locales.forEach((locale) => {
            localeCategories[locale.key] = [];
        });

        categories.forEach((rawCategory) => {
            this.docgeni.config.locales.forEach((locale) => {
                const category: CategoryItem = {
                    id: rawCategory.id,
                    title: getItemLocaleProperty(rawCategory, locale.key, 'title'),
                    subtitle: getItemLocaleProperty(rawCategory, locale.key, 'subtitle'),
                    items: [],
                    order: 0,
                };
                localeCategories[locale.key].push(category);
            });
        });
        this.localeCategoriesMap = localeCategories;
    }
}
