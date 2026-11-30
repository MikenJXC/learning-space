"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { STUDY_HOUR_MS, type StudyHour } from "@/lib/effort-timeline";

export function StudyHourTimeline({ enteredAt, fixedEnd, embedded = false }: { enteredAt: number | null; fixedEnd?: number; embedded?: boolean }) {
  const t = useT(), anchor = useRef<number | null>(null), entry = useRef(enteredAt), retry = useRef<() => void>(() => {});
  const [data, setData] = useState<StudyHour | null>(null), [error, setError] = useState(""), [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    entry.current ??= performance.now();
    let sending = false, again = false;
    const load = async () => {
      if (sending) { again = true; return; }
      sending = true;
      try {
        const query = fixedEnd !== undefined ? `end=${fixedEnd}` : anchor.current === null ? `agoMs=${Math.max(0, Math.min(STUDY_HOUR_MS, Math.floor(performance.now() - entry.current!)))}` : `end=${anchor.current}`;
        const response = await fetch(`/api/effort/timeline?${query}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json() as StudyHour & { error?: string };
        if (!response.ok) throw new Error(result.error || "学习时间线读取失败，请重试");
        if (controller.signal.aborted) return;
        anchor.current ??= result.end;
        setData(result); setError("");
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "学习时间线读取失败，请重试");
      } finally {
        sending = false;
        if (again && !controller.signal.aborted) { again = false; void load(); }
      }
    };
    retry.current = () => void load();
    void load();
    // A reader can finish its keepalive upload just after navigation. Fetch that
    // tail without advancing the hour. Other dashboard refreshes never move it.
    const tail = window.setTimeout(() => void load(), 2500);
    const saved = () => void load();
    window.addEventListener("learning-effort-saved", saved);
    return () => { controller.abort(); window.clearTimeout(tail); window.removeEventListener("learning-effort-saved", saved); };
  }, [fixedEnd]);
  const duration = (ms: number) => t("{0}分{1}秒", { "0": Math.floor(ms / 60000), "1": Math.floor(ms / 1000) % 60 });
  const time = (value: number, seconds = false) => new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}), hourCycle: "h23" });
  const item = data?.segments.find(segment => segment.id === selected);
  const detail = item ? `${item.approximate ? t("估算") + " · " : ""}${time(item.start, true)}–${time(item.end, true)} · ${duration(item.end - item.start)}` : "";
  return <section className={embedded ? "min-w-0" : "rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7"} aria-labelledby="study-hour-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="study-hour-title" className="text-lg font-semibold">{t("这一小时的学习状态")}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{t("右端固定在打开本页时，向前展示60分钟；每段蓝线代表一次有效学习。")}</p></div>{data && <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">{t("有效学习 {0}", { "0": duration(data.activeMs) })}</p>}</div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-700">{t(error)} <button type="button" className="min-h-11 underline" onClick={() => retry.current()}>{t("重试")}</button></p>}
    {!data ? !error && <p role="status" className="py-8 text-sm text-slate-500">{t("正在读取…")}</p> : <>
      <div className="mt-8 flex justify-between text-sm text-slate-500"><span>{t("第0分钟")}</span><span>{t("第60分钟")}</span></div>
      <div className="relative mt-1 h-14" aria-label={t("最近60分钟有效学习时间线")} onPointerLeave={event => { if (event.pointerType === "mouse") setSelected(null); }}>
        <div aria-hidden="true" className="absolute inset-x-0 top-6 h-1 rounded-full bg-slate-200" />
        {data.segments.map(segment => {
          const label = `${segment.approximate ? t("估算") + " · " : ""}${time(segment.start, true)}–${time(segment.end, true)} · ${duration(segment.end - segment.start)}`;
          return <button key={segment.id} type="button" aria-label={label} aria-describedby={selected === segment.id ? "study-hour-detail" : undefined} title={label}
            className="group absolute top-1 h-12 min-w-[2px] rounded outline-offset-2 focus-visible:outline-2 focus-visible:outline-blue-600"
            style={{ left: `${(segment.start - data.start) / STUDY_HOUR_MS * 100}%`, width: `${(segment.end - segment.start) / STUDY_HOUR_MS * 100}%` }}
            onPointerEnter={() => setSelected(segment.id)} onFocus={() => setSelected(segment.id)} onBlur={() => setSelected(null)} onClick={() => setSelected(segment.id)}>
            <span className={`absolute inset-x-0 top-[18px] h-2 rounded-full transition-colors ${segment.approximate ? "bg-blue-300" : "bg-blue-600"} group-hover:bg-blue-800 group-focus-visible:bg-blue-800`} />
          </button>;
        })}
        {item && <div id="study-hour-detail" role="tooltip" className="pointer-events-none absolute -top-2 left-1/2 z-10 w-max max-w-full -translate-x-1/2 -translate-y-full rounded-xl bg-slate-900 px-4 py-3 text-center text-sm leading-6 text-white shadow-lg">
          <p>{detail}</p>{item.fullStart < data.start && <p className="text-xs text-slate-300">{t("本次从 {0} 开始，本小时内显示 {1}", { "0": time(item.fullStart, true), "1": duration(item.end - item.start) })}</p>}
        </div>}
      </div>
      <div className="flex justify-between gap-4 text-sm tabular-nums text-slate-500"><time dateTime={new Date(data.start).toISOString()}>{time(data.start)}</time><time dateTime={new Date(data.end).toISOString()}>{time(data.end)}</time></div>
      <p className="mt-4 min-h-6 text-sm leading-6 text-slate-500" role="status">{item ? detail : data.segments.length ? t("悬停、点按蓝色线段，或用Tab键选中，查看起止时间与时长。") : t("这一小时还没有有效学习记录。")}</p>
      {data.segments.some(segment => segment.approximate) && <p className="mt-2 text-xs leading-5 text-slate-400">{t("浅蓝线为旧记录估算；新版开始记录每次计时的起止，保留暂停间隙。")}</p>}
    </>}
  </section>;
}
