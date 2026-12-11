/** Versioned, render-independent technical scene contract. */
export interface SceneManifest {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly fps: number;
  readonly durationFrames: number;
  readonly locationId: string;
  readonly characterIds: readonly string[];
}

export type SceneIssueCode =
  | 'invalid_type'
  | 'unsupported_version'
  | 'invalid_identifier'
  | 'invalid_positive_integer'
  | 'duplicate_identifier'
  | 'unknown_field'
  | 'required';

export interface SceneIssue {
  readonly path: string;
  readonly code: SceneIssueCode;
}

const fields = ['schemaVersion', 'id', 'fps', 'durationFrames', 'locationId', 'characterIds'] as const;
const fieldSet: ReadonlySet<string> = new Set(fields);

function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9]/.test(value) && !/[^a-z0-9_-]/.test(value);
}
function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** Structural validation only; asset existence, canon and episode QA are separate. */
export function validateScene(input: unknown): SceneIssue[] {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return [{path: '$', code: 'invalid_type'}];
  }
  const scene = input as Record<string, unknown>;
  const issues: SceneIssue[] = [];
  for (const field of fields) {
    if (!Object.hasOwn(scene, field)) {
      issues.push({path: field, code: 'required'});
      continue;
    }
    const value = scene[field];
    switch (field) {
      case 'schemaVersion':
        if (value !== 1) issues.push({path: field, code: 'unsupported_version'});
        break;
      case 'id':
      case 'locationId':
        if (!isIdentifier(value)) issues.push({path: field, code: 'invalid_identifier'});
        break;
      case 'fps':
      case 'durationFrames':
        if (!isPositiveInteger(value)) issues.push({path: field, code: 'invalid_positive_integer'});
        break;
      case 'characterIds': {
        if (!Array.isArray(value)) {
          issues.push({path: field, code: 'invalid_type'});
          break;
        }
        const seen = new Set<string>();
        for (let index = 0; index < value.length; index++) {
          const id: unknown = value[index];
          const path = field + '[' + index + ']';
          if (!Object.hasOwn(value, index) || !isIdentifier(id)) {
            issues.push({path, code: 'invalid_identifier'});
          } else if (seen.has(id)) {
            issues.push({path, code: 'duplicate_identifier'});
          } else {
            seen.add(id);
          }
        }
        break;
      }
    }
  }
  for (const key of Object.keys(scene).sort()) {
    if (!fieldSet.has(key)) issues.push({path: key, code: 'unknown_field'});
  }
  return issues;
}
