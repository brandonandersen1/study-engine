import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Schema, ValidateFunction } from 'ajv';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { PackError } from './errors';
import type { Flashcard, LabTask, McqQuestion, MultiQuestion, PackFile, ReciteQuestion } from './types';

export interface Validators {
  pack: ValidateFunction<PackFile>;
  mcq: ValidateFunction<McqQuestion>;
  multi: ValidateFunction<MultiQuestion>;
  recite: ValidateFunction<ReciteQuestion>;
  flashcard: ValidateFunction<Flashcard>;
  lab: ValidateFunction<LabTask>;
}

export async function loadValidators(schemaDir: string): Promise<Validators> {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const schemaCheck = new Ajv2020({ allErrors: true, strict: true });
  addFormats(schemaCheck);

  const packSchema = await readSchema(schemaDir, 'pack.schema.json');
  const questionSchema = await readSchema(schemaDir, 'question.schema.json');
  const flashcardSchema = await readSchema(schemaDir, 'flashcard.schema.json');
  const labSchema = await readSchema(schemaDir, 'lab-task.schema.json');

  try {
    schemaCheck.compile(asSchema(questionSchema));
    schemaCheck.compile(asSchema(packSchema));
    schemaCheck.compile(asSchema(flashcardSchema));
    schemaCheck.compile(asSchema(labSchema));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PackError(`schema: ${message}`);
  }

  return {
    pack: ajv.compile<PackFile>(asSchema(packSchema)),
    mcq: ajv.compile<McqQuestion>(asSchema(definition(questionSchema, 'mcq'))),
    multi: ajv.compile<MultiQuestion>(asSchema(definition(questionSchema, 'multi'))),
    recite: ajv.compile<ReciteQuestion>(asSchema(definition(questionSchema, 'recite'))),
    flashcard: ajv.compile<Flashcard>(asSchema(flashcardSchema)),
    lab: ajv.compile<LabTask>(asSchema(labSchema)),
  };
}

function asSchema(value: Record<string, unknown>): Schema {
  return value as Schema;
}

async function readSchema(schemaDir: string, name: string): Promise<Record<string, unknown>> {
  const file = path.join(schemaDir, name);
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(file, 'utf8')) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PackError(`${name}: ${message}`);
  }
  if (!isRecord(parsed)) {
    throw new PackError(`${name}: schema must be a JSON object`);
  }
  return parsed;
}

function definition(schema: Record<string, unknown>, name: string): Record<string, unknown> {
  const defs = schema.$defs;
  if (!isRecord(defs)) {
    throw new PackError('question.schema.json: missing $defs');
  }
  const sub = defs[name];
  if (!isRecord(sub)) {
    throw new PackError(`question.schema.json: missing $defs/${name}`);
  }
  return sub;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
