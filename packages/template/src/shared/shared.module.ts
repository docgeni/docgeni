import { IsComponentDocPipe } from './pipes/nav.pipe';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Sidebar } from './sidebar/sidebar.component';
import { Navbar } from './navbar/navbar.component';
import { NavbarNav } from './navbar/navbar-nav.component';
import { Footer } from './footer/footer.component';
import { ExampleViewer } from './example-viewer/example-viewer.component';
import { Icon } from './icon/icon.component';
import { ContentViewer } from './content-viewer/content-viewer.component';
import { DocHeader } from './doc-header/doc-header.component';
import { Label } from './label/label.component';
import { TableOfContents } from './toc/toc.component';
import { AssetsContentPathPipe } from './pipes/assets-content-path.pipe';
import { CopierService } from './copier/copier.service';
import { IsModeFullPipe, IsModeLitePipe } from './pipes/mode.pipe';
import { LocalesSelector } from './locales-selector/locales-selector.component';
import { Logo } from './logo/logo.component';
import { TranslatePipe } from './pipes/translate.pipe';
import { HeroActionClassPipe } from './pipes/hero.pipe';
import { DocMeta } from './doc-meta/doc-meta.component';
import { Copy } from './copy/copy.component';
import { SourceCode } from './source-code/source-code.component';
import { ExampleRenderer } from './example-renderer/example-renderer.component';
import { DocPagesLinks } from './doc-pages-links/doc-pages-links.component';
import { Search } from './search/search.component';
import { HighlightPipe } from './pipes/highlight.pipe';
import { IsNgContentChildKindPipe } from './pipes/ng-kind.pipe';
import { PropertyNamePipe } from './pipes/property-name.pipe';
import { ThemesSelector } from './themes-selector/themes-selector.component';
import { DropdownDirective } from './dropdown/dropdown.directive';
import { DropdownMenu } from './dropdown/dropdown-menu.component';

const COMPONENTS = [
    Navbar,
    NavbarNav,
    Footer,
    Sidebar,
    ExampleViewer,
    ExampleRenderer,
    Icon,
    DocHeader,
    ContentViewer,
    SourceCode,
    Label,
    LocalesSelector,
    ThemesSelector,
    DropdownMenu,
    AssetsContentPathPipe,
    Logo,
    Copy,
    IsComponentDocPipe,
    IsNgContentChildKindPipe,
    PropertyNamePipe,
    TranslatePipe,
    IsModeLitePipe,
    IsModeFullPipe,
    HeroActionClassPipe,
    DocMeta,
    DocPagesLinks,
    Search,
    HighlightPipe,
    DropdownDirective,
];
@NgModule({
    exports: [CommonModule, FormsModule, RouterModule, ...COMPONENTS, TableOfContents],
    imports: [CommonModule, FormsModule, RouterModule, TableOfContents, ...COMPONENTS],
    providers: [],
})
export class DocgeniSharedModule {}

export {
    Navbar,
    Footer,
    Sidebar,
    ExampleViewer,
    ExampleRenderer,
    Icon,
    DocHeader,
    Label,
    ContentViewer,
    SourceCode,
    TableOfContents,
    CopierService,
    Copy,
    AssetsContentPathPipe,
    IsModeFullPipe,
    IsModeLitePipe,
    HighlightPipe,
};
