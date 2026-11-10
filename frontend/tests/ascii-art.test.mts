import test from 'node:test';
import assert from 'node:assert/strict';
import { asciiGrid, pixelsToAscii } from '../src/lib/ascii-art.ts';

test('等幅文字の縦横比を補正し、縦長画像でも出力が大きくなりすぎない', () => {
  assert.deepEqual(asciiGrid(100, 100, 80), { columns: 80, rows: 48 });
  assert.deepEqual(asciiGrid(100, 300, 300), { columns: 250, rows: 450 });
  assert.deepEqual(asciiGrid(1000, 1, 10), { columns: 10, rows: 1 });
  assert.throws(() => asciiGrid(0, 100, 80), RangeError);
  assert.throws(() => asciiGrid(100, 100, 301), RangeError);
});

test('黒、白、透過、半透明を濃淡の異なる文字へ変換し、位置と元画素を保つ', () => {
  const pixels = Uint8ClampedArray.of(
    0, 0, 0, 255, 255, 255, 255, 255,
    0, 0, 0, 0, 0, 0, 0, 128,
  );
  const original = pixels.slice();
  assert.equal(pixelsToAscii(pixels, 2, 2, 100), '@ \n +');
  assert.deepEqual(pixels, original);
});

test('コントラストを上げると中間色の明暗差が広がり、透過は空白のまま', () => {
  const pixels = Uint8ClampedArray.of(90, 90, 90, 255, 165, 165, 165, 255, 0, 0, 0, 0);
  assert.equal(pixelsToAscii(pixels, 3, 1, 100), '*- ');
  assert.equal(pixelsToAscii(pixels, 3, 1, 200), '#: ');
  assert.throws(() => pixelsToAscii(pixels, 2, 1, 100), RangeError);
});
