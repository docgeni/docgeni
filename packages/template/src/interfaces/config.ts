import { Marked } from 'marked';
import { DocgeniLibrary } from './library';
import { Locale } from './locale';
import { DocItemToc } from './navigation-item';
import { DocgeniTocLevels } from './toc';

export interface HeroAction {
    text: string;
    link: string;
    btnType?: string;
    btnShape?: 'round' | 'square';
}

export interface HomeDocMeta {
    title: string;
    /** Page-level description for SEO meta tags; falls back to the site description **/
    description?: string;
    hero: {
        title: string;
        description: string;
        banner: string | string[];
        actions: HeroAction[];
        backgroundColor?: string;
    };
    features: {
        icon: string;
        title: string;
        description: string;
    }[];
    contentPath: string;
}

export type DocgeniMode = 'full' | 'lite';

export type DocgeniBuiltinTheme = 'default' | 'angular' | 'vue' | 'react' | 'ai';

export type DocgeniThemeSpecifier = DocgeniBuiltinTheme | (string & {});

export type DocgeniLayout = 'sidebar' | 'site';

export interface DocgeniThemeNavbarObjectConfig {
    /** Show first-level items in the top navbar. `false` keeps them as sidebar categories. **/
    nav?: boolean;
    /** Show search, locale, appearance and repo actions in the navbar. Default true. **/
    actions?: boolean;
}

export type DocgeniThemeNavbarConfig = boolean | DocgeniThemeNavbarObjectConfig;

export interface DocgeniSocialLinkCustomIcon {
    /** Custom SVG markup used as the social icon **/
    svg: string;
}

export type DocgeniSocialLinkIcon = string | DocgeniSocialLinkCustomIcon;

export interface DocgeniSocialLink {
    /** Built-in icon name or `{ svg }` custom icon **/
    icon: DocgeniSocialLinkIcon;
    /** External link URL **/
    link: string;
    /** Accessible name; defaults to the icon name **/
    ariaLabel?: string;
}

export interface DocgeniThemeConfig {
    /** `sidebar` is the left-right layout. `site` uses the top navbar shell. **/
    layout?: DocgeniLayout;
    /** Navbar visibility and sections. `false` hides both `nav` and `actions`. **/
    navbar?: DocgeniThemeNavbarConfig;
    /** Default toc placement. Page front matter can override it. **/
    toc?: DocItemToc;
    /** Default toc heading level range, for example `[2, 4]`. Page front matter can override it. **/
    tocLevels?: DocgeniTocLevels;
    /** Footer HTML. **/
    footer?: string;
    /** Search config. **/
    search?: DocgeniSearchConfig;
    /** Social icon links rendered on the right side of the navbar **/
    socialLinks?: DocgeniSocialLink[];
}

export interface ResolvedDocgeniThemeConfig {
    layout: DocgeniLayout;
    navbar: {
        nav: boolean;
        actions: boolean;
    };
    toc: DocItemToc;
    tocLevels?: DocgeniTocLevels;
    footer?: string;
    search: {
        disable: boolean;
        provider: DocgeniSearchProvider;
    };
    socialLinks?: DocgeniSocialLink[];
}

export type DocgeniRenderMode = 'csr' | 'ssg' | 'ssr';

export enum DocgeniAppearance {
    light = 'light',
    dark = 'dark',
    system = 'system',
}

export interface DocgeniNavItem {
    /** Title for nav item **/
    title: string;
    /** Route path for nav item. Optional for dropdown and group items. **/
    path?: string;
    /** Whether is external link. `http(s)://` and protocol-relative `//` URLs are detected automatically. **/
    isExternal?: boolean;
    /** Lib name for the library configured in lib or libs **/
    lib?: string;
    /** Bind this channel to an OpenAPI spec: true for a single openapi object, or the spec path **/
    openapi?: boolean | string;
    /** Dropdown children or one level of link groups (top-level nav -> group -> link) **/
    items?: DocgeniNavItem[];
    /** Locales **/
    locales?: {
        [key: string]: {
            title: string;
            subtitle?: string;
        };
    };
}

export interface DocgeniAlgoliaConfig {
    /** Algolia application id; defaults to DocSearch's legacy default when omitted */
    appId?: string;

    apiKey: string;

    indexName: string;
}

export type DocgeniSearchProvider = 'local' | 'algolia';

export interface DocgeniSearchConfig {
    /** Hide the search box when set to true, default is false */
    disable?: boolean;
    /** Search provider, default is local (falls back to algolia when algolia is configured without explicit provider) */
    provider?: DocgeniSearchProvider;
}

export interface DocgeniSitemapConfig {
    host?: string;
}

export type DocgeniOpenApiGroupBy = 'tag' | 'path';

export interface DocgeniOpenApiConfig {
    /** Path to the OpenAPI 3.x spec file (YAML or JSON), relative to the project root **/
    spec: string;
    /** Route path prefix for generated pages, default is 'openapi' **/
    path?: string;
    /** How operations are grouped in the left menu, default is 'tag' **/
    groupBy?: DocgeniOpenApiGroupBy;
    /** Title of the generated navigation channel, default is info.title of the spec **/
    title?: string;
    /** Whether operation pages show the table of contents, default is false **/
    toc?: boolean;
    /** Whether generated pages show servers, default is true **/
    servers?: boolean;
}

export interface DocgeniHtmlPageConfig {
    /** Source HTML file path relative to the repository root **/
    file: string;
    /** Route path of the page. Defaults to the source file name without its extension **/
    path?: string;
}

export interface DocgeniBuildAsset {
    /** Source path relative to the repository root **/
    input: string;
    /** Site URL path, for example assets/icons **/
    output: string;
    /** File glob, default is all files **/
    glob?: string;
    /** Files to exclude **/
    ignore?: string[];
}

export interface DocgeniBuildBudget {
    maximumWarning?: string;
    maximumError?: string;
}

export interface DocgeniBuildBudgets {
    initial?: DocgeniBuildBudget;
    anyComponentStyle?: DocgeniBuildBudget;
}

export type DocgeniStyleLanguage = 'css' | 'scss' | 'sass' | 'less';

export interface DocgeniBuildConfig {
    /** Extra static assets published by the generated site **/
    assets?: DocgeniBuildAsset[];
    /** Additional global stylesheets (.css, .scss, .sass, .less), relative to the repository root or npm package paths **/
    styles?: string[];
    /** Style preprocessor (Sass / Less) include paths relative to the repository root **/
    styleIncludePaths?: string[];
    /** Language used for inline component styles (`@Component({ styles: [...] })`) **/
    inlineStyleLanguage?: DocgeniStyleLanguage;
    /** Additional CommonJS dependencies appended to the built-in allowlist **/
    allowedCommonJsDependencies?: string[];
    /** Production bundle budgets of the generated site **/
    budgets?: DocgeniBuildBudgets;
}

export interface DocgeniConfig {
    /** Title of documentation, e.g: Docgeni **/
    title?: string;
    /** Description of documentation **/
    description?: string;
    /** Page title template. Supports `:title` and `:siteTitle` placeholders. Defaults to `:title - :siteTitle`; set to `false` to keep the page title unchanged **/
    titleTemplate?: string | false;
    /** Site URL used to build canonical and Open Graph URLs. Falls back to `sitemap.host` when omitted **/
    siteUrl?: string;
    /**
     * @deprecated Use `themeConfig.layout` and `themeConfig.navbar` instead.
     * Compatibility preset: `lite` maps to `layout: 'sidebar'` with `navbar: false`, `full` maps to `layout: 'site'` with `navbar: true`.
     **/
    mode?: DocgeniMode;
    /** Theme name ('default', 'angular', 'vue', 'react', 'ai'), local path, or npm package name **/
    theme?: DocgeniThemeSpecifier;
    /** Theme layout, navigation, toc, footer and search. Overrides the defaults derived from `mode`. **/
    themeConfig?: DocgeniThemeConfig;
    /** Base href of documentation, default is / **/
    baseHref?: string;
    /** Logo url*/
    logoUrl?: string;
    /** Public dir, default is .docgeni/public **/
    publicDir?: string;
    /** Repo url*/
    repoUrl?: string;
    /** Branch used to generate the edit link for documentation pages, default is 'master' **/
    editBranch?: string;
    /** Docs dir, default is 'docs' **/
    docsDir?: string;
    /** Site default dir .docgeni/site **/
    siteDir?: string;
    /** Site default dir .docgeni/components **/
    componentsDir?: string;
    /** Site output dir, default is dist/docgeni-site **/
    outputDir?: string;
    /** Angular demo site name in angular.json **/
    siteProjectName?: string;
    /** Angular libraries. Accepts one library or an array. **/
    lib?: DocgeniLibrary | DocgeniLibrary[];
    /** @deprecated Use lib. Kept for compatibility with earlier configs. **/
    libs?: DocgeniLibrary | DocgeniLibrary[];
    /** Navigations for menu and nav **/
    navs?: (DocgeniNavItem | null)[];
    /** Locales **/
    locales?: Locale[];
    /** Default locale **/
    defaultLocale?: string;
    /** Enable light, dark and system appearance switching. **/
    appearance?: boolean;
    /** @deprecated Use appearance. **/
    switchTheme?: boolean;
    /** @deprecated Use themeConfig.footer. **/
    footer?: string;
    /** algolia config */
    algolia?: DocgeniAlgoliaConfig;
    /** @deprecated Use themeConfig.toc. **/
    toc?: DocItemToc;
    /** @deprecated Use themeConfig.tocLevels. **/
    tocLevels?: DocgeniTocLevels;
    /** sitemap config */
    sitemap?: DocgeniSitemapConfig;
    /** OpenAPI 3.x docs. Accepts one spec or an array of specs. */
    openapi?: DocgeniOpenApiConfig | DocgeniOpenApiConfig[];
    /** Standalone HTML pages published with the generated site */
    htmlPages?: DocgeniHtmlPageConfig[];
    /** Progress */
    progress?: boolean;
    /** Site render mode, default is csr */
    renderMode?: DocgeniRenderMode;
    markdown?: DocgeniMarkdownOptions;
    /** Build options of the generated site **/
    build?: DocgeniBuildConfig;
    /**
     * Map Markdown source files to custom routes. Each key is a POSIX path relative to `docsDir` including `.md`
     * (and the locale directory for locale-scoped files). Each value is the target route without a locale prefix.
     * Takes precedence over the Front Matter `path`.
     **/
    rewrites?: Record<string, string>;
    /** Build lifecycle hooks. Only available in JavaScript or TypeScript config files **/
    hooks?: DocgeniBuildHooks;
}

export interface DocgeniBuildHookContext {
    /** Normalized Docgeni configuration **/
    config: DocgeniConfig;
    /** Absolute working directory **/
    cwd: string;
    /** Absolute Markdown docs directory **/
    docsDir: string;
    /** Absolute generated site directory **/
    siteDir: string;
    /** Absolute build output directory **/
    outputDir: string;
    /** Whether Docgeni is running in watch mode **/
    watch: boolean;
}

export type DocgeniBuildHook = (context: DocgeniBuildHookContext) => void | Promise<void>;

export interface DocgeniBuildHooks {
    /** Runs once after config validation and before output is cleared or compiled **/
    beforeBuild?: DocgeniBuildHook;
    /** Runs once after a full non-watch build, including the Angular site build, has finished **/
    afterBuild?: DocgeniBuildHook;
}

export interface DocgeniMarkdownImageOptions {
    /** Add native `loading="lazy"` to images rendered from Markdown, default is true **/
    lazyLoading?: boolean;
}

export interface DocgeniMarkdownOptions {
    config?: (marked: Marked) => void;
    /** Image rendering options **/
    image?: DocgeniMarkdownImageOptions;
    /** Show line numbers in Markdown code blocks, default is false **/
    lineNumbers?: boolean;
}

// For Angular Template
export interface DocgeniSiteConfig {
    /** Title of documentation, e.g: Docgeni **/
    title: string;
    /** Heading of documentation, e.g: Doc Generator, default is same as title **/
    heading?: string;
    /** Description of documentation **/
    description?: string;
    /** Page title template. Supports `:title` and `:siteTitle` placeholders. Defaults to `:title - :siteTitle`; set to `false` to keep the page title unchanged **/
    titleTemplate?: string | false;
    /** Site URL used to build canonical and Open Graph URLs **/
    siteUrl?: string;
    /**
     * @deprecated Use `themeConfig.layout` and `themeConfig.navbar` instead.
     * Compatibility preset: `lite` maps to `layout: 'sidebar'` with `navbar: false`, `full` maps to `layout: 'site'` with `navbar: true`.
     **/
    mode?: 'full' | 'lite';
    /** Theme name ('default', 'angular', 'vue', 'react', 'ai'), local path, or npm package name **/
    theme?: DocgeniThemeSpecifier;
    /** Resolved theme layout, navigation, toc, footer and search. **/
    themeConfig?: ResolvedDocgeniThemeConfig;
    /** Base href of documentation, default is / **/
    baseHref?: string;
    /** Heads of documentation*/
    heads?: [];
    /** Logo url*/
    logoUrl?: string;
    /** Repo url*/
    repoUrl?: string;
    /** Home meta **/
    homeMeta?: HomeDocMeta;
    /** Locales **/
    locales?: Locale[];
    /** Default locale **/
    defaultLocale?: string;
    /** Enable light, dark and system appearance switching. **/
    appearance?: boolean;
    /** @deprecated Use appearance. **/
    switchTheme?: boolean;
    /** Footer HTML. Prefer themeConfig.footer. **/
    footer?: string;
    /** Default toc placement. Prefer themeConfig.toc. **/
    toc?: DocItemToc;
    /** Default toc heading level range. Prefer themeConfig.tocLevels. **/
    tocLevels?: DocgeniTocLevels;
    /** algolia config */
    algolia?: DocgeniAlgoliaConfig;
    /** Site render mode, default is csr */
    renderMode?: DocgeniRenderMode;
}
