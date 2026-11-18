export function completeSidebarToolOrder(order: readonly string[], defaults: readonly string[]): string[] {
  const remaining = new Set(defaults);
  return [...order.filter((id) => remaining.delete(id)), ...remaining];
}

export function restoreSidebarToolOrder(saved: string | null, defaults: readonly string[]): string[] {
  if (saved === null) return [...defaults];

  let parsed: unknown;
  try {
    parsed = JSON.parse(saved);
  } catch {
    return [...defaults];
  }
  if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
    return [...defaults];
  }

  return completeSidebarToolOrder(parsed, defaults);
}
