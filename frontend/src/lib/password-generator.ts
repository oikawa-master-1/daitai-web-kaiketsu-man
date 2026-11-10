export const CHARACTER_GROUPS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  number: '0123456789',
  symbol: '!@#$%^&*()-_=+[]{};:,.?',
};

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_PASSWORD_COUNT = 50;
export const AMBIGUOUS_PASSWORD_CHARACTERS = '0Oo1Il';

export type CharacterGroup = keyof typeof CHARACTER_GROUPS;
export type PasswordOptions = {
  min: number;
  max: number;
  count: number;
  groups: Record<CharacterGroup, boolean>;
  symbols: string;
  excludeAmbiguous: boolean;
};

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  min: 24,
  max: 24,
  count: 1,
  groups: { upper: true, lower: true, number: true, symbol: false },
  symbols: '',
  excludeAmbiguous: false,
};

export function passwordOptionsError({ min, max, count, groups, symbols }: PasswordOptions): string | null {
  if (![min, max].every(Number.isInteger) || min < MIN_PASSWORD_LENGTH || max > MAX_PASSWORD_LENGTH || min > max) {
    return '文字数は8〜128の範囲で、最小文字数が最大文字数以下になるよう指定してください。';
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_PASSWORD_COUNT) {
    return `生成する数は1〜${MAX_PASSWORD_COUNT}件で指定してください。`;
  }
  if (!Object.values(groups).some(Boolean)) return '含める文字種を1つ以上選んでください。';
  if (groups.symbol && !symbols) return '使う記号を1つ以上選んでください。';
  if (groups.symbol && ([...symbols].some(symbol => !CHARACTER_GROUPS.symbol.includes(symbol)) || new Set(symbols).size !== symbols.length)) {
    return '使う記号の指定が無効です。';
  }
  return null;
}

export function generatePasswords(options: PasswordOptions): string[] {
  const error = passwordOptionsError(options);
  if (error) throw new RangeError(error);

  const groups = (Object.keys(CHARACTER_GROUPS) as CharacterGroup[])
    .filter(group => options.groups[group])
    .map(group => {
      if (group === 'symbol') return options.symbols;
      const characters = CHARACTER_GROUPS[group];
      if (!options.excludeAmbiguous) return characters;
      return [...characters].filter(char => !AMBIGUOUS_PASSWORD_CHARACTERS.includes(char)).join('');
    });
  const alphabet = groups.join('');
  const randomBytes = new Uint8Array(256);
  let cursor = randomBytes.length;

  function randomIndex(size: number): number {
    const limit = 256 - 256 % size;
    while (true) {
      if (cursor === randomBytes.length) {
        crypto.getRandomValues(randomBytes);
        cursor = 0;
      }
      const byte = randomBytes[cursor++];
      if (byte < limit) return byte % size;
    }
  }

  return Array.from({ length: options.count }, () => {
    const length = options.min + randomIndex(options.max - options.min + 1);
    // Reject candidates that omit a selected group to preserve equal probability at this length.
    for (let attempt = 0; attempt < 1024; attempt++) {
      const chars = Array.from({ length }, () => alphabet[randomIndex(alphabet.length)]);
      if (groups.every(group => chars.some(char => group.includes(char)))) return chars.join('');
    }
    throw new Error('条件に合うパスワードを作れませんでした。もう一度お試しください。');
  });
}
