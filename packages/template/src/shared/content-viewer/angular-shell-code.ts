const SHELL_LANGUAGES = new Set(['bash', 'shell', 'sh', 'zsh']);
const FLAG_PATTERN = /(^|[\s])(-{1,2}[A-Za-z][\w-]*)(?=$|[\s=])/g;

export function decorateAngularShellCode(root: HTMLElement): void {
    Array.from(root.querySelectorAll('pre')).forEach((pre) => {
        const language = languageOf(pre);
        if (!language || !SHELL_LANGUAGES.has(language)) {
            return;
        }

        pre.classList.add('dg-shell');
        const code = pre.querySelector('code');
        if (!code || code.hasAttribute('data-dg-shell')) {
            return;
        }

        const host = prismHost(code);
        wrapShellLines(host);
        let continued = false;
        Array.from(host.querySelectorAll<HTMLElement>('.dg-code-line')).forEach((line) => {
            continued = decorateShellLine(line, continued);
        });
        code.setAttribute('data-dg-shell', '');
    });
}

function languageOf(pre: HTMLElement): string | null {
    const languageClass = Array.from(pre.classList).find((name) => name.startsWith('language-'));
    return languageClass ? languageClass.slice('language-'.length) : null;
}

function prismHost(code: HTMLElement): HTMLElement {
    const host = Array.from(code.children).find((child) => (child as HTMLElement).tagName === 'DIV');
    return (host as HTMLElement) ?? code;
}

function wrapShellLines(host: HTMLElement): void {
    if (Array.from(host.children).some((child) => (child as HTMLElement).classList?.contains('dg-code-line'))) {
        return;
    }

    const lines = host.innerHTML.split('\n');
    host.innerHTML = lines.map((line) => `<span class="dg-code-line">${line}</span>`).join('\n');
}

function decorateShellLine(line: HTMLElement, continued: boolean): boolean {
    const text = line.textContent ?? '';
    const trimmed = text.trim();
    if (!trimmed) {
        return false;
    }

    if (shouldShowShellPrompt(trimmed, continued)) {
        line.classList.add('dg-shell-prompt');
    }

    if (trimmed.startsWith('#')) {
        return false;
    }

    const commandLine = continued || trimmed.startsWith('$') || shouldShowShellPrompt(trimmed, false);
    if (!commandLine) {
        return false;
    }

    markShellCommand(line);
    markShellFlags(line);
    return trimmed.endsWith('\\');
}

function shouldShowShellPrompt(trimmed: string, continued: boolean): boolean {
    if (trimmed.startsWith('#') || trimmed.startsWith('$')) {
        return false;
    }
    if (continued) {
        return true;
    }
    return /^[A-Za-z_./~-]/.test(trimmed);
}

function markShellCommand(line: HTMLElement): void {
    const textNodes = collectTextNodes(line);

    for (const node of textNodes) {
        const value = node.nodeValue ?? '';
        const match = value.match(/^(\s*)(?:\$\s+)?(\S+)/);
        if (!match) {
            continue;
        }
        if (match[2] === '$') {
            continue;
        }

        const word = match[2];
        if (word.startsWith('-')) {
            return;
        }

        const token = closestToken(node, line);
        if (token) {
            token.classList.add('dg-shell-command');
            return;
        }

        const start = value.indexOf(word, match[1].length);
        const command = line.ownerDocument.createElement('span');
        command.className = 'dg-shell-command';
        command.textContent = word;

        const fragment = line.ownerDocument.createDocumentFragment();
        if (start > 0) {
            fragment.appendChild(line.ownerDocument.createTextNode(value.slice(0, start)));
        }
        fragment.appendChild(command);
        if (start + word.length < value.length) {
            fragment.appendChild(line.ownerDocument.createTextNode(value.slice(start + word.length)));
        }
        node.parentNode?.replaceChild(fragment, node);
        return;
    }
}

function markShellFlags(line: HTMLElement): void {
    collectTextNodes(line).forEach((textNode) => {
        if (closestMatch(textNode, line, '.dg-shell-command, .token')) {
            return;
        }

        const value = textNode.nodeValue ?? '';
        FLAG_PATTERN.lastIndex = 0;
        if (!FLAG_PATTERN.test(value)) {
            return;
        }

        FLAG_PATTERN.lastIndex = 0;
        const fragment = line.ownerDocument.createDocumentFragment();
        let cursor = 0;
        let match = FLAG_PATTERN.exec(value);
        while (match) {
            const flagStart = match.index + match[1].length;
            if (flagStart > cursor) {
                fragment.appendChild(line.ownerDocument.createTextNode(value.slice(cursor, flagStart)));
            }
            const flag = line.ownerDocument.createElement('span');
            flag.className = 'dg-shell-flag';
            flag.textContent = match[2];
            fragment.appendChild(flag);
            cursor = flagStart + match[2].length;
            match = FLAG_PATTERN.exec(value);
        }
        if (cursor < value.length) {
            fragment.appendChild(line.ownerDocument.createTextNode(value.slice(cursor)));
        }
        textNode.parentNode?.replaceChild(fragment, textNode);
    });
}

function collectTextNodes(root: Node): Text[] {
    const nodes: Text[] = [];
    const visit = (node: Node) => {
        Array.from(node.childNodes).forEach((child) => {
            if (child.nodeType === 3) {
                nodes.push(child as Text);
                return;
            }
            visit(child);
        });
    };
    visit(root);
    return nodes;
}

function closestToken(node: Node, boundary: HTMLElement): HTMLElement | null {
    return closestMatch(node, boundary, '.token');
}

function closestMatch(node: Node, boundary: HTMLElement, selector: string): HTMLElement | null {
    let current: Node | null = node.parentNode;
    while (current && current !== boundary) {
        if (current.nodeType === 1 && (current as HTMLElement).matches?.(selector)) {
            return current as HTMLElement;
        }
        current = current.parentNode;
    }
    return null;
}
