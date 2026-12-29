import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ValidateFunction } from 'ajv';
import { formatAjvErrors, PackError } from './errors';
import { loadValidators, type Validators } from './schema';
import type {
  CompiledLab,
  CompiledLesson,
  CompiledPack,
  Flashcard,
  LabTask,
  PackFile,
  PackIndex,
  Question,
} from './types';
import { parseSingleYaml, readYamlValues } from './yaml';

export interface CompileOptions {
  packsDir: string;
  outDir: string;
  schemaDir: string;
}

interface Sourced<T> {
  file: string;
  value: T;
}

interface SourcedLab extends Sourced<LabTask> {
  setup: string;
  grade: string;
  solution: string;
}

interface SourcedLesson {
  file: string;
  lesson: CompiledLesson;
}

const SLUG = /^[a-z][a-z0-9-]*$/;
const ITEM_ID = /^[a-z0-9][a-z0-9-]*$/;
const LESSON_KEYS = new Set(['title', 'domain', 'competency']);

export async function compilePacks(options: CompileOptions): Promise<PackIndex> {
  const packsDir = path.resolve(options.packsDir);
  const outDir = path.resolve(options.outDir);
  const validators = await loadValidators(path.resolve(options.schemaDir));
  const packDirs = await listPackDirs(packsDir);
  const compiled: CompiledPack[] = [];
  for (const packDir of packDirs) {
    compiled.push(await compilePack(packDir, packsDir, validators));
  }
  compiled.sort(comparePacks);

  const index: PackIndex = {
    packs: compiled.map((pack) => ({
      id: pack.id,
      name: pack.name,
      version: pack.version,
      format: pack.format,
      ...(pack.order !== undefined ? { order: pack.order } : {}),
      questionCount: pack.questions.length,
      flashcardCount: pack.flashcards.length,
      labCount: pack.labs.length,
      lessonCount: pack.lessons.length,
    })),
  };

  await mkdir(outDir, { recursive: true });
  const keep = new Set<string>(['index.json']);
  for (const pack of compiled) {
    const filename = `${pack.id}.json`;
    keep.add(filename);
    await writeFile(path.join(outDir, filename), `${JSON.stringify(pack, null, 2)}\n`);
  }
  await writeFile(path.join(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  await removeStaleJson(outDir, keep);
  return index;
}

async function listPackDirs(packsDir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(packsDir, { withFileTypes: true });
  } catch (error) {
    if (isEnoent(error)) {
      throw new PackError(`${path.basename(packsDir)}: packs directory does not exist`);
    }
    throw error;
  }

  const dirs: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) {
      continue;
    }
    if (entry.name === 'schema') {
      continue;
    }
    const packDir = path.join(packsDir, entry.name);
    if (!(await exists(path.join(packDir, 'pack.yaml')))) {
      throw new PackError(`packs/${entry.name}: directory has no pack.yaml`);
    }
    dirs.push(packDir);
  }
  dirs.sort((left, right) => left.localeCompare(right));
  return dirs;
}

async function compilePack(
  packDir: string,
  packsDir: string,
  validators: Validators,
): Promise<CompiledPack> {
  const packDisplay = displayPath(packsDir, path.join(packDir, 'pack.yaml'));
  const docs = await readYamlValues(path.join(packDir, 'pack.yaml'), packDisplay);
  if (docs.length !== 1) {
    throw new PackError(`${packDisplay}: expected a single document`);
  }
  const pack = validateOne(validators.pack, docs[0], packDisplay);
  const directoryName = path.basename(packDir);
  if (pack.id !== directoryName) {
    throw new PackError(
      `${packDisplay}: id "${pack.id}" does not match directory name "${directoryName}"`,
    );
  }

  const questions = await readQuestions(packDir, packsDir, validators);
  const flashcards = await readFlashcards(packDir, packsDir, validators);
  const labs = await readLabs(packDir, packsDir, validators);
  const lessons = await readLessons(packDir, packsDir);
  checkSemantics(pack, packDisplay, questions, flashcards, labs, lessons);

  return {
    id: pack.id,
    name: pack.name,
    version: pack.version,
    format: pack.format,
    ...(pack.order !== undefined ? { order: pack.order } : {}),
    ...(pack.k8sVersion !== undefined ? { k8sVersion: pack.k8sVersion } : {}),
    durationMinutes: pack.durationMinutes,
    passingScore: pack.passingScore,
    domains: pack.domains,
    questions: questions.map((item) => item.value).sort(byId),
    flashcards: flashcards.map((item) => item.value).sort(byId),
    labs: labs.map((lab) => toCompiledLab(lab)).sort(byId),
    lessons: lessons.map((item) => item.lesson).sort(byId),
  };
}

async function readQuestions(
  packDir: string,
  packsDir: string,
  validators: Validators,
): Promise<Sourced<Question>[]> {
  const files = await listContentFiles(path.join(packDir, 'questions'), packsDir, '.yaml');
  const items: Sourced<Question>[] = [];
  for (const file of files) {
    const display = displayPath(packsDir, file);
    const values = await readYamlValues(file, display);
    for (const value of values) {
      items.push({ file: display, value: validateQuestion(value, display, validators) });
    }
  }
  return items;
}

async function readFlashcards(
  packDir: string,
  packsDir: string,
  validators: Validators,
): Promise<Sourced<Flashcard>[]> {
  const files = await listContentFiles(path.join(packDir, 'flashcards'), packsDir, '.yaml');
  const items: Sourced<Flashcard>[] = [];
  for (const file of files) {
    const display = displayPath(packsDir, file);
    const values = await readYamlValues(file, display);
    for (const value of values) {
      items.push({ file: display, value: validateOne(validators.flashcard, value, display) });
    }
  }
  return items;
}

async function readLabs(packDir: string, packsDir: string, validators: Validators): Promise<SourcedLab[]> {
  const labsDir = path.join(packDir, 'labs');
  if (!(await exists(labsDir))) {
    return [];
  }
  const entries = await readdir(labsDir, { withFileTypes: true });
  const labs: SourcedLab[] = [];
  const sorted = entries
    .filter((entry) => !entry.name.startsWith('.'))
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of sorted) {
    const labDir = path.join(labsDir, entry.name);
    const displayDir = displayPath(packsDir, labDir);
    if (!entry.isDirectory()) {
      throw new PackError(`${displayDir}: unexpected file in labs`);
    }
    const taskPath = path.join(labDir, 'task.yaml');
    const taskDisplay = displayPath(packsDir, taskPath);
    if (!(await exists(taskPath))) {
      throw new PackError(`${displayDir}: lab directory is missing task.yaml`);
    }
    const docs = await readYamlValues(taskPath, taskDisplay);
    if (docs.length !== 1) {
      throw new PackError(`${taskDisplay}: expected a single task document`);
    }
    const task = validateOne(validators.lab, docs[0], taskDisplay);
    if (task.id !== entry.name) {
      throw new PackError(
        `${taskDisplay}: id "${task.id}" does not match directory name "${entry.name}"`,
      );
    }
    labs.push({
      file: taskDisplay,
      value: task,
      setup: await readLabFile(labDir, 'setup.sh', displayDir, true),
      grade: await readLabFile(labDir, 'grade.sh', displayDir, false),
      solution: await readLabFile(labDir, 'solution.md', displayDir, false),
    });
  }
  return labs;
}

async function readLessons(packDir: string, packsDir: string): Promise<SourcedLesson[]> {
  const files = await listContentFiles(path.join(packDir, 'lessons'), packsDir, '.md');
  const lessons: SourcedLesson[] = [];
  for (const file of files) {
    const display = displayPath(packsDir, file);
    const id = path.basename(file, '.md');
    if (!ITEM_ID.test(id)) {
      throw new PackError(
        `${display}: lesson id "${id}" must be lowercase letters, numbers, and hyphens`,
      );
    }
    const text = await readFile(file, 'utf8');
    const frontMatter = parseLesson(text, display);
    lessons.push({
      file: display,
      lesson: {
        id,
        ...(frontMatter.title !== undefined ? { title: frontMatter.title } : {}),
        ...(frontMatter.domain !== undefined ? { domain: frontMatter.domain } : {}),
        ...(frontMatter.competency !== undefined ? { competency: frontMatter.competency } : {}),
        body: frontMatter.body,
      },
    });
  }
  return lessons;
}

function parseLesson(
  text: string,
  file: string,
): { title?: string; domain?: string; competency?: string; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) {
    return { body: text };
  }
  const raw = match[1] ?? '';
  const body = text.slice(match[0].length).replace(/^\r?\n/, '');
  if (raw.trim().length === 0) {
    return { body };
  }

  const parsed = parseSingleYaml(raw, `${file} front matter`);
  if (!isRecord(parsed)) {
    throw new PackError(`${file}: front matter must be a mapping`);
  }

  let title: string | undefined;
  let domain: string | undefined;
  let competency: string | undefined;
  for (const [key, value] of Object.entries(parsed)) {
    if (!LESSON_KEYS.has(key)) {
      throw new PackError(`${file}: unknown front matter key "${key}"`);
    }
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new PackError(`${file}: front matter ${key} must be a non-empty string`);
    }
    if (key === 'domain' && !SLUG.test(value)) {
      throw new PackError(`${file}: front matter domain "${value}" is not a valid id`);
    }
    if (key === 'competency' && !SLUG.test(value)) {
      throw new PackError(`${file}: front matter competency "${value}" is not a valid id`);
    }
    if (key === 'title') title = value;
    if (key === 'domain') domain = value;
    if (key === 'competency') competency = value;
  }
  return { title, domain, competency, body };
}

function checkSemantics(
  pack: PackFile,
  packFile: string,
  questions: Sourced<Question>[],
  flashcards: Sourced<Flashcard>[],
  labs: SourcedLab[],
  lessons: SourcedLesson[],
): void {
  const domains = new Set<string>();
  for (const domain of pack.domains) {
    if (domains.has(domain.id)) {
      throw new PackError(`${packFile}: duplicate domain id "${domain.id}"`);
    }
    domains.add(domain.id);
  }
  const weight = pack.domains.reduce((sum, domain) => sum + domain.weight, 0);
  if (weight !== 100) {
    throw new PackError(`${packFile}: domain weights sum to ${weight}, expected 100`);
  }
  if ((pack.format === 'performance' || pack.format === 'mixed') && pack.k8sVersion === undefined) {
    throw new PackError(`${packFile}: format ${pack.format} requires k8sVersion`);
  }

  const seen = new Map<string, string>();
  const claim = (id: string, file: string): void => {
    const previous = seen.get(id);
    if (previous !== undefined) {
      throw new PackError(`${file}: duplicate id "${id}" (also in ${previous})`);
    }
    seen.set(id, file);
  };

  for (const item of questions) {
    claim(item.value.id, item.file);
    requireDomain(item.file, item.value.id, item.value.domain, domains);
    checkAnswer(item);
    if (item.value.type === 'recite') {
      checkPatterns(item.file, item.value.id, item.value.accept);
    }
  }
  for (const card of flashcards) {
    claim(card.value.id, card.file);
    requireDomain(card.file, card.value.id, card.value.domain, domains);
  }
  for (const lab of labs) {
    claim(lab.value.id, lab.file);
    requireDomain(lab.file, lab.value.id, lab.value.domain, domains);
  }
  for (const item of lessons) {
    claim(item.lesson.id, item.file);
    if (item.lesson.domain !== undefined) {
      requireDomain(item.file, item.lesson.id, item.lesson.domain, domains);
    }
  }
}

function checkAnswer(item: Sourced<Question>): void {
  const question = item.value;
  if (question.type === 'recite') {
    return;
  }
  const last = question.choices.length - 1;
  if (question.type === 'mcq') {
    if (question.answer > last) {
      throw new PackError(
        `${item.file}: mcq ${question.id} answer ${question.answer} is out of range (${question.choices.length} choices, valid indexes 0-${last})`,
      );
    }
    return;
  }
  for (const index of question.answer) {
    if (index > last) {
      throw new PackError(
        `${item.file}: multi ${question.id} answer index ${index} is out of range (${question.choices.length} choices, valid indexes 0-${last})`,
      );
    }
  }
}

function checkPatterns(file: string, id: string, patterns: string[]): void {
  for (let index = 0; index < patterns.length; index += 1) {
    const pattern = patterns[index];
    if (pattern === undefined) {
      continue;
    }
    try {
      new RegExp(pattern);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new PackError(`${file}: recite ${id} accept pattern ${index + 1} does not compile: ${message}`);
    }
  }
}

function requireDomain(file: string, id: string, domain: string, domains: Set<string>): void {
  if (!domains.has(domain)) {
    throw new PackError(`${file}: domain "${domain}" on ${id} is not defined in pack.yaml`);
  }
}

function validateQuestion(value: unknown, file: string, validators: Validators): Question {
  if (!isRecord(value) || typeof value.type !== 'string') {
    throw new PackError(`${file}: question must be an object with a type`);
  }
  if (value.type === 'mcq') {
    return validateOne(validators.mcq, value, file);
  }
  if (value.type === 'multi') {
    return validateOne(validators.multi, value, file);
  }
  if (value.type === 'recite') {
    return validateOne(validators.recite, value, file);
  }
  throw new PackError(`${file}: question type "${value.type}" is not one of mcq, multi, recite`);
}

function validateOne<T>(validate: ValidateFunction<T>, value: unknown, file: string): T {
  if (value === undefined) {
    throw new PackError(`${file}: file has no documents`);
  }
  if (!validate(value)) {
    throw new PackError(formatAjvErrors(file, validate.errors));
  }
  return value;
}

function toCompiledLab(lab: SourcedLab): CompiledLab {
  const task = lab.value;
  return {
    id: task.id,
    domain: task.domain,
    ...(task.competency !== undefined ? { competency: task.competency } : {}),
    weight: task.weight,
    minutes: task.minutes,
    cluster: task.cluster,
    prompt: task.prompt,
    ...(task.tags !== undefined ? { tags: task.tags } : {}),
    setup: lab.setup,
    grade: lab.grade,
    solution: lab.solution,
  };
}

async function listContentFiles(dir: string, packsDir: string, extension: string): Promise<string[]> {
  if (!(await exists(dir))) {
    return [];
  }
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const full = path.join(dir, entry.name);
    const display = displayPath(packsDir, full);
    if (entry.isDirectory()) {
      throw new PackError(`${display}: unexpected directory`);
    }
    if (!entry.name.endsWith(extension)) {
      throw new PackError(`${display}: unexpected file (expected *${extension})`);
    }
    files.push(full);
  }
  files.sort((left, right) => left.localeCompare(right));
  return files;
}

async function readLabFile(
  labDir: string,
  name: string,
  displayDir: string,
  allowEmpty: boolean,
): Promise<string> {
  const file = path.join(labDir, name);
  if (!(await exists(file))) {
    throw new PackError(`${displayDir}: missing ${name}`);
  }
  const text = await readFile(file, 'utf8');
  if (!allowEmpty && text.trim().length === 0) {
    throw new PackError(`${displayDir}: ${name} is empty`);
  }
  return text;
}

async function removeStaleJson(outDir: string, keep: Set<string>): Promise<void> {
  const entries = await readdir(outDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json') || keep.has(entry.name)) {
      continue;
    }
    await rm(path.join(outDir, entry.name));
  }
}

function byId<T extends { id: string }>(left: T, right: T): number {
  return left.id.localeCompare(right.id);
}

function comparePacks(left: { id: string; order?: number }, right: { id: string; order?: number }): number {
  const leftOrder = left.order ?? Number.POSITIVE_INFINITY;
  const rightOrder = right.order ?? Number.POSITIVE_INFINITY;
  if (leftOrder !== rightOrder) {
    return leftOrder - rightOrder;
  }
  return left.id.localeCompare(right.id);
}

function displayPath(packsDir: string, file: string): string {
  return path.relative(path.dirname(packsDir), file).split(path.sep).join('/');
}

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch (error) {
    if (isEnoent(error)) {
      return false;
    }
    throw error;
  }
}

function isEnoent(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
