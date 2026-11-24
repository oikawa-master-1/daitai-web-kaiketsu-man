/** Display preferences only: no career record or draft is stored under this key. */
export const CAREER_EDITOR_PREFERENCES_KEY = 'web-kaiketsu-career-editor-preferences-v1';
export const CAREER_RESIZABLE_FIELDS = ['overview', 'responsibilities', 'achievements', 'innovations', 'challenges', 'learnings', 'notes'] as const;
export const CAREER_FIELD_SIZES = ['normal', 'wide', 'full'] as const;
export type CareerResizableField = typeof CAREER_RESIZABLE_FIELDS[number];
export type CareerFieldSize = typeof CAREER_FIELD_SIZES[number];
export type CareerEditorPreferences = Partial<Record<CareerResizableField, CareerFieldSize>>;

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validSizes(value: unknown): CareerEditorPreferences {
  const sizes: CareerEditorPreferences = {};
  if (!isObject(value)) return sizes;
  for (const field of CAREER_RESIZABLE_FIELDS) {
    if (!Object.hasOwn(value, field)) continue;
    const size = value[field];
    if (CAREER_FIELD_SIZES.some(candidate => candidate === size)) sizes[field] = size as CareerFieldSize;
  }
  return sizes;
}

/** Missing/invalid entries are omitted; consumers use `sizes[field] ?? 'normal'`. */
export function parseCareerEditorPreferences(raw: string | null): CareerEditorPreferences {
  // Seven short entries fit comfortably within this bound, even with formatting.
  if (typeof raw !== 'string' || raw.length > 4096) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!isObject(value) || value.schemaVersion !== 1) return {};
    return validSizes(value.sizes);
  } catch {
    return {};
  }
}

export function serializeCareerEditorPreferences(sizes: CareerEditorPreferences): string {
  return JSON.stringify({ schemaVersion: 1, sizes: validSizes(sizes) });
}
