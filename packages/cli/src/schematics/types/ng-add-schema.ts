import { DocgeniBuiltinTheme, DocgeniLayout } from '@docgeni/core';

export interface NgAddSchema {
    theme?: DocgeniBuiltinTheme;
    layout?: DocgeniLayout;
    docsDir: string;
}
