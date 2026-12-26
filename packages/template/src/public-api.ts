/*
 * Public API Surface of @docgeni/template
 */

export { addBuiltInComponents, type BuiltInComponentDef, DocgeniBuiltInComponent } from './built-in';
export * from './built-in/index';
export * from './initializer';
export * from './interfaces/public-api';
export * from './module';
export * from './pages/pages.module';
export * from './pages/public-api';
export * from './routes';
export * from './services/public-api';
// It will warn Circular dependence when export from /services/public-api
export * from './services/router-reset.service';
export * from './shared/public-api';
export * from './shared/shared.module';
export * from './theme/theme';
export * from './theme/theme-outlets';
export * from './theme/theme-outlet.component';
