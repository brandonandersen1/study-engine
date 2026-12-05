export function normalizeReciteInput(input: string): string {
  return input.trim().replace(/ {2,}/g, ' ');
}

export function matchesRecite(input: string, patterns: readonly string[]): boolean {
  const normalized = normalizeReciteInput(input);
  return patterns.some((pattern) => new RegExp(pattern).test(normalized));
}
