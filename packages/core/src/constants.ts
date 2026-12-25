export const SITE_ASSETS_RELATIVE_PATH = 'src/assets';
export const ASSETS_CONTENT_RELATIVE_PATH = `${SITE_ASSETS_RELATIVE_PATH}/content`;
export const ASSETS_EXAMPLES_SOURCE_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/examples-source`;
export const ASSETS_EXAMPLES_SOURCE_BUNDLE_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/examples-source-bundle`;
export const ASSETS_EXAMPLES_HIGHLIGHTED_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/examples-highlighted`;
export const ASSETS_OVERVIEWS_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/overviews`;
export const ASSETS_API_DOCS_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/api-docs`;
export const ASSETS_DOCS_RELATIVE_PATH = `${ASSETS_CONTENT_RELATIVE_PATH}/docs`;

export const DEFAULT_COMPONENT_DOC_DIR = 'doc';
export const DEFAULT_COMPONENT_API_DIR = 'api';
export const DEFAULT_COMPONENT_EXAMPLES_DIR = 'examples';
export const DEFAULT_LABEL_CONFIG = {
    new: { text: 'New', color: '#73D897' },
    deprecated: { text: 'Deprecated', color: '#AAAAAA' },
    experimental: { text: 'Experimental', color: '#F6C659' },
};

export const EXAMPLE_META_FILE_NAME = 'index.md';

/** CommonJS modules pulled in by @docgeni/template search (docsearch.js). */
export const BUILTIN_ALLOWED_COMMONJS_DEPENDENCIES = [
    'docsearch.js',
    'to-factory',
    'hogan.js',
    'algoliasearch/lite',
    'autocomplete.js',
    'autocomplete.js/zepto',
];
