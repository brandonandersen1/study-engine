import { describe, expect, it } from 'vitest';
import { db } from './db';

describe('database', () => {
  it('defines the progress tables from the spec', () => {
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'attempts',
      'flags',
      'notes',
      'sessions',
      'settings',
      'srs',
    ]);
  });
});
