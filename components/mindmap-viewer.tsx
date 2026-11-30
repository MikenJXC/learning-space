"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, ImagePlus, LoaderCircle, Maximize, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import type { LibraryAsset } from "@/lib/library-types";
import type { MindMapImage } from "@/lib/mindmap-types";
import { MAX_SLIDE_IMAGE_BYTES, slideImageInfo } from "@/lib/slide-images";

export function MindMapViewer({ source, onReady }: { source: LibraryAsset; onReady: (ready: boolean) => void }) {
  const t = useT();
  const [image, setImage] = useState<MindMapImage | null>(null), [busy, setBusy] = useState(true), [error, setError] = useState("");
  const [viewport, setViewport] = useState({ width: 0, height: 0 }), [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const reader = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null), sequence = useRef(0);
  const renderedImage = useRef<string | null>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const endpoint = `/api/mindmaps/${encodeURIComponent(source.id)}`;
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setBusy(true); setError(""); onReady(false);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = await response.json() as { image: MindMapImage | null; error?: string };
      if (!response.ok) throw new Error(data.error || "思维导图读取失败，请重试");
      if (current === sequence.current) {
        setImage(data.image); setZoom(null);
        if (data.image?.url === renderedImage.current) onReady(true);
        else setNatural(null);
      }
    } catch (cause) { if (current === sequence.current) setError(cause instanceof Error ? cause.message : "思维导图读取失败，请重试"); }
    finally { if (current === sequence.current) setBusy(false); }
  }, [endpoint, onReady]);
  useEffect(() => { void load(); return () => { sequence.current++; }; }, [load]);
  useEffect(() => {
    if (!reader.current) return;
    const observer = new ResizeObserver(([entry]) => { setViewport({ width: entry.contentRect.width, height: entry.contentRect.height }); setZoom(null); });
    observer.observe(reader.current);
    return () => observer.disconnect();
  }, []);
  const width = natural?.width ?? image?.width ?? 1, height = natural?.height ?? image?.height ?? 1;
  const fit = Math.max(.001, Math.min((viewport.width - 32) / width, (viewport.height - 32) / height));
  const scale = zoom ?? fit;
  function fitWindow() { setZoom(null); reader.current?.scrollTo({ left: 0, top: 0 }); }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > MAX_SLIDE_IMAGE_BYTES) { setError("请选择 PNG 或 JPG 思维导图图片（最多 16 MB）"); return; }
    const current = ++sequence.current;
    setBusy(true); setError(""); onReady(false);
    try {
      if (!slideImageInfo(new Uint8Array(await file.arrayBuffer()))) throw new Error("请选择 PNG 或 JPG 思维导图图片（最多 16 MB）");
      const response = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) }, body: file });
      const data = await response.json() as { image: MindMapImage; error?: string };
      if (!response.ok) throw new Error(data.error || "思维导图保存失败，请重试");
      if (current === sequence.current) { setImage(data.image); setNatural(null); fitWindow(); }
    } catch (cause) { if (current === sequence.current) { setError(cause instanceof Error ? cause.message : "思维导图保存失败，请重试"); onReady(!!image && renderedImage.current === image.url); } }
    finally { if (current === sequence.current) setBusy(false); }
  }
  return <div className="relative flex h-full min-h-0 flex-col bg-[#080d19] text-slate-200">
    <input ref={fileInput} type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" className="hidden" aria-label={t("上传思维导图图片")} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void upload(file); }} />
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-white/10 bg-[#121a30] px-2 py-1">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label={t("缩小思维导图")} disabled={!image || scale <= .001} onClick={() => setZoom(Math.max(.001, scale / 1.3))} className="size-10 hover:bg-white/10 hover:text-white"><Minus /></Button>
        <span aria-live="polite" className="min-w-11 text-center text-xs tabular-nums">{image ? `${Math.round(scale * 100)}%` : "—"}</span>
        <Button variant="ghost" size="icon" aria-label={t("放大思维导图")} disabled={!image || scale >= 8} onClick={() => setZoom(Math.min(8, scale * 1.3))} className="size-10 hover:bg-white/10 hover:text-white"><Plus /></Button>
        <Button variant="ghost" size="icon" title={t("适合窗口")} aria-label={t("适合窗口")} disabled={!image} onClick={fitWindow} className="size-10 hover:bg-white/10 hover:text-white"><Maximize /></Button>
      </div>
      <div className="flex items-center gap-1">
        {image && <a href={`${image.url}&download=1`} download={image.fileName} aria-label={t("下载思维导图图片")} title={t("下载思维导图图片")} className="grid size-10 place-items-center rounded-lg hover:bg-white/10"><Download className="size-4" /></a>}
        <Button variant="ghost" size="icon" disabled={busy} title={t(image ? "更换思维导图图片" : "上传思维导图图片")} aria-label={t(image ? "更换思维导图图片" : "上传思维导图图片")} onClick={() => fileInput.current?.click()} className="size-10 hover:bg-white/10 hover:text-white"><ImagePlus /></Button>
      </div>
    </div>
    {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-2 bg-rose-400/10 px-3 py-2 text-xs text-rose-200"><span>{t(error)}</span><button className="min-h-9 shrink-0 underline" onClick={() => void load()}>{t("再试一次")}</button></div>}
    <div ref={reader} tabIndex={0} aria-label={t("思维导图画布")} className="relative min-h-0 flex-1 overflow-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
      onPointerDown={event => {
        if (event.pointerType !== "mouse" || event.button !== 0 || scale <= fit || !reader.current) return;
        event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
        pan.current = { x: event.clientX, y: event.clientY, left: reader.current.scrollLeft, top: reader.current.scrollTop };
      }} onPointerMove={event => {
        const state = pan.current; if (!state || !reader.current) return;
        reader.current.scrollLeft = state.left - event.clientX + state.x; reader.current.scrollTop = state.top - event.clientY + state.y;
      }} onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}>
      {image ? <div className="flex min-h-full w-max min-w-full p-4"><img key={image.url} src={image.url} alt={t("{0}的思维导图", { "0": source.fileName })} draggable={false} className="m-auto block max-w-none shrink-0 select-none object-contain" style={{ width: width * scale, height: height * scale, cursor: scale > fit ? "grab" : undefined }}
        onLoad={event => { renderedImage.current = image.url; setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight }); onReady(true); window.dispatchEvent(new CustomEvent("learning-reading-ready", { detail: { assetId: source.id } })); }}
        onError={() => { renderedImage.current = null; setError("思维导图图片无法显示，请重新上传"); onReady(false); }} /></div> : !busy && <div className="grid h-full place-items-center px-6 text-center"><div><ImagePlus className="mx-auto size-9 text-slate-500" /><h3 className="mt-4 font-semibold">{t("尚未上传思维导图")}</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-slate-400">{t("上传当前PPT对应的导图图片，支持PNG和JPG。图片会跟随这份PPT保存，可缩放查看。")}</p><Button className="mt-4" onClick={() => fileInput.current?.click()}><ImagePlus />{t("上传思维导图图片")}</Button></div></div>}
    </div>
    {busy && <div role="status" className="absolute inset-x-0 bottom-0 top-12 grid place-items-center bg-[#080d19]/80 text-sm text-slate-400"><span className="flex items-center gap-2"><LoaderCircle className="size-4 animate-spin" />{t("正在读取…")}</span></div>}
  </div>;
}
