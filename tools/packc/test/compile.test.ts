import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main } from '../src/cli';
import { compilePacks } from '../src/compile';
import { PackError } from '../src/errors';
import { matchesRecite } from '../src/recite';
import { parseSingleYaml } from '../src/yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');
const schemaDir = path.join(repoRoot, 'packs', 'schema');
const roots: string[] = [];

const basePack = `id: demo
name: Demo Exam
version: 1.0.0
format: mcq
durationMinutes: 30
passingScore: 70
domains:
  - id: storage
    name: Storage
    weight: 100
`;

const baseQuestion = `id: demo-q-1
type: mcq
domain: storage
competency: volumes
prompt: Which access mode limits the volume to one pod?
choices:
  - ReadWriteOnce
  - ReadWriteOncePod
answer: 1
explanation: ReadWriteOncePod allows one pod.
`;

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('compilePacks', () => {
  it('compiles the sample pack', async () => {
    const outDir = await makeTempDir();
    const index = await compilePacks({
      packsDir: path.join(repoRoot, 'packs'),
      outDir,
      schemaDir,
    });

    const summary = index.packs.find((item) => item.id === 'cka');
    expect(summary).toMatchObject({
      name: 'Certified Kubernetes Administrator',
      format: 'performance',
    });

    const pack = await readJson(path.join(outDir, 'cka.json'));
    expect(pack.k8sVersion).toBe('1.35');
    expect(pack.passingScore).toBe(66);
    expect(questionIds(pack)).toEqual(
      expect.arrayContaining(['cka-q-0002', 'cka-q-0003', 'cka-q-0042', 'cka-r-0007']),
    );
    expect(summary?.questionCount).toBe(questionIds(pack).length);
    expect(await readFile(path.join(outDir, 'index.json'), 'utf8')).toContain('"id": "cka"');
    expect(index.packs[0]?.id).toBe('cka');
    expect(index.packs[0]?.order).toBe(1);
  });

  it('sorts the index by order, then by id', async () => {
    const root = await makeTempDir();
    const packsDir = path.join(root, 'packs');
    await writeNamedPack(packsDir, 'avi', 2);
    await writeNamedPack(packsDir, 'cka', 1);
    await writeNamedPack(packsDir, 'zeta');
    const outDir = path.join(root, 'out');
    const index = await compilePacks({ packsDir, outDir, schemaDir });
    expect(index.packs.map((pack) => pack.id)).toEqual(['cka', 'avi', 'zeta']);
  });

  it('compiles questions, flashcards, lessons, and labs into one pack file', async () => {
    const dirs = await tempPack({
      'questions/more.yaml': `id: demo-q-2
type: mcq
domain: storage
competency: volumes
prompt: Is index zero valid?
choices:
  - no
  - yes
answer: 0
explanation: Index zero is the first choice.
---
id: demo-q-3
type: mcq
domain: storage
competency: volumes
prompt: Is index one valid?
choices:
  - no
  - yes
answer: 1
explanation: Index one is the second choice.
`,
      'flashcards/f.yaml': `id: demo-f-1
domain: storage
front: What is a PV?
back: A PersistentVolume.
`,
      'lessons/volumes.md': `---
title: Volumes
domain: storage
competency: volumes
---

Mount the disk.
`,
      'labs/demo-lab-1/task.yaml': `id: demo-lab-1
domain: storage
competency: volumes
weight: 4
minutes: 5
cluster: kind-1node
prompt: Create a PersistentVolume.
tags:
  - breakfix
`,
      'labs/demo-lab-1/setup.sh': 'echo setup\n',
      'labs/demo-lab-1/grade.sh': 'echo grade\n',
      'labs/demo-lab-1/solution.md': 'Create the volume.\n',
    });
    await mkdir(dirs.outDir, { recursive: true });
    await writeFile(path.join(dirs.outDir, 'old.json'), '{}\n');

    const index = await compilePacks({ ...dirs, schemaDir });
    expect(index.packs[0]).toMatchObject({
      id: 'demo',
      questionCount: 3,
      flashcardCount: 1,
      labCount: 1,
      lessonCount: 1,
    });

    const pack = await readJson(path.join(dirs.outDir, 'demo.json'));
    expect(questionIds(pack)).toEqual(['demo-q-1', 'demo-q-2', 'demo-q-3']);
    const lessons = arrayField(pack, 'lessons');
    expect(lessons[0]).toMatchObject({
      id: 'volumes',
      title: 'Volumes',
      domain: 'storage',
      body: 'Mount the disk.\n',
    });
    const labs = arrayField(pack, 'labs');
    expect(labs[0]).toMatchObject({
      id: 'demo-lab-1',
      tags: ['breakfix'],
      setup: 'echo setup\n',
      grade: 'echo grade\n',
      solution: 'Create the volume.\n',
    });
    await expect(readFile(path.join(dirs.outDir, 'old.json'), 'utf8')).rejects.toThrow();
  });

  it('rejects an answer index outside the choice list', async () => {
    await expectFailure(
      { 'questions/q.yaml': baseQuestion.replace('answer: 1', 'answer: 9') },
      /mcq demo-q-1 answer 9 is out of range \(2 choices, valid indexes 0-1\)/,
    );
  });

  it('rejects a multi answer index outside the choice list', async () => {
    await expectFailure(
      {
        'questions/q.yaml': `id: demo-q-9
type: multi
domain: storage
competency: volumes
prompt: Which are access modes?
choices:
  - ReadWriteOnce
  - ReadWriteOncePod
answer:
  - 0
  - 4
explanation: Index 4 is not a choice.
`,
      },
      /multi demo-q-9 answer index 4 is out of range/,
    );
  });

  it('rejects a recite pattern that is not a regular expression', async () => {
    await expectFailure(
      {
        'questions/q.yaml': `id: demo-r-1
type: recite
domain: storage
prompt: Print the nodes.
accept:
  - "["
`,
      },
      /recite demo-r-1 accept pattern 1 does not compile/,
    );
  });

  it('rejects duplicate ids, unknown domains, and pack id mismatches', async () => {
    await expectFailure(
      {
        'questions/copy.yaml': baseQuestion,
      },
      /duplicate id "demo-q-1"/,
    );
    await expectFailure(
      { 'questions/q.yaml': baseQuestion.replace('domain: storage', 'domain: compute') },
      /domain "compute" on demo-q-1 is not defined in pack.yaml/,
    );
    await expectFailure(
      { 'pack.yaml': basePack.replace('id: demo', 'id: other') },
      /id "other" does not match directory name "demo"/,
    );
  });

  it('rejects domain weight and performance metadata problems', async () => {
    await expectFailure(
      {
        'pack.yaml': `id: demo
name: Demo Exam
version: 1.0.0
format: mcq
durationMinutes: 30
passingScore: 70
domains:
  - id: storage
    name: Storage
    weight: 40
`,
      },
      /domain weights sum to 40, expected 100/,
    );
    await expectFailure(
      {
        'pack.yaml': `id: demo
name: Demo Exam
version: 1.0.0
format: mcq
durationMinutes: 30
passingScore: 70
domains:
  - id: storage
    name: Storage
    weight: 50
  - id: storage
    name: Storage again
    weight: 50
`,
      },
      /duplicate domain id "storage"/,
    );
    await expectFailure(
      {
        'pack.yaml': `id: demo
name: Demo Exam
version: 1.0.0
format: performance
durationMinutes: 30
passingScore: 70
domains:
  - id: storage
    name: Storage
    weight: 100
`,
      },
      /format performance requires k8sVersion/,
    );
  });

  it('rejects schema violations and incomplete labs', async () => {
    await expectFailure(
      { 'questions/q.yaml': baseQuestion.replace('prompt: Which access mode limits the volume to one pod?\n', '') },
      /required property 'prompt'/,
    );
    await expectFailure(
      {
        'labs/demo-lab-1/task.yaml': `id: demo-lab-1
domain: storage
weight: 4
minutes: 5
cluster: kind-3node
prompt: Create a PersistentVolume.
`,
        'labs/demo-lab-1/setup.sh': 'echo setup\n',
        'labs/demo-lab-1/grade.sh': 'echo grade\n',
        'labs/demo-lab-1/solution.md': 'Create the volume.\n',
      },
      /kind-1node, kind-2node, vm-kubeadm/,
    );
    await expectFailure(
      {
        'labs/demo-lab-1/task.yaml': `id: demo-lab-1
domain: storage
weight: 4
minutes: 5
cluster: kind-1node
prompt: Create a PersistentVolume.
`,
        'labs/demo-lab-1/setup.sh': 'echo setup\n',
        'labs/demo-lab-1/solution.md': 'Create the volume.\n',
      },
      /missing grade.sh/,
    );
    await expectFailure(
      {
        'lessons/volumes.md': `---
title: Volumes
author: Ada
---

Body.
`,
      },
      /unknown front matter key "author"/,
    );
  });
});

describe('matchesRecite', () => {
  it('accepts flags in any order and rejects a bad image tag', async () => {
    const text = await readFile(path.join(repoRoot, 'packs/cka/questions/r-0007.yaml'), 'utf8');
    const parsed = parseSingleYaml(text, 'packs/cka/questions/r-0007.yaml');
    if (!isRecord(parsed) || !Array.isArray(parsed.accept)) {
      throw new Error('r-0007 is missing accept patterns');
    }
    const accept = parsed.accept.filter((pattern): pattern is string => typeof pattern === 'string');
    expect(accept).toHaveLength(parsed.accept.length);

    expect(
      matchesRecite(
        'kubectl  create   deployment web --dry-run=client -o yaml --replicas=3 --image=nginx:1.27',
        accept,
      ),
    ).toBe(true);
    expect(
      matchesRecite(
        'kubectl create deploy web --image=nginx:1x27 --replicas=3 --dry-run=client -o yaml',
        accept,
      ),
    ).toBe(false);
  });
});

describe('packc cli', () => {
  it('exits 1 with a clear message when an answer index is out of range', async () => {
    const dirs = await tempPack({
      'questions/q.yaml': baseQuestion.replace('answer: 1', 'answer: 9'),
    });
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((message?: unknown) => {
      errors.push(String(message));
    });
    try {
      const code = await main(['--packs', dirs.packsDir, '--out', dirs.outDir, '--schema', schemaDir]);
      expect(code).toBe(1);
      expect(errors.join('\n')).toMatch(/answer 9 is out of range/);
    } finally {
      spy.mockRestore();
    }
  });
});

async function writeNamedPack(packsDir: string, id: string, order?: number): Promise<void> {
  const packDir = path.join(packsDir, id);
  await mkdir(path.join(packDir, 'questions'), { recursive: true });
  const orderLine = order === undefined ? '' : `order: ${order}\n`;
  await writeFile(
    path.join(packDir, 'pack.yaml'),
    `id: ${id}\nname: ${id}\n${orderLine}version: 1.0.0\nformat: mcq\ndurationMinutes: 30\npassingScore: 70\ndomains:\n  - id: storage\n    name: Storage\n    weight: 100\n`,
  );
  await writeFile(path.join(packDir, 'questions', 'q.yaml'), baseQuestion.replace('demo-q-1', `${id}-q-1`));
}

async function tempPack(files: Record<string, string>): Promise<{ packsDir: string; outDir: string }> {
  const root = await makeTempDir();
  const packDir = path.join(root, 'packs', 'demo');
  const written: Record<string, string> = {
    'pack.yaml': basePack,
    'questions/q.yaml': baseQuestion,
    ...files,
  };
  for (const [relativePath, content] of Object.entries(written)) {
    const destination = path.join(packDir, relativePath);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, content);
  }
  return { packsDir: path.join(root, 'packs'), outDir: path.join(root, 'out') };
}

async function expectFailure(files: Record<string, string>, pattern: RegExp): Promise<void> {
  const dirs = await tempPack(files);
  try {
    await compilePacks({ ...dirs, schemaDir });
  } catch (error) {
    expect(error).toBeInstanceOf(PackError);
    if (error instanceof PackError) {
      expect(error.message).toMatch(pattern);
    }
    return;
  }
  throw new Error(`expected failure matching ${pattern}`);
}

async function makeTempDir(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'packc-'));
  roots.push(root);
  return root;
}

async function readJson(file: string): Promise<Record<string, unknown>> {
  const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
  if (!isRecord(parsed)) {
    throw new Error(`${file} is not a JSON object`);
  }
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function questionIds(pack: Record<string, unknown>): string[] {
  return arrayField(pack, 'questions').map((question) => {
    if (typeof question !== 'object' || question === null || !('id' in question)) {
      throw new Error('question is missing id');
    }
    if (typeof question.id !== 'string') {
      throw new Error('question id is not a string');
    }
    return question.id;
  });
}

function arrayField(pack: Record<string, unknown>, key: string): unknown[] {
  const value = pack[key];
  if (!Array.isArray(value)) {
    throw new Error(`pack is missing ${key}`);
  }
  return value;
}
