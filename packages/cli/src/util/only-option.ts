export function parseOnlyOption(value: unknown): string[] {
    const rawValues = Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
    const result: string[] = [];
    rawValues.forEach((item) => {
        String(item)
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
            .forEach((part) => {
                if (!result.includes(part)) {
                    result.push(part);
                }
            });
    });
    return result;
}
