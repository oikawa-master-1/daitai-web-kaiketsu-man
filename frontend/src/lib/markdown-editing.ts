export type MarkdownAction = 'heading' | 'bold' | 'italic' | 'strike' | 'bullet' | 'number' | 'check' | 'quote' | 'rule' | 'inline-code' | 'code' | 'link' | 'image' | 'table';
export type MarkdownEdit = { value: string; start: number; end: number };

export function clampMarkdownRatio(value: number): number {
  return Number.isFinite(value) ? Math.min(75, Math.max(25, Math.round(value))) : 50;
}

/** Update only the selected range; prefix operations expand to complete lines. */
export function applyMarkdownAction(value: string, start: number, end: number, action: MarkdownAction, headingLevel = 2): MarkdownEdit {
  start = Math.max(0, Math.min(value.length, Math.trunc(start) || 0));
  end = Math.max(start, Math.min(value.length, Math.trunc(end) || 0));
  let selection = value.slice(start, end);
  let inserted = ''; let innerStart = 0; let innerEnd = 0;
  const wrap = (before: string, after: string, placeholder: string) => {
    const text = selection || placeholder;
    inserted = before + text + after; innerStart = before.length; innerEnd = innerStart + text.length;
  };
  if (['heading', 'bullet', 'number', 'check', 'quote'].includes(action)) {
    const lineStart = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
    // A selection ending just after a newline does not include the following line.
    const lastSelected = end > start && value[end - 1] === '\n' ? end - 1 : end;
    const nextNewline = value.indexOf('\n', lastSelected);
    start = lineStart; end = nextNewline < 0 ? value.length : nextNewline;
    selection = value.slice(start, end);
    const prefix = action === 'heading' ? '#'.repeat(Math.min(6, Math.max(1, Math.trunc(headingLevel) || 2))) + ' ' : action === 'bullet' ? '- ' : action === 'check' ? '- [ ] ' : action === 'quote' ? '> ' : '';
    inserted = (selection || (action === 'heading' ? '見出し' : '項目')).split('\n').map((line, index) => `${action === 'number' ? `${index + 1}. ` : prefix}${action === 'heading' ? line.replace(/^#{1,6}\s+/, '') : line}`).join('\n');
    innerEnd = inserted.length;
  } else if (action === 'bold') wrap('**', '**', '太字');
  else if (action === 'italic') wrap('*', '*', '斜体');
  else if (action === 'strike') wrap('~~', '~~', '取り消し線');
  else if (action === 'inline-code') {
    const runs = [...selection.matchAll(/`+/g)].map(match => match[0].length);
    const fence = '`'.repeat(Math.max(0, ...runs) + 1);
    wrap(fence + (selection.includes('`') ? ' ' : ''), (selection.includes('`') ? ' ' : '') + fence, 'code');
  } else if (action === 'code') {
    const longest = Math.max(2, ...[...selection.matchAll(/`+/g)].map(match => match[0].length));
    const fence = '`'.repeat(longest + 1);
    wrap(`${start > 0 && value[start - 1] !== '\n' ? '\n' : ''}${fence}text\n`, `\n${fence}${end < value.length && value[end] !== '\n' ? '\n' : ''}`, 'コードを入力');
  } else if (action === 'link') wrap('[', '](https://example.com)', 'リンク名');
  else if (action === 'image') wrap('![', '](https://example.com/image.png)', '画像の説明');
  else {
    const template = action === 'rule' ? '---' : '| 項目 | 内容 |\n| --- | --- |\n| 例 | 内容を入力 |';
    inserted = `${start > 0 && value[start - 1] !== '\n' ? '\n\n' : ''}${selection ? selection + '\n\n' : ''}${template}${end < value.length ? '\n\n' : '\n'}`;
    innerEnd = inserted.length;
  }
  return { value: value.slice(0, start) + inserted + value.slice(end), start: start + innerStart, end: start + innerEnd };
}

/** Only browser-safe link protocols; raw HTML and unsafe URL schemes stay inert. */
export function safeMarkdownUrl(raw: string): string {
  const value = raw.trim();
  if (!value || /[\u0000-\u0020\u007f]/.test(value.split(/[/?#]/, 1)[0])) return '';
  try {
    const parsed = new URL(value, 'https://markdown.invalid/');
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? value : '';
  } catch { return ''; }
}
export function safeMarkdownImageUrl(raw: string): string {
  const safe = safeMarkdownUrl(raw);
  return /^https?:\/\//i.test(safe) ? safe : '';
}
/** Keep the normal workspace as an upper bound; tiny viewports use internal scrolling. */
export function markdownFitHeight({ normalHeight, viewportHeight, headerHeight }: { normalHeight: number; viewportHeight: number; headerHeight: number }): number {
  const header = Number.isFinite(headerHeight) && headerHeight >= 0 ? headerHeight : 0;
  const available = Number.isFinite(viewportHeight) ? Math.max(320, viewportHeight - header - 16) : 320;
  return Math.min(Number.isFinite(normalHeight) && normalHeight > 0 ? normalHeight : available, available);
}
