import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const HIGHLIGHT_CLASS = 'dg-word-highlight';

function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Escape plain text and wrap every keyword occurrence with the highlight span.
 * Keywords are split by whitespace so multi-term queries highlight each matched term.
 */
export function highlightText(keywords: string, text: string): string {
    const terms = (keywords || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        // Match longer terms first so "full text" wins over "text".
        .sort((a, b) => b.length - a.length);
    if (!terms.length || !text) {
        return escapeHtml(text || '');
    }
    const reg = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
    return text
        .split(reg)
        .map((chunk, index) => {
            if (!chunk) {
                return '';
            }
            const escaped = escapeHtml(chunk);
            // String.split with a capturing group puts matches at odd indexes.
            return index % 2 === 1 ? `<span class="${HIGHLIGHT_CLASS}">${escaped}</span>` : escaped;
        })
        .join('');
}

@Pipe({ name: 'highlight' })
export class HighlightPipe implements PipeTransform {
    private domSanitizer = inject(DomSanitizer);

    highlightTitle(keywords: string, title: string) {
        return highlightText(keywords, title);
    }

    transform(keywords: string, title: string) {
        keywords = (keywords || '').trim();
        if (keywords && title) {
            return this.domSanitizer.bypassSecurityTrustHtml(highlightText(keywords, title));
        } else {
            return title;
        }
    }
}
