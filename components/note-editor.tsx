"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { NOTE_MAX_LENGTH, replaceNoteSelection } from "@/lib/note-editing";

export function NoteEditor({ value, disabled, active, menuRequest, onChange }: { value: string; disabled: boolean; active: boolean; menuRequest: number; onChange: (value: string) => void }) {
  const t = useT(), editor = useRef<HTMLTextAreaElement>(null), root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [hasSelection, setHasSelection] = useState(false);
  const touch = useRef(false), selection = useRef({ start: 0, end: 0 });
  const operation = useRef(0), current = useRef({ value, active, disabled });
  current.current = { value, active, disabled };
  function close() { operation.current++; setMenu(false); setBusy(false); }
  function rememberSelection() {
    if (editor.current) {
      selection.current = { start: editor.current.selectionStart, end: editor.current.selectionEnd };
      setHasSelection(selection.current.start !== selection.current.end);
    }
  }
  function open() {
    if (current.current.disabled || !current.current.active) return;
    rememberSelection(); operation.current++; setBusy(false); setMessage(""); setMenu(true);
  }
  useEffect(() => { if (menuRequest) open(); }, [menuRequest]);
  useEffect(() => {
    if (!active) { close(); editor.current?.blur(); }
  }, [active]);
  useEffect(() => () => { operation.current++; }, []);
  useEffect(() => {
    if (!menu) return;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) close(); };
    const dismiss = () => close();
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    // Mobile browsers can leave native selection popups behind on scroll/resize.
    // The touch menu is a single React-owned element with an explicit lifetime.
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", dismiss, true);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", dismiss);
    window.addEventListener("blur", dismiss);
    document.addEventListener("visibilitychange", dismiss);
    window.visualViewport?.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", dismiss, true);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("blur", dismiss);
      document.removeEventListener("visibilitychange", dismiss);
      window.visualViewport?.removeEventListener("resize", dismiss);
    };
  }, [menu]);
  async function clipboard(action: "copy" | "cut" | "paste") {
    const field = editor.current;
    if (!field || busy || disabled || !active) return;
    const token = ++operation.current, before = current.current.value, range = { ...selection.current };
    setBusy(true); setMessage("");
    try {
      let replacement = "";
      if (action === "paste") replacement = await navigator.clipboard.readText();
      else await navigator.clipboard.writeText(before.slice(range.start, range.end));
      // Never apply a delayed permission/clipboard result to a hidden or edited note.
      if (token !== operation.current || !current.current.active || current.current.disabled) return;
      if (current.current.value !== before) { setMessage(t("笔记已变化，请重新选择文字后操作。")); return; }
      if (action !== "copy") {
        const next = replaceNoteSelection(before, range.start, range.end, replacement);
        onChange(next.body);
        requestAnimationFrame(() => {
          if (token !== operation.current || !current.current.active) return;
          field.focus({ preventScroll: true }); field.setSelectionRange(next.caret, next.caret);
        });
      }
      setMenu(false);
    } catch {
      if (token === operation.current) setMessage(t("浏览器未允许访问剪贴板，请使用键盘的复制或粘贴功能。"));
    } finally { if (token === operation.current) setBusy(false); }
  }
  return <div ref={root} className="relative flex min-h-0 flex-1 flex-col">
    {menu && active && <div role="toolbar" aria-label={t("笔记编辑菜单")} className="absolute right-2 top-2 z-20 flex max-w-[calc(100%-1rem)] flex-wrap items-center rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-lg" onPointerDown={event => event.preventDefault()}>
      <button type="button" className="min-h-11 px-3" disabled={busy} onClick={() => { editor.current?.focus({ preventScroll: true }); editor.current?.select(); rememberSelection(); }}>{t("全选")}</button>
      <button type="button" className="min-h-11 px-3" disabled={busy || !hasSelection} onClick={() => void clipboard("copy")}>{t("复制")}</button>
      <button type="button" className="min-h-11 px-3" disabled={busy || !hasSelection} onClick={() => void clipboard("cut")}>{t("剪切")}</button>
      <button type="button" className="min-h-11 px-3" disabled={busy} onClick={() => void clipboard("paste")}>{t("粘贴")}</button>
      <button type="button" className="flex min-h-11 min-w-11 items-center justify-center" aria-label={t("关闭编辑菜单")} onClick={close}><X className="size-4" /></button>
    </div>}
    <textarea ref={editor} aria-label={t("自由笔记")} value={value} disabled={disabled} onChange={event => { close(); setMessage(""); onChange(event.target.value); }} maxLength={NOTE_MAX_LENGTH} placeholder={t("写下你的理解、疑问或复习提纲…")}
      onSelect={rememberSelection} onPointerDown={event => { touch.current = event.pointerType === "touch" || event.pointerType === "pen"; if (menu) close(); }}
      onContextMenu={event => {
        if (!touch.current && !window.matchMedia("(pointer: coarse)").matches) return;
        event.preventDefault();
        open();
      }}
      onBlur={event => { if (!root.current?.contains(event.relatedTarget as Node | null)) close(); }}
      className="note-editor min-h-48 w-full flex-1 resize-none rounded-xl border border-slate-200 bg-white p-4 text-base leading-7 outline-none focus:border-blue-400" />
    {message && <p role="status" className="shrink-0 px-1 pt-2 text-xs text-slate-600">{message}</p>}
  </div>;
}
