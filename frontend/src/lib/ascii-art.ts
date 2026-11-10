export const MIN_ASCII_COLUMNS = 10;
export const MAX_ASCII_COLUMNS = 300;
const MAX_ASCII_ROWS = 450;
const CHARACTER_ASPECT = 0.6;
const TONES = ' .:-=+*#%@';

export function asciiGrid(width: number, height: number, columns: number) {
  if (![width, height, columns].every(Number.isSafeInteger) || width < 1 || height < 1 ||
      columns < MIN_ASCII_COLUMNS || columns > MAX_ASCII_COLUMNS) {
    throw new RangeError('画像の寸法またはAAの横幅が範囲外です。');
  }
  const rowsPerColumn = (height / width) * CHARACTER_ASPECT;
  const fittedColumns = Math.max(1, Math.min(columns, Math.floor(MAX_ASCII_ROWS / rowsPerColumn)));
  const rows = Math.max(1, Math.min(MAX_ASCII_ROWS, Math.round(fittedColumns * rowsPerColumn)));
  return { columns: fittedColumns, rows };
}

export function pixelsToAscii(pixels: Uint8ClampedArray, columns: number, rows: number, contrast: number) {
  if (!Number.isInteger(columns) || columns < 1 || columns > MAX_ASCII_COLUMNS ||
      !Number.isInteger(rows) || rows < 1 || rows > MAX_ASCII_ROWS ||
      pixels.length !== columns * rows * 4 || !Number.isFinite(contrast) || contrast < 50 || contrast > 200) {
    throw new RangeError('AAの変換条件が範囲外です。');
  }
  const lines = [];
  for (let y = 0; y < rows; y++) {
    let line = '';
    for (let x = 0; x < columns; x++) {
      const offset = (y * columns + x) * 4;
      const luminance = (0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2]) / 255;
      const adjusted = Math.min(1, Math.max(0, 0.5 + (luminance - 0.5) * contrast / 100));
      const darkness = (1 - adjusted) * pixels[offset + 3] / 255;
      line += TONES[Math.round(darkness * (TONES.length - 1))];
    }
    lines.push(line);
  }
  return lines.join('\n');
}
