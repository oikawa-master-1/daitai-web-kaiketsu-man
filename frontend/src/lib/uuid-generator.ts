export const MAX_UUID_COUNT = 100;

export function generateUuids(count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_UUID_COUNT) {
    throw new RangeError(`生成数は1〜${MAX_UUID_COUNT}件の整数で指定してください。`);
  }
  if (typeof globalThis.crypto?.randomUUID !== 'function') {
    throw new Error('UUIDを生成できません。HTTPSでこのページを開いてください。');
  }
  return Array.from({ length: count }, () => globalThis.crypto.randomUUID());
}
