// Steps content parser — used by StepsWidget. Kept in lib so the parsing
// contract (the format taught in prompt.ts) is unit-testable.

import type {StepItem} from './types.ts';

/**
 * Parse steps content into an array of {@link StepItem} objects.
 * Recognized step-start formats:
 * - `**Title** Body text...` (bold title, body may share the line)
 * - `**Title**` (whole-line bold title, body on following lines)
 * - `1. Title` / `1) Title` (numbered, body on following lines)
 * Any other non-empty line before a step starts a bare step.
 *
 * @param raw - Raw steps content from the model.
 * @returns Array of parsed step items (at least one if content is non-empty).
 */
export function parseSteps(raw: string): StepItem[] {
    const lines = (raw || '').split('\n');
    const result: StepItem[] = [];
    let current: StepItem | null = null;

    for (const rawLine of lines) {
        // **Title** rest-of-line
        const bolded = rawLine.match(/^\s*\*\*([^*]+)\*\*\s*(.*)$/);
        if (bolded) {
            if (current) result.push(current);
            const rest = (bolded[2] ?? '').trim();
            const n = result.length + 1;
            current = {
                n,
                title: bolded[1].trim() || `Step ${n}`,
                body: rest ? [rest] : [],
            };
            continue;
        }

        // 1. Title / 1) Title
        const numbered = rawLine.match(/^\s*(\d+)[.)]\s*(.*)$/);
        if (numbered) {
            if (current) result.push(current);
            const n = parseInt(numbered[1], 10);
            current = {
                n,
                title: numbered[2].trim() || `Step ${n}`,
                body: [],
            };
            continue;
        }

        if (current) {
            current.body.push(rawLine);
        } else if (rawLine.trim()) {
            current = {n: result.length + 1, title: 'Step', body: [rawLine]};
        }
    }
    if (current) result.push(current);

    // Fallback: nothing parsed but content exists — treat the whole thing as one step.
    if (result.length === 0 && (raw || '').trim()) {
        result.push({n: 1, title: 'Step', body: (raw || '').split('\n')});
    }
    return result;
}