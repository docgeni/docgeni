/**
 * 用户可以配置的 Library 属性
 */
export interface DocgeniLibrary {
    name: string;
    abbrName?: string;
    rootDir: string;
    /**
     * Optional prebuilt library output directory (for example `dist/alib`).
     * When set, the generated site resolves this package from the prebuilt output instead of compiling library sources.
     * Defaults to compiling from `rootDir` source.
     */
    prebuiltDir?: string;
    /**
     * default is `tsconfig.lib.json`
     */
    tsConfig?: string;
    apiMode?: 'compatible' | 'manual' | 'automatic';
    categories?: {
        id?: string;
        title: string;
        locales?: {
            [key: string]: {
                title: string;
            };
        };
    }[];
    include?: string | string[];
    exclude?: string | string[];
    docDir?: string;
    apiDir?: string;
    examplesDir?: string;
    labels?: { [id: string]: { text: string; color: string } } | { id: string; text: string; color: string }[];
}
