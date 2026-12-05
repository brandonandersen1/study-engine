import type { ErrorObject } from 'ajv';

export class PackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackError';
  }
}

export function formatAjvErrors(file: string, errors: ErrorObject[] | null | undefined): string {
  if (!errors || errors.length === 0) {
    return `${file}: schema validation failed`;
  }
  return errors.map((error) => formatAjvError(file, error)).join('\n');
}

function formatAjvError(file: string, error: ErrorObject): string {
  const location = error.instancePath.length > 0 ? error.instancePath : '/';
  const detail = error.message ?? 'is invalid';
  return `${file}: ${location} ${detail}${extraDetail(error)}`;
}

function extraDetail(error: ErrorObject): string {
  const params: unknown = error.params;
  if (typeof params !== 'object' || params === null) {
    return '';
  }
  if ('additionalProperty' in params && typeof params.additionalProperty === 'string') {
    return ` (${params.additionalProperty})`;
  }
  if ('allowedValues' in params && Array.isArray(params.allowedValues)) {
    const values = params.allowedValues.filter((value): value is string => typeof value === 'string');
    return values.length > 0 ? ` (${values.join(', ')})` : '';
  }
  return '';
}
