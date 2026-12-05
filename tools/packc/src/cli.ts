import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compilePacks, type CompileOptions } from './compile';
import { PackError } from './errors';

export async function main(argv: string[]): Promise<number> {
  try {
    const options = parseArgs(argv);
    const index = await compilePacks(options);
    const count = index.packs.length;
    console.log(`Compiled ${count} pack${count === 1 ? '' : 's'} to ${options.outDir}`);
    return 0;
  } catch (error) {
    if (error instanceof PackError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}

function parseArgs(argv: string[]): CompileOptions {
  let packsDir: string | undefined;
  let outDir: string | undefined;
  let schemaDir: string | undefined;
  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];
    if (arg !== '--packs' && arg !== '--out' && arg !== '--schema') {
      throw new PackError(`Unknown argument ${arg ?? ''}`);
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new PackError(`${arg} requires a path`);
    }
    if (arg === '--packs') packsDir = value;
    if (arg === '--out') outDir = value;
    if (arg === '--schema') schemaDir = value;
    index += 2;
  }

  return {
    packsDir: path.resolve(packsDir ?? path.join(repoRoot(), 'packs')),
    outDir: path.resolve(outDir ?? path.join(repoRoot(), 'apps', 'web', 'public', 'packs')),
    schemaDir: path.resolve(schemaDir ?? path.join(repoRoot(), 'packs', 'schema')),
  };
}

let cachedRoot: string | undefined;

function repoRoot(): string {
  cachedRoot ??= findRepoRoot(process.cwd());
  return cachedRoot;
}

export function findRepoRoot(start: string): string {
  let dir = path.resolve(start);
  for (;;) {
    const schema = path.join(dir, 'packs', 'schema', 'pack.schema.json');
    const web = path.join(dir, 'apps', 'web', 'package.json');
    if (existsSync(schema) && existsSync(web)) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new PackError(`Could not find the repo root from ${start}`);
    }
    dir = parent;
  }
}

const entry = process.argv[1];
if (entry !== undefined && pathToFileURL(path.resolve(entry)).href === import.meta.url) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
