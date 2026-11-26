export const MARKDOWN_VIEW_KEY = 'web-kaiketsu-markdown-view-v1';
export type MarkdownView = { selectedId: string | null; mode: 'edit' | 'preview' | 'split'; ratio: number; collapsed: string[] };
export function parseMarkdownView(raw: string | null): MarkdownView {
  const defaults: MarkdownView = { selectedId: null, mode: 'split', ratio: 50, collapsed: [] };
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults;
    return { selectedId: typeof value.selectedId === 'string' ? value.selectedId : null,
      mode: ['edit', 'preview', 'split'].includes(value.mode) ? value.mode : 'split',
      ratio: typeof value.ratio === 'number' && Number.isFinite(value.ratio) ? Math.max(25, Math.min(75, value.ratio)) : 50,
      collapsed: Array.isArray(value.collapsed) ? [...new Set(value.collapsed.filter((id: unknown): id is string => typeof id === 'string'))] as string[] : [] };
  } catch { return defaults; }
}

