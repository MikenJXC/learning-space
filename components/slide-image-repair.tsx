"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, LoaderCircle } from "lucide-react";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MAX_SLIDE_IMAGE_BYTES, type SlideImage } from "@/lib/slide-images";

export function useSlideImages(assetId: string) {
  const [images, setImages] = useState<SlideImage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setImages([]); setLoaded(false); setLoadError(false);
    void fetch(`/api/slide-images/${encodeURIComponent(assetId)}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json() as { images: SlideImage[] };
        if (!controller.signal.aborted) setImages(data.images);
      }).catch(() => { if (!controller.signal.aborted) setLoadError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoaded(true); });
    return () => controller.abort();
  }, [assetId]);
  const update = useCallback((page: number, image: SlideImage | null) => {
    setImages(current => [...current.filter(item => item.page !== page), ...(image ? [image] : [])]);
  }, []);
  return { images, loaded, loadError, update };
}

export function SlideImageRepair({ assetId, page, image, disabled, onChange }: {
  assetId: string; page: number; image?: SlideImage; disabled: boolean;
  onChange: (page: number, image: SlideImage | null) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function save(remove: boolean) {
    const target = page;
    setBusy(true); setError("");
    try {
      const body = new FormData();
      if (file) body.set("image", file);
      const response = await fetch(`/api/slide-images/${encodeURIComponent(assetId)}/${target}`, {
        method: remove ? "DELETE" : "PUT", ...(remove ? {} : { body }),
      });
      const data = await response.json() as { error?: string; image: SlideImage };
      if (!response.ok) throw new Error(data.error || "页面截图保存失败，请重试");
      onChange(target, remove ? null : data.image);
      setOpen(false); setFile(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "页面截图保存失败，请重试"); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="ghost" size="icon" title={t("替换当前页截图")} aria-label={t("替换当前页截图")} disabled={disabled}
      onClick={() => { setFile(null); setError(""); setValid(false); setOpen(true); }}
      className="size-11 text-slate-200 hover:bg-white/10 hover:text-white"><ImagePlus /></Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("替换第 {0} 页预览", { "0": page })}</DialogTitle>
          <DialogDescription>{t("上传 PowerPoint 等应用中正确显示的完整页面截图，或将该页导出为 PNG。只替换这一页的在线预览，不修改原课件。")}</DialogDescription>
        </DialogHeader>
        <label className="grid gap-2 text-sm font-medium">{t("页面图片（PNG / JPG，最多 16 MB）")}
          <input type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" disabled={busy} className="block w-full rounded-md border p-2 text-sm"
            onChange={event => {
              const selected = event.target.files?.[0] ?? null;
              setValid(false); setError("");
              if (selected && (selected.size > MAX_SLIDE_IMAGE_BYTES || !/\.(png|jpe?g)$/i.test(selected.name))) {
                setFile(null); setError("请选择完整的 PNG 或 JPG 页面图片（最多 16 MB）"); return;
              }
              setFile(selected);
            }} />
        </label>
        {(preview || image) && <img src={preview || image!.url} alt={t("页面截图预览")} className="max-h-[45dvh] w-full rounded border bg-slate-100 object-contain"
          onLoad={event => {
            if (!preview) return;
            const img = event.currentTarget;
            const okay = img.naturalWidth >= 100 && img.naturalHeight >= 100 && img.naturalWidth <= 16384 && img.naturalHeight <= 16384 && img.naturalWidth * img.naturalHeight <= 40_000_000;
            setValid(okay); if (!okay) setError("图片尺寸无效，请上传完整页面截图");
          }} onError={() => { setValid(false); setError("图片无法读取，请重新选择"); }} />}
        <p className="text-xs text-muted-foreground">{t("请确认公式、图片和四周内容完整，勿包含工具栏。保存后手机和电脑都会显示此图，翻页、缩放和阅读进度保持不变。")}</p>
        {error && <p role="alert" className="text-sm text-red-600">{t(error)}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {image && <Button variant="outline" disabled={busy} onClick={() => void save(true)}>{t("恢复原始预览")}</Button>}
          <Button disabled={!file || !valid || busy} onClick={() => void save(false)}>{busy && <LoaderCircle className="size-4 animate-spin" />}{t("保存页面截图")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
