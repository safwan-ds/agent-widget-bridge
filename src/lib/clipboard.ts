/**
 * Robust copy helper: tries async clipboard, falls back to sync execCommand
 * for http LAN IP (isSecureContext === false) and legacy iOS WebViews.
 * Must be called inside a click handler; fallback is synchronous to keep
 * the user gesture.
 */
export async function copyWithFallback(text: string): Promise<boolean> {
    if (text.length === 0) return false;

    // Primary: modern async clipboard — try unconditionally (works on secure
    // httpslocalhost, and fails fast on insecure http where we fall through).
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // fall through to execCommand
        }
    }

    // Fallback: sync textarea + execCommand — works on http and legacy iOS
    try {
        if (typeof document === 'undefined') return false;
        const active = document.activeElement as HTMLElement | null;
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '-9999px';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        // iOS needs setSelectionRange
        ta.setSelectionRange(0, 99999);
        const ok = document.execCommand('copy');
        ta.remove();
        // restore focus without scrolling
        try {
            active?.focus?.();
        } catch { /* ignore */
        }
        return ok;
    } catch {
        return false;
    }
}
