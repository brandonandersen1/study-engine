import { describe, expect, it } from 'vitest';
import { matchesRecite, normalizeReciteInput } from './recite';

describe('normalizeReciteInput', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeReciteInput('  kubectl   get   pods  ')).toBe('kubectl get pods');
    expect(normalizeReciteInput('kubectl\tget\npods')).toBe('kubectl get pods');
  });
});

describe('matchesRecite', () => {
  it('matches any accept pattern after normalization', () => {
    const patterns = ['^kubectl create deploy(ment)? web --image=nginx:1.27 --replicas=3 --dry-run=client -o yaml$'];
    expect(
      matchesRecite(
        '  kubectl  create  deployment  web  --image=nginx:1.27  --replicas=3  --dry-run=client  -o yaml ',
        patterns,
      ),
    ).toBe(true);
    expect(matchesRecite('kubectl get pods', patterns)).toBe(false);
  });
});
