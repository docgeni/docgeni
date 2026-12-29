const PINNED_CLASS = 'dg-openapi-operation-aside-pinned';
const NARROW_QUERY = '(max-width: 992px)';
const BOTTOM_GAP = 16;
const MIN_PINNED_SPACE = 48;

function findScrollParent(element: HTMLElement): HTMLElement | null {
    const container = element.closest('.dg-scroll-container');
    return container instanceof HTMLElement ? container : null;
}

function readScrollRect(scrollParent: HTMLElement | null): { top: number; bottom: number } {
    if (scrollParent) {
        const rect = scrollParent.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom };
    }
    return { top: 0, bottom: window.innerHeight };
}

function setStyle(element: HTMLElement, property: string, value: string) {
    if (element.style.getPropertyValue(property) !== value) {
        element.style.setProperty(property, value);
    }
}

function clearPinnedStyles(aside: HTMLElement, layout: HTMLElement) {
    aside.classList.remove(PINNED_CLASS);
    aside.style.removeProperty('top');
    aside.style.removeProperty('left');
    aside.style.removeProperty('width');
    aside.style.removeProperty('max-height');
    layout.style.removeProperty('min-height');
}

/**
 * Keep the OpenAPI operation aside pinned while the page scrolls, including at the
 * bottom, so its top offset stays visible and switching Schema/Example does not
 * shift the right column.
 */
export function bindOpenApiOperationAside(root: HTMLElement): () => void {
    if (typeof window === 'undefined') {
        return () => undefined;
    }

    const layout = root.querySelector('.dg-openapi-layout-left-right .dg-openapi-operation-layout');
    const aside = layout?.querySelector(':scope > .dg-openapi-operation-aside');
    const main = layout?.querySelector(':scope > .dg-openapi-operation-main');
    if (!(layout instanceof HTMLElement) || !(aside instanceof HTMLElement) || !(main instanceof HTMLElement)) {
        return () => undefined;
    }

    const scrollParent = findScrollParent(layout);
    const narrowMedia = window.matchMedia(NARROW_QUERY);
    let stickyOffset = 76;
    let frame = 0;
    let pinned = false;

    const rememberStickyOffset = () => {
        if (pinned) {
            return;
        }
        const top = Number.parseFloat(getComputedStyle(aside).top);
        if (Number.isFinite(top)) {
            stickyOffset = top;
        }
    };

    const update = () => {
        frame = 0;
        if (narrowMedia.matches) {
            if (pinned) {
                pinned = false;
                clearPinnedStyles(aside, layout);
            }
            return;
        }

        rememberStickyOffset();

        const scrollRect = readScrollRect(scrollParent);
        const stickyTop = scrollRect.top + stickyOffset;
        const layoutRect = layout.getBoundingClientRect();
        const mainRect = main.getBoundingClientRect();
        const columnGap = Number.parseFloat(getComputedStyle(layout).columnGap) || 0;
        const shouldPin = layoutRect.top < stickyTop - 0.5 && layoutRect.bottom > stickyTop + MIN_PINNED_SPACE;

        if (!shouldPin) {
            if (pinned) {
                pinned = false;
                clearPinnedStyles(aside, layout);
            }
            return;
        }

        const naturalHeight = pinned ? aside.scrollHeight : aside.offsetHeight;
        const footer = layout.closest('dg-doc-viewer')?.querySelector('.dg-footer');
        const footerTop = footer instanceof HTMLElement ? footer.getBoundingClientRect().top : Number.POSITIVE_INFINITY;
        const bottomLimit = Math.min(layoutRect.bottom, scrollRect.bottom - BOTTOM_GAP, footerTop - BOTTOM_GAP);
        const maxHeight = Math.max(0, bottomLimit - stickyTop);
        const isRtl = getComputedStyle(layout).direction === 'rtl';
        const left = isRtl ? layoutRect.left : mainRect.right + columnGap;
        const width = Math.max(0, isRtl ? mainRect.left - columnGap - left : layoutRect.right - left);

        pinned = true;
        aside.classList.add(PINNED_CLASS);
        setStyle(layout, 'min-height', `${Math.max(main.offsetHeight, naturalHeight)}px`);
        setStyle(aside, 'top', `${stickyTop}px`);
        setStyle(aside, 'left', `${left}px`);
        setStyle(aside, 'width', `${width}px`);
        if (naturalHeight > maxHeight + 0.5) {
            setStyle(aside, 'max-height', `${maxHeight}px`);
        } else {
            aside.style.removeProperty('max-height');
        }
    };

    const schedule = () => {
        if (frame) {
            return;
        }
        frame = window.requestAnimationFrame(update);
    };

    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(layout);
    resizeObserver.observe(main);
    resizeObserver.observe(aside);
    const footer = layout.closest('dg-doc-viewer')?.querySelector('.dg-footer');
    if (footer instanceof HTMLElement) {
        resizeObserver.observe(footer);
    }

    const scrollTarget: HTMLElement | Window = scrollParent ?? window;
    scrollTarget.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    narrowMedia.addEventListener('change', schedule);
    schedule();

    return () => {
        if (frame) {
            window.cancelAnimationFrame(frame);
        }
        resizeObserver.disconnect();
        scrollTarget.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        narrowMedia.removeEventListener('change', schedule);
        pinned = false;
        clearPinnedStyles(aside, layout);
    };
}
