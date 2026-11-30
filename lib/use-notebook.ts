"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NotebookData } from "./workbench";

// The containing deck is keyed by this PPT, so pending saves remain attached to it.
export function useNotebook(anchorAssetId: string, accountId: string) {
  const [data, setData] = useState<NotebookData>({ notebook: null });
  const [body, setBody] = useState(""), [status, setStatus] = useState("正在读取笔记…"), [loaded, setLoaded] = useState(false), [error, setError] = useState("");
  const state = useRef({ body: "", version: 0, dirty: false, sending: false, ready: false, alive: true, conflict: false });
  const draftKey = `learning-note-draft:${accountId}:${anchorAssetId}`;
  const save = useCallback(async () => {
    const current = state.current;
    if (!current.ready || !current.dirty || current.sending || current.conflict) return;
    current.sending = true; const snapshot = current.body;
    if (current.alive) setStatus("正在保存笔记…");
    try {
      const response = await fetch("/api/notebook", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ anchorAssetId, body: snapshot, version: current.version }), keepalive: new TextEncoder().encode(snapshot).length < 40000 });
      const result = await response.json() as { version?: number; error?: string };
      if (!response.ok) { if (response.status === 409) current.conflict = true; throw new Error(result.error || "笔记保存失败，草稿保留在本机"); }
      current.version = result.version!;
      window.dispatchEvent(new Event("learning-notebook-saved"));
      if (current.body === snapshot) {
        current.dirty = false;
        try { localStorage.removeItem(draftKey); } catch {}
        if (current.alive) { setStatus("笔记已保存"); setError(""); }
      }
    } catch (cause) { if (current.alive) { setStatus("笔记未同步"); setError(cause instanceof Error ? cause.message : "笔记保存失败，草稿保留在本机"); } }
    finally { current.sending = false; }
  }, [anchorAssetId, draftKey]);
  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/notebook?anchorAssetId=${encodeURIComponent(anchorAssetId)}`, { cache: "no-store" });
      const result = await response.json() as NotebookData & { error?: string };
      if (!response.ok) throw new Error(result.error || "笔记读取失败");
      if (!state.current.alive) return;
      setData(result); const current = state.current;
      if (!current.ready) {
        current.body = result.notebook?.body ?? ""; current.version = result.notebook?.version ?? 0;
        try {
          const draft = JSON.parse(localStorage.getItem(draftKey) ?? "null");
          if (draft && typeof draft.body === "string" && draft.body !== current.body) { current.body = draft.body; current.dirty = true; current.version = Number.isSafeInteger(draft.version) ? draft.version : current.version; }
        } catch {}
        setBody(current.body); current.ready = true;
      } else if (current.version === 0 && result.notebook && !current.sending) current.version = result.notebook.version;
      setLoaded(true); setError(""); setStatus(current.dirty ? "已恢复本机草稿，等待保存" : "笔记已保存");
    } catch (cause) { if (state.current.alive) setError(cause instanceof Error ? cause.message : "笔记读取失败"); }
  }, [anchorAssetId, draftKey]);
  useEffect(() => {
    state.current.alive = true; void load();
    const timer = setInterval(() => void save(), 1500), flush = () => void save();
    window.addEventListener("pagehide", flush); window.addEventListener("blur", flush);
    return () => { clearInterval(timer); void save(); state.current.alive = false; window.removeEventListener("pagehide", flush); window.removeEventListener("blur", flush); };
  }, [load, save]);
  function updateBody(value: string) {
    state.current.body = value; state.current.dirty = true; setBody(value); setStatus("笔记尚未保存");
    try { localStorage.setItem(draftKey, JSON.stringify({ body: value, version: state.current.version })); } catch {}
  }
  async function mergeCloud() {
    try {
      const response = await fetch(`/api/notebook?anchorAssetId=${encodeURIComponent(anchorAssetId)}`, { cache: "no-store" });
      const result = await response.json() as NotebookData;
      if (!response.ok) throw new Error("笔记读取失败");
      const remote = result.notebook?.body ?? "", local = state.current.body;
      state.current.version = result.notebook?.version ?? 0; state.current.conflict = false;
      updateBody(remote && remote !== local ? `${remote}\n\n---\n\n${local}` : local);
      setData(result); setError(""); await save();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "笔记读取失败"); }
  }
  return { ...data, body, updateBody, status, loaded, error, save, load, mergeCloud };
}
