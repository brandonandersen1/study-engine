export function normalizeReciteInput(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

export function matchesRecite(input: string, patterns: readonly string[]): boolean {
  const normalized = normalizeReciteInput(input);
  return patterns.some((pattern) => {
    try {
      return new RegExp(pattern).test(normalized);
    } catch {
      return false;
    }
  });
}
