"use client";
import { Fragment, useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Download, Minus, Trash2, X } from "lucide-react";
import { DocumentViewer } from "./document-viewer";
import { StudyNotes } from "./study-notes";
import { MindMapViewer } from "./mindmap-viewer";
import { useNotebook } from "@/lib/use-notebook";
import { useStudyEffort } from "@/lib/use-study-effort";
import { useT } from "@/lib/i18n";
import { windowDefinitions, windowKinds, windowPages, moveWindow, restoreWorkbench, PRIMARY_WINDOW_SLOTS, type WindowKind } from "@/lib/workbench";
import { downloadUrl } from "@/lib/download-url";
import type { LibraryAsset } from "@/lib/library-types";

type Props = { accountId: string; courseId: string; chapterNumber: number; source: LibraryAsset; slides?: LibraryAsset; study?: LibraryAsset; slideFiles: LibraryAsset[]; studyFiles: LibraryAsset[]; onSlide: (id: string) => void; onStudy: (id: string) => void; mobile: boolean; toolbarCollapsed?: boolean };
export function ReadingWorkbench({ accountId, courseId, chapterNumber, source, slides, study: requestedStudy, slideFiles, studyFiles, onSlide, onStudy, mobile, toolbarCollapsed = false }: Props) {
  const t = useT(), notes = useNotebook(source.id, accountId);
  const [order, setOrder] = useState<WindowKind[]>(windowKinds), [opened, setOpened] = useState<WindowKind[]>([slides ? "slides" : "study"]), [collapsed, setCollapsed] = useState<WindowKind[]>([]);
  const [page, setPage] = useState(0), [preferencesReady, setPreferencesReady] = useState(false), [mounted, setMounted] = useState<WindowKind[]>([]), [ratio, setRatio] = useState(50), [dropTarget, setDropTarget] = useState<WindowKind | null>(null);
  const [mindMapReady, setMindMapReady] = useState(false);
  const grid = useRef<HTMLDivElement>(null), nativeDrag = useRef<WindowKind | null>(null), suppressClick = useRef<WindowKind | null>(null);
  const press = useRef<{ kind: WindowKind; x: number; y: number; moved: boolean; target: WindowKind | null } | null>(null);
  const study = studyFiles.find(file => file.id === requestedStudy?.id) ?? studyFiles[0];
  const available = (kind: WindowKind) => kind === "notes" || kind === "mindmap" || !!(kind === "slides" ? slides : study);
  const primary = order.slice(0, PRIMARY_WINDOW_SLOTS);
  const groups = windowPages(primary, opened.filter(kind => available(kind) && !collapsed.includes(kind)), mobile ? 1 : 2);
  const index = Math.min(page, Math.max(0, groups.length - 1)), visible = groups[index] ?? [];
  const visibleKey = visible.join("|"), preferenceKey = `learning-workbench:${accountId}`;
  const title = (kind: WindowKind) => t(windowDefinitions.find(item => item.kind === kind)!.title);
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
      if (value && Array.isArray(value.order)) {
        const restored = restoreWorkbench(value, !!slides, !!study);
        setOrder(restored.order);
        setOpened(restored.opened);
      }
    } catch {}
    setPreferencesReady(true);
  }, [preferenceKey]);
  useEffect(() => { if (preferencesReady) try { localStorage.setItem(preferenceKey, JSON.stringify({ order, opened })); } catch {} }, [order, opened, preferenceKey, preferencesReady]);
  useEffect(() => { setMounted(old => [...new Set([...old, ...visible])]); }, [visibleKey]);
  const effort = useStudyEffort(courseId, chapterNumber, visible.map(kind => kind === "notes" ? source.id : kind === "mindmap" ? mindMapReady ? source.id : undefined : kind === "slides" ? slides?.id : study?.id).filter((id): id is string => !!id));
  const notesVisible = visible.includes("notes");
  useEffect(() => { if (notes.loaded && notesVisible) window.dispatchEvent(new CustomEvent("learning-reading-ready", { detail: { assetId: source.id } })); }, [notes.loaded, notesVisible, source.id]);

  function toggle(kind: WindowKind) {
    if (suppressClick.current === kind) { suppressClick.current = null; return; }
    if (!primary.includes(kind) || !available(kind)) return;
    if (visible.includes(kind)) { setOpened(old => old.filter(item => item !== kind)); setPage(0); return; }
    const next = opened.includes(kind) ? opened : [...opened, kind];
    setOpened(next); setCollapsed(old => old.filter(item => item !== kind));
    const pages = windowPages(primary, next.filter(item => available(item) && (item === kind || !collapsed.includes(item))), mobile ? 1 : 2);
    setPage(Math.max(0, pages.findIndex(group => group.includes(kind))));
  }
  function reorder(kind: WindowKind, target: WindowKind) {
    if (kind === target) return;
    const next = moveWindow(order, kind, target), active = next.slice(0, PRIMARY_WINDOW_SLOTS);
    const entering = active.find(item => !primary.includes(item));
    setOrder(next); setDropTarget(null);
    if (entering) {
      const nextOpened = [...new Set([...opened, entering])];
      setOpened(nextOpened); setCollapsed(old => old.filter(item => item !== entering));
      const pages = windowPages(active, nextOpened.filter(item => available(item) && (item === entering || !collapsed.includes(item))), mobile ? 1 : 2);
      setPage(Math.max(0, pages.findIndex(group => group.includes(entering))));
    } else setPage(0);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const state = press.current; if (!state) return;
    if (!state.moved && Math.hypot(event.clientX - state.x, event.clientY - state.y) < 8) return;
    state.moved = true; event.preventDefault();
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-window-toggle]")?.dataset.windowToggle;
    state.target = windowKinds.includes(target as WindowKind) ? target as WindowKind : null; setDropTarget(state.target);
  }
  function pointerEnd(event: PointerEvent<HTMLButtonElement>) {
    const state = press.current; press.current = null; setDropTarget(null);
    if (!state?.moved) return;
    event.preventDefault(); suppressClick.current = state.kind;
    if (state.target) reorder(state.kind, state.target);
  }

  function renderPane(kind: WindowKind) {
    const asset = kind === "slides" ? slides : kind === "study" ? study : undefined, files = kind === "slides" ? slideFiles : studyFiles;
    return <section data-study-asset={kind === "notes" || kind === "mindmap" ? source.id : asset?.id} aria-label={t("{0}阅读面板", { "0": title(kind) })} className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121a30]">
      <div className="flex min-h-11 shrink-0 items-center gap-2 border-b border-white/10 px-3 text-xs text-slate-400" style={{ paddingRight: toolbarCollapsed && visible.at(-1) === kind ? 60 : undefined }}>
        <strong className="shrink-0 text-slate-200">{title(kind)}</strong><span className="min-w-0 flex-1 truncate" title={asset?.fileName}>{kind === "notes" ? t("专属笔记") : kind === "mindmap" ? source.fileName : asset?.fileName}</span>
        {asset && <a aria-label={t("下载{0}原文件", { "0": title(kind) })} href={downloadUrl(asset)} download={asset.fileName} className="flex min-h-11 items-center px-1.5"><Download className="size-4" /></a>}
        {asset && <DeleteAsset asset={asset} />}
        <button aria-label={t("折叠{0}", { "0": title(kind) })} title={t("折叠{0}", { "0": title(kind) })} className="min-h-11 px-1.5" onClick={() => { setCollapsed(old => [...new Set([...old, kind])]); setPage(0); }}><Minus className="size-4" /></button>
        <button aria-label={t("关闭{0}", { "0": title(kind) })} title={t("关闭{0}", { "0": title(kind) })} className="min-h-11 px-1.5" onClick={() => { setOpened(old => old.filter(item => item !== kind)); setPage(0); }}><X className="size-4" /></button>
      </div>
      {kind !== "notes" && asset && files.length > 1 && <label className="flex shrink-0 items-center gap-2 border-b border-white/10 px-3 py-1 text-[11px] text-slate-400"><span>{t(kind === "study" ? "学习文档" : "课件")}</span><select aria-label={t(kind === "study" ? "切换学习文档" : "课件")} value={asset.id} onChange={event => (kind === "slides" ? onSlide : onStudy)(event.target.value)} className="h-10 min-w-0 flex-1 truncate rounded-lg bg-[#202739] px-2 text-sm text-white">{files.map(file => <option key={file.id} value={file.id}>{file.fileName}</option>)}</select></label>}
      <div className="min-h-0 flex-1">{kind === "notes" ? <StudyNotes notes={notes} source={source} active={notesVisible} /> : kind === "mindmap" ? <MindMapViewer source={source} onReady={setMindMapReady} /> : asset && <DocumentViewer asset={asset} variant={kind === "study" ? "light" : "dark"} />}</div>
    </section>;
  }
  return <>
    <div id="study-workbench-controls" aria-label={t("工作台")} style={{ display: toolbarCollapsed ? "none" : undefined }} className="shrink-0 overflow-x-auto border-b border-white/10 bg-[#10172a] px-2 py-1 sm:px-4"><div className="mx-auto flex max-w-[1800px] items-center gap-1.5 whitespace-nowrap">
      {order.map((kind, position) => <Fragment key={kind}>{position === PRIMARY_WINDOW_SLOTS && <span data-window-divider aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-white/25" />}<button data-window-toggle={kind} data-window-slot={position < PRIMARY_WINDOW_SLOTS ? "primary" : "extension"} aria-disabled={position >= PRIMARY_WINDOW_SLOTS || !available(kind) || undefined} aria-pressed={position < PRIMARY_WINDOW_SLOTS && opened.includes(kind) && !collapsed.includes(kind)} aria-current={visible.includes(kind) ? "page" : undefined} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight" title={t(position < PRIMARY_WINDOW_SLOTS ? "拖动调整顺序，点击打开或关闭" : "拖到竖线左侧的按钮上交换位置；也可用Alt加左方向键")} draggable className={`min-h-10 shrink-0 touch-none rounded-lg border px-3 text-xs ${dropTarget === kind ? "border-blue-400 ring-2 ring-blue-500/40" : "border-transparent"} ${visible.includes(kind) ? "bg-white text-slate-950" : opened.includes(kind) && !collapsed.includes(kind) ? "bg-white/10 text-slate-200" : "text-slate-400 hover:bg-white/10"} ${!available(kind) ? "opacity-25" : ""}`}
        onClick={() => toggle(kind)}
        onPointerDown={event => { if (event.button !== 0) return; suppressClick.current = null; press.current = { kind, x: event.clientX, y: event.clientY, moved: false, target: null }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={() => { press.current = null; setDropTarget(null); }}
        onDragStart={event => { nativeDrag.current = kind; press.current = null; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", kind); }}
        onDragOver={event => { event.preventDefault(); setDropTarget(kind); }} onDrop={event => { event.preventDefault(); if (nativeDrag.current) reorder(nativeDrag.current, kind); nativeDrag.current = null; }} onDragEnd={() => { nativeDrag.current = null; setDropTarget(null); }}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") suppressClick.current = null; if (!event.altKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return; event.preventDefault(); const target = order[order.indexOf(kind) + (event.key === "ArrowRight" ? 1 : -1)]; if (target) reorder(kind, target); }}>
        {title(kind)}{collapsed.includes(kind) ? " ↗" : ""}
      </button></Fragment>)}
      {groups.length > 1 && <div className="ml-auto flex shrink-0 items-center gap-1 text-slate-400"><button className="min-h-10 px-1 disabled:opacity-20" aria-label={t("上一组窗口")} disabled={!index} onClick={() => setPage(index - 1)}><ChevronLeft className="size-4" /></button><span className="text-[10px] tabular-nums">{index + 1}/{groups.length}</span><button className="min-h-10 px-1 disabled:opacity-20" aria-label={t("下一组窗口")} disabled={index >= groups.length - 1} onClick={() => setPage(index + 1)}><ChevronRight className="size-4" /></button></div>}
    </div></div>
    <section className="study-section min-h-0 flex-1 p-2 sm:p-3"><div ref={grid} aria-label={t("阅读窗口布局")} className="relative mx-auto grid h-full min-h-0 max-w-[1800px] gap-3" style={{ gridTemplateColumns: visible.length === 2 ? `minmax(0, ${ratio}fr) minmax(0, ${100 - ratio}fr)` : "minmax(0,1fr)", gridTemplateRows: "minmax(0,1fr)" }}>
      {!visible.length && <div className="grid h-full place-items-center rounded-2xl border border-dashed border-white/10 px-5 text-center text-sm text-slate-500">{t("窗口已收起，请在工作台选择要打开的页面。")}</div>}
      {windowKinds.map(kind => { const slot = visible.indexOf(kind); if (slot < 0 && !mounted.includes(kind)) return null; return <div key={kind} data-reader-window={kind} className="min-h-0 min-w-0" style={{ display: slot >= 0 ? "block" : "none", gridColumn: Math.max(0, slot) + 1, gridRow: 1 }}>{renderPane(kind)}</div>; })}
      {visible.length === 2 && <div role="separator" aria-label={t("调整阅读区域宽度")} aria-orientation="vertical" aria-valuenow={ratio} aria-valuemin={25} aria-valuemax={75} tabIndex={0} className="absolute inset-y-0 z-10 w-3 cursor-col-resize touch-none rounded-full bg-white/5 hover:bg-blue-400/30 focus:bg-blue-400/30" style={{ left: `calc(${ratio}% - 6px)` }} onDoubleClick={() => setRatio(50)} onKeyDown={event => { if (["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); setRatio(old => Math.max(25, Math.min(75, old + (event.key === "ArrowRight" ? 2 : -2)))); } }} onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => { if (!event.buttons || !grid.current) return; const bounds = grid.current.getBoundingClientRect(); setRatio(Math.max(25, Math.min(75, (event.clientX - bounds.left) / bounds.width * 100))); }} />}
    </div></section>
    <div className="flex min-h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 px-3 text-[11px] text-slate-400"><button type="button" onClick={effort.resume} className="min-h-8 text-left" title={t("后台或2分钟未操作时暂停；点击可继续计时")}><span className={`mr-1.5 inline-block size-1.5 rounded-full ${effort.status === "reading" ? "bg-emerald-400" : "bg-slate-500"}`} />{t(effort.status === "reading" ? "有效学习计时中" : effort.status === "offline" ? "记录暂未同步，正在重试" : effort.status === "loading" ? "打开文档后开始计时" : "已暂停计时 · 点击继续")}</button><a href="/effort" className="flex min-h-8 shrink-0 items-center text-blue-300">{t("努力成果")} ↗</a></div>
  </>;
}

function DeleteAsset({ asset }: { asset: LibraryAsset }) {
  const t = useT(), [busy, setBusy] = useState(false);
  async function remove() {
    if (busy || !window.confirm(t("永久删除“{0}”？对应笔记和思维导图也将删除，无法恢复。", { "0": asset.fileName }))) return;
    setBusy(true);
    try {
      const response = await fetch(asset.url, { method: "DELETE" }), result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "删除文件失败，请重试");
      try { localStorage.removeItem(`learning-reading:${asset.id}`); } catch {}
      window.location.reload();
    } catch (cause) { window.alert(t(cause instanceof Error ? cause.message : "删除文件失败，请重试")); setBusy(false); }
  }
  return <button aria-label={t("删除当前文件")} disabled={busy} onClick={() => void remove()} className="min-h-11 px-1.5 text-rose-300"><Trash2 className="size-3.5" /></button>;
}
