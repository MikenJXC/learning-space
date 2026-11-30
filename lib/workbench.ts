// Append future window types here; the first three positions remain the reading slots.
export const windowDefinitions = [
  { kind: "slides", title: "PPT" },
  { kind: "study", title: "学习文档" },
  { kind: "notes", title: "学习笔记" },
  { kind: "mindmap", title: "思维导图" },
] as const;
export type WindowKind = typeof windowDefinitions[number]["kind"];
export const windowKinds: WindowKind[] = windowDefinitions.map(item => item.kind);
export const PRIMARY_WINDOW_SLOTS = 3;
export function normalizeWindowOrder(value: unknown): WindowKind[] {
  const valid = Array.isArray(value) ? value.filter((kind): kind is WindowKind => windowKinds.includes(kind)) : [];
  return [...new Set([...valid, ...windowKinds])];
}
// A saved document-only layout must still open a reader in chapters without
// that document type. Preserve intentionally closed layouts and window order.
export function restoreWorkbench(value: { order?: unknown; opened?: unknown }, hasSlides: boolean, hasStudy: boolean) {
  let order = normalizeWindowOrder(value.order);
  const opened = Array.isArray(value.opened)
    ? [...new Set<WindowKind>(value.opened.filter((kind): kind is WindowKind => windowKinds.includes(kind)))]
    : [hasSlides ? "slides" as const : "study" as const];
  const available = (kind: WindowKind) => kind === "slides" ? hasSlides : kind === "study" ? hasStudy : true;
  if (opened.length && !order.slice(0, PRIMARY_WINDOW_SLOTS).some(kind => opened.includes(kind) && available(kind))) {
    const fallback = hasSlides ? "slides" : hasStudy ? "study" : "notes";
    if (!order.slice(0, PRIMARY_WINDOW_SLOTS).includes(fallback)) order = moveWindow(order, fallback, order[0]);
    if (!opened.includes(fallback)) opened.push(fallback);
  }
  return { order, opened };
}
export type NotebookData = { notebook: { id: string; body: string; version: number; updatedAt: number } | null };

export function moveWindow(order: WindowKind[], item: WindowKind, target: WindowKind) {
  if (item === target || !order.includes(item) || !order.includes(target)) return order;
  const from = order.indexOf(item), to = order.indexOf(target);
  // Extension windows exchange slots; the other two primary windows stay put.
  if (from >= PRIMARY_WINDOW_SLOTS || to >= PRIMARY_WINDOW_SLOTS) {
    const next = [...order]; [next[from], next[to]] = [next[to], next[from]]; return next;
  }
  const next = order.filter(k => k !== item); next.splice(order.indexOf(target), 0, item); return next;
}
export function windowPages(order: WindowKind[], opened: WindowKind[], capacity: number) {
  const available = order.filter(k => opened.includes(k));
  if (!available.length) return [];
  if (available.length <= capacity) return [available];
  // Keep the last desktop page full: three windows become AB / BC, not AB / C.
  return Array.from({ length: Math.ceil(available.length / capacity) }, (_, i) => {
    const start = Math.min(i * capacity, available.length - capacity);
    return available.slice(start, start + capacity);
  });
}
