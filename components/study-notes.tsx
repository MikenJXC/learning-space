"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import type { useNotebook } from "@/lib/use-notebook";
import type { LibraryAsset } from "@/lib/library-types";
import { NoteEditor } from "./note-editor";

export function StudyNotes({ notes, source, active }: { notes: ReturnType<typeof useNotebook>; source: LibraryAsset; active: boolean }) {
  const t = useT(), [menuRequest, setMenuRequest] = useState(0);
  function download() {
    const url = URL.createObjectURL(new Blob([`# ${source.fileName}\n\n${notes.body}\n`], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `${source.fileName}-notes.md`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="flex h-full min-h-0 flex-col bg-[#f8fafc] text-slate-800">
    <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2"><p className="truncate text-xs font-medium" title={source.fileName}>{t("对应课件：{0}", { "0": source.fileName })}</p><div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500"><span role="status">{t(notes.status)}</span><div className="flex gap-3"><button className="min-h-9" aria-label={t("笔记编辑菜单")} disabled={!notes.loaded} onPointerDown={event => event.preventDefault()} onClick={() => setMenuRequest(old => old + 1)}>{t("编辑菜单")}</button><button className="min-h-9 text-blue-600" disabled={!notes.loaded} onClick={() => void notes.save()}>{t("保存笔记")}</button><button className="min-h-9" disabled={!notes.loaded} onClick={download}>{t("导出笔记")}</button></div></div></div>
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto overscroll-contain p-4">
      {notes.error && <div role="alert" className="shrink-0 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700">{t(notes.error)}<button className="ml-2 min-h-9 underline" onClick={() => void (notes.loaded ? notes.save() : notes.load())}>{t("重试")}</button>{notes.loaded && <><p>{t("可先导出笔记备份；合并时会同时保留云端与本机内容。")}</p><button className="min-h-10 underline" onClick={() => void notes.mergeCloud()}>{t("合并云端笔记")}</button></>}</div>}
      <NoteEditor value={notes.body} disabled={!notes.loaded} active={active} menuRequest={menuRequest} onChange={notes.updateBody} />
    </div>
  </div>;
}
