export function modelOptions(model: string, fetched: string[]): string[] {
    const set = new Set(fetched);
    if (model && model !== '__custom__') set.add(model);
    return Array.from(set);
}

export function filteredModelOptions(model: string, fetched: string[], filter: string): string[] {
    const q = filter.trim().toLowerCase();
    if (!q) return modelOptions(model, fetched);
    const hits = modelOptions(model, fetched).filter((m) => m.toLowerCase().includes(q));
    if (model && !hits.includes(model)) return [...hits, model];
    return hits;
}
