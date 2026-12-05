import { readFile } from 'node:fs/promises';
import { parseAllDocuments, type Document } from 'yaml';
import { PackError } from './errors';

export async function readYamlValues(file: string, displayPath: string): Promise<unknown[]> {
  const text = await readFile(file, 'utf8');
  return documentsFrom(text, displayPath);
}

export function parseSingleYaml(text: string, displayPath: string): unknown {
  const values = documentsFrom(text, displayPath);
  if (values.length !== 1) {
    throw new PackError(`${displayPath}: expected a single document`);
  }
  const value = values[0];
  if (value === undefined) {
    throw new PackError(`${displayPath}: expected a single document`);
  }
  return value;
}

function documentsFrom(text: string, displayPath: string): unknown[] {
  let docs: Document[];
  try {
    docs = parseAllDocuments(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PackError(`${displayPath}: ${message}`);
  }

  const values: unknown[] = [];
  for (const doc of docs) {
    if (doc.errors.length > 0) {
      throw new PackError(`${displayPath}: ${doc.errors[0]?.message ?? 'invalid YAML'}`);
    }
    if (doc.contents === null) {
      continue;
    }
    const value: unknown = doc.toJS({ maxAliasCount: 100 });
    if (Array.isArray(value)) {
      values.push(...value);
    } else {
      values.push(value);
    }
  }

  if (values.length === 0) {
    throw new PackError(`${displayPath}: file has no documents`);
  }
  return values;
}
