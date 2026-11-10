'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { asciiGrid, MAX_ASCII_COLUMNS, MIN_ASCII_COLUMNS, pixelsToAscii } from '@/lib/ascii-art';
import styles from './ascii-art-tool.module.css';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 24_000_000;
const SUPPORTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const SAMPLE = '/mascot/daibuman-01-default.png';

function convert(image: HTMLImageElement, width: number, contrast: number) {
  const { columns, rows } = asciiGrid(image.naturalWidth, image.naturalHeight, width);
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvasを利用できません。');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, columns, rows);
  const pixels = context.getImageData(0, 0, columns, rows).data;
  return { columns, rows, text: pixelsToAscii(pixels, columns, rows, contrast) };
}

export function AsciiArtTool() {
  const image = useRef<HTMLImageElement | null>(null);
  const preview = useRef<HTMLTextAreaElement>(null);
  const [width, setWidth] = useState(80);
  const [contrast, setContrast] = useState(100);
  const [sourceName, setSourceName] = useState('');
  const [result, setResult] = useState<ReturnType<typeof convert> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadImage(file?: File) {
    setError('');
    setMessage('');
    if (file && (!SUPPORTED_TYPES.includes(file.type) || file.size > MAX_FILE_BYTES)) {
      setError('10 MB以内のPNG・JPEG・WebPを選んでください。');
      return;
    }
    setLoading(true);
    const url = file ? URL.createObjectURL(file) : SAMPLE;
    try {
      const decoded = new Image();
      decoded.src = url;
      await decoded.decode();
      if (decoded.naturalWidth * decoded.naturalHeight > MAX_IMAGE_PIXELS) {
        setError('2,400万画素以内の画像を選んでください。');
        return;
      }
      const converted = convert(decoded, width, contrast);
      image.current = decoded;
      setResult(converted);
      setSourceName(file?.name ?? 'ダイブマンのサンプル');
    } catch {
      setError('画像を読み込めませんでした。別の画像を選んでください。');
    } finally {
      if (file) URL.revokeObjectURL(url);
      setLoading(false);
    }
  }

  function updatePreview(nextWidth: number, nextContrast: number) {
    setMessage('');
    if (image.current) setResult(convert(image.current, nextWidth, nextContrast));
  }

  async function copy(format: 'formatted' | 'markdown') {
    if (!result) return;
    try {
      const clipboard = navigator.clipboard;
      if (format === 'markdown') {
        await clipboard.writeText(['```text', result.text, '```'].join('\n'));
      } else if (preview.current && typeof ClipboardItem !== 'undefined' && clipboard?.write) {
        const font = getComputedStyle(preview.current);
        const formatted = document.createElement('pre');
        formatted.style.fontFamily = font.fontFamily;
        formatted.style.fontSize = font.fontSize;
        formatted.style.lineHeight = font.lineHeight;
        formatted.style.whiteSpace = 'pre';
        formatted.textContent = result.text;
        try {
          await clipboard.write([new ClipboardItem({
            'text/plain': new Blob([result.text], { type: 'text/plain' }),
            'text/html': new Blob([formatted.outerHTML], { type: 'text/html' }),
          })]);
        } catch {
          await clipboard.writeText(result.text);
        }
      } else {
        await clipboard.writeText(result.text);
      }
      setMessage(format === 'markdown' ? 'Markdownのコードブロックとしてコピーしました。' : 'AAをコピーしました。');
    } catch {
      preview.current?.focus();
      preview.current?.select();
      setMessage(format === 'markdown'
        ? 'プレビューの文字を選択しました。手動でコピーし、貼り付け先でコードブロックにしてください。'
        : 'プレビューの文字を選択しました。手動でコピーしてください。');
    }
  }

  async function downloadPng() {
    if (!result || !preview.current) return;
    setMessage('');
    try {
      const style = getComputedStyle(preview.current);
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvasを利用できません。');

      const padding = 12;
      const lineHeight = Math.min(12, Math.floor((4096 - padding * 2) / result.rows));
      const font = `${lineHeight}px ${style.fontFamily}`;
      context.font = font;
      canvas.width = Math.ceil(context.measureText('0').width * result.columns) + padding * 2;
      canvas.height = lineHeight * result.rows + padding * 2;

      context.fillStyle = style.backgroundColor;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = style.color;
      context.font = font;
      context.textBaseline = 'middle';
      result.text.split('\n').forEach((line, index) => {
        context.fillText(line, padding, padding + (index + 0.5) * lineHeight);
      });

      const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNGに変換できません。');
      const url = URL.createObjectURL(png);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ascii-art.png';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('PNGのダウンロードを開始しました。');
    } catch {
      setMessage('PNGを保存できませんでした。もう一度お試しください。');
    }
  }

  return (
    <section className={styles.tool} aria-label="アスキーアート(AA)作成">
      <fieldset className={styles.controls} disabled={loading}>
        <legend className="sr-only">画像と変換設定</legend>
        <p className={styles.panelTitle} aria-hidden="true">画像と変換設定</p>
        <label htmlFor="ascii-image">画像を選ぶ</label>
        <input id="ascii-image" type="file" accept={SUPPORTED_TYPES.join(',')} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void loadImage(file);
        }} />
        <p className={styles.hint}>PNG・JPEG・WebP。10 MB、2,400万画素まで。</p>
        <button className="button-secondary" type="button" onClick={() => void loadImage()}>ダイブマンで試す</button>
        <label className={styles.slider}>細かさ（横幅） <span>{width}文字</span>
          <input type="range" min={MIN_ASCII_COLUMNS} max={MAX_ASCII_COLUMNS} value={width} onChange={event => {
            const next = Number(event.target.value);
            setWidth(next);
            updatePreview(next, contrast);
          }} />
        </label>
        <label className={styles.slider}>コントラスト <span>{contrast}%</span>
          <input type="range" min={50} max={200} value={contrast} onChange={event => {
            const next = Number(event.target.value);
            setContrast(next);
            updatePreview(width, next);
          }} />
        </label>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </fieldset>
      <div className={styles.output}>
        <label className={styles.panelTitle} htmlFor="ascii-preview">AAプレビュー</label>
        <p className={styles.hint}>{result ? `${sourceName} · ${result.columns}文字 × ${result.rows}行` : '画像を選ぶと、文字で描いた絵が表示されます。'}</p>
        <textarea
          id="ascii-preview" ref={preview} value={result?.text ?? ''} readOnly wrap="off" spellCheck={false}
          style={result ? { '--aa-columns': result.columns, '--aa-rows': result.rows } as CSSProperties : undefined}
        />
        <div className={styles.copyActions}>
          <button className="button-link" type="button" disabled={!result || loading} onClick={() => void copy('formatted')}>AAをコピー</button>
          <button className="button-secondary" type="button" disabled={!result || loading} onClick={() => void copy('markdown')}>Markdownでコピー</button>
          <button className="button-secondary" type="button" disabled={!result || loading} onClick={() => void downloadPng()}>PNGで保存</button>
        </div>
        <p className={styles.hint} role="status">{loading ? '画像を読み込んでいます…' : message}</p>
      </div>
    </section>
  );
}
