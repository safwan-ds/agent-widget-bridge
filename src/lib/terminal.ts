// Terminal content parser — used by TerminalWidget. Kept in lib so the
// parsing contract (the format taught in prompt.ts) is unit-testable.

/** A single line in a parsed terminal session: either a prompt (command) or output. */
export interface TerminalLine {
    kind: 'prompt' | 'output';
    text: string;
}

/**
 * Parse terminal session content into an array of {@link TerminalLine} objects.
 * A prompt line starts with the user character followed by a space (e.g. `$ npm i`),
 * or is exactly the user character alone. Everything else is output.
 *
 * @param raw - Raw terminal content from the model.
 * @param user - The prompt character(s) that prefix commands (default `'$'`).
 * @returns Array of parsed terminal lines (empty for whitespace-only input).
 */
export function parseTerminal(raw: string, user = '$'): TerminalLine[] {
    // Empty/whitespace-only content has no lines. (' '.split('\n') yields [''] and
    // would produce one spurious output line — the empty-content test depends on
    // this early return.)
    if (!raw || !raw.trim()) return [];
    const split = raw.split('\n');
    let start = 0;
    let end = split.length;
    while (start < end && split[start].trim() === '') start++;
    while (end > start && split[end - 1].trim() === '') end--;
    const lines = split.slice(start, end);
    const result: TerminalLine[] = [];
    for (const line of lines) {
        const text = line.endsWith('\r') ? line.slice(0, -1) : line;
        const promptMarker = user + ' ';
        if (text === user || text.startsWith(promptMarker)) {
            result.push({kind: 'prompt', text});
        } else {
            result.push({kind: 'output', text});
        }
    }
    return result;
}