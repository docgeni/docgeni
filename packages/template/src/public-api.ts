/*
 * Public API Surface of @docgeni/template
 */

// Module & Bootstrap
export { DocgeniTemplateModule } from './module';
export { DOCGENI_INITIALIZER_PROVIDERS } from './initializer';
export { CONFIG_TOKEN } from './services/global-context';
export { Layout, Root } from './pages/root/root.component';

// Built-in Components Extensibility
export { DocgeniBuiltInComponent, type BuiltInComponentDef } from './built-in/built-in-component';
export { addBuiltInComponents } from './built-in/built-in-components';

// Theme System
export { defineTheme, type DocgeniThemeDefinition, type DocgeniThemeOutletName, type DocgeniThemeOutlets } from './theme/theme';
export { ThemeOutlet } from './theme/theme-outlet.component';
export { ThemeTemplateDef, type DocgeniThemeTemplateName } from './theme/theme-template-def';

// Public Components
export { Navbar } from './shared/navbar/navbar.component';
export { Sidebar } from './shared/sidebar/sidebar.component';
export { Footer } from './shared/footer/footer.component';
export { Logo } from './shared/logo/logo.component';
export { Search } from './shared/search/search.component';
export { LocalesSelector } from './shared/locales-selector/locales-selector.component';
export { AppearanceSwitcher } from './shared/appearance-switcher/appearance-switcher.component';
export { ContentViewer } from './shared/content-viewer/content-viewer.component';
export { TableOfContents } from './shared/toc/toc.component';
export { DocHeader } from './shared/doc-header/doc-header.component';
export { DocMeta } from './shared/doc-meta/doc-meta.component';
export { DocPagesLinks } from './shared/doc-pages-links/doc-pages-links.component';
export { Home } from './pages/home/home.component';
export { DocPage } from './pages/doc-viewer/doc-page.component';
export { ComponentPage } from './pages/component-page/component-page.component';
export { NotFound } from './pages/not-found/not-found.component';
export { TranslatePipe } from './shared/pipes/translate.pipe';

// Public Services & Classes
export { injectViewContext, type DocgeniDocPages, type DocgeniViewContext } from './services/view-context';
export type { TocLink } from './services/toc.service';
export { ExampleLoader, type ExampleLoadResult } from './services/example-loader';

// Public Enums & Types
export {
    DocgeniAppearance,
    type DocgeniAlgoliaConfig,
    type DocgeniBuildAsset,
    type DocgeniBuildBudget,
    type DocgeniBuildBudgets,
    type DocgeniBuildConfig,
    type DocgeniBuildHook,
    type DocgeniBuildHookContext,
    type DocgeniBuildHooks,
    type DocgeniBuiltinTheme,
    type DocgeniConfig,
    type DocgeniLayout,
    type DocgeniMode,
    type DocgeniNavItem,
    type DocgeniRenderMode,
    type DocgeniSearchConfig,
    type DocgeniSearchProvider,
    type DocgeniSiteConfig,
    type DocgeniSitemapConfig,
    type DocgeniSocialLink,
    type DocgeniSocialLinkCustomIcon,
    type DocgeniSocialLinkIcon,
    type DocgeniThemeConfig,
    type DocgeniThemeNavbarConfig,
    type DocgeniThemeNavbarObjectConfig,
    type DocgeniThemeSpecifier,
    type HeroAction,
    type HomeDocMeta,
    type ResolvedDocgeniThemeConfig,
} from './interfaces/config';
export type {
    CategoryItem,
    ChannelItem,
    ComponentDocItem,
    DocContributor,
    DocItem,
    DocItemToc,
    DocPageLinkConfig,
    DocPageLinkOverride,
    NavigationItem,
} from './interfaces/navigation-item';
export type { DocgeniTocLevels, HeadingLink } from './interfaces/toc';
export type { Locale } from './interfaces/locale';
export type { DocgeniLibrary } from './interfaces/library';
export type { ExampleSourceFile, LiveExample } from './interfaces/example';
export type { NgModuleInfo } from './interfaces/module';
export type { ApiDeclaration, MethodDeclaration, PropertyDeclaration, PropertyType } from './interfaces/api-declaration';
export type { SearchIndex, SearchIndexEntry, SearchIndexEntryKind } from './interfaces/search-index';

// Internal (used by Docgeni generated site code)
/** @internal */
export { BUILTIN_THEMES as ɵBUILTIN_THEMES, provideDocgeniTheme as ɵprovideDocgeniTheme } from './theme/theme';
