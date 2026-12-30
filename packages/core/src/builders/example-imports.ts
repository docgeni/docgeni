import { ts } from '@docgeni/ngdoc';
import { toolkit } from '@docgeni/toolkit';

/**
 * Build a TypeScript module specifier that points from one file to another.
 * `.ts` extensions are stripped to match Angular/TypeScript import conventions.
 */
function getDirname(filePath: string): string {
    const normalized = toolkit.path.normalize(filePath).replace(/\\/g, '/');
    const index = normalized.lastIndexOf('/');
    if (index < 0) {
        return '.';
    }
    return index === 0 ? '/' : normalized.slice(0, index);
}

export function toRelativeModuleSpecifier(fromFileAbsPath: string, targetAbsPath: string): string {
    const fromDir = getDirname(fromFileAbsPath);
    let relativePath = String(toolkit.path.normalize(toolkit.path.relative(fromDir, targetAbsPath))).replace(/\\/g, '/');
    if (relativePath.endsWith('.ts')) {
        relativePath = relativePath.slice(0, -3);
    }
    if (!relativePath.startsWith('.')) {
        relativePath = `./${relativePath}`;
    }
    return relativePath;
}

/**
 * Rewrite relative import/export/dynamic-import specifiers in an examples module so it can live in
 * the generated site while still resolving files from the original examples directory.
 */
export function rewriteRelativeImportSpecifiers(sourceText: string, originalFilePath: string, destFilePath: string): string {
    const sourceFile = ts.createSourceFile(originalFilePath, sourceText, ts.ScriptTarget.Latest, true);
    const originalDir = getDirname(originalFilePath);
    const replacements: { start: number; end: number; text: string }[] = [];
    const addReplacement = (literal: ts.StringLiteralLike) => {
        const specifier = literal.text;
        if (!specifier.startsWith('.')) {
            return;
        }
        const targetPath = toolkit.path.resolve(originalDir, specifier);
        const nextSpecifier = toRelativeModuleSpecifier(destFilePath, targetPath);
        replacements.push({
            start: literal.getStart(sourceFile) + 1,
            end: literal.getEnd() - 1,
            text: nextSpecifier,
        });
    };
    const visit = (node: ts.Node) => {
        if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
        ) {
            addReplacement(node.moduleSpecifier);
        } else if (
            ts.isCallExpression(node) &&
            node.arguments.length === 1 &&
            ts.isStringLiteral(node.arguments[0]) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
        ) {
            addReplacement(node.arguments[0] as ts.StringLiteral);
        }
        ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    if (replacements.length === 0) {
        return sourceText;
    }
    let result = sourceText;
    replacements
        .sort((a, b) => b.start - a.start)
        .forEach((replacement) => {
            result = `${result.slice(0, replacement.start)}${replacement.text}${result.slice(replacement.end)}`;
        });
    return result;
}

/**
 * Filter an examples `module.ts` source so imports/declarations of excluded examples are removed
 * while keeping custom modules, providers and library imports used by the selected examples.
 */
export function filterExamplesModuleSource(
    sourceText: string,
    originalFilePath: string,
    destFilePath: string,
    absExamplesPath: string,
    excludedExampleNames: string[],
): string {
    if (!excludedExampleNames.length) {
        return rewriteRelativeImportSpecifiers(sourceText, originalFilePath, destFilePath);
    }
    const sourceFile = ts.createSourceFile(originalFilePath, sourceText, ts.ScriptTarget.Latest, true);
    const originalDir = getDirname(originalFilePath);
    const excludedDirs = excludedExampleNames.map((name) => toolkit.path.normalize(toolkit.path.resolve(absExamplesPath, name)));
    const isExcludedSpecifier = (specifier: string) => {
        if (!specifier.startsWith('.')) {
            return false;
        }
        const target = toolkit.path.normalize(toolkit.path.resolve(originalDir, specifier));
        return excludedDirs.some((dir) => target === dir || target.startsWith(`${dir}/`));
    };
    const excludedIdentifiers = new Set<string>();
    const collectImportNames = (node: ts.ImportDeclaration) => {
        const clause = node.importClause;
        if (!clause) {
            return;
        }
        if (clause.name) {
            excludedIdentifiers.add(clause.name.text);
        }
        if (clause.namedBindings) {
            if (ts.isNamespaceImport(clause.namedBindings)) {
                excludedIdentifiers.add(clause.namedBindings.name.text);
            } else if (ts.isNamedImports(clause.namedBindings)) {
                clause.namedBindings.elements.forEach((element) => excludedIdentifiers.add(element.name.text));
            }
        }
    };
    sourceFile.forEachChild((node) => {
        if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && isExcludedSpecifier(node.moduleSpecifier.text)) {
            collectImportNames(node);
        }
    });
    if (!excludedIdentifiers.size) {
        return rewriteRelativeImportSpecifiers(sourceText, originalFilePath, destFilePath);
    }
    const isExcludedExpression = (expression: ts.Expression) => {
        const text = expression.getText(sourceFile).trim();
        if (excludedIdentifiers.has(text)) {
            return true;
        }
        const rootIdentifier = text.split(/[.(\[]/)[0];
        return excludedIdentifiers.has(rootIdentifier);
    };
    const transformer: ts.TransformerFactory<ts.SourceFile> = (context) => {
        const visit: ts.Visitor = (node) => {
            if (
                ts.isImportDeclaration(node) &&
                ts.isStringLiteral(node.moduleSpecifier) &&
                isExcludedSpecifier(node.moduleSpecifier.text)
            ) {
                return undefined;
            }
            if (
                ts.isArrayLiteralExpression(node) &&
                node.elements.some((element) => ts.isExpression(element) && isExcludedExpression(element))
            ) {
                const elements = node.elements.filter((element) => !ts.isExpression(element) || !isExcludedExpression(element));
                return ts.factory.updateArrayLiteralExpression(node, ts.factory.createNodeArray(elements as ts.Expression[]));
            }
            return ts.visitEachChild(node, visit, context);
        };
        return (source) => ts.visitNode(source, visit) as ts.SourceFile;
    };
    const result = ts.transform(sourceFile, [transformer]);
    const transformed = result.transformed[0];
    const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });
    const printed = printer.printFile(transformed);
    result.dispose();
    return rewriteRelativeImportSpecifiers(printed, originalFilePath, destFilePath);
}
