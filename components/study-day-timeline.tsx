"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { sliceStudyWindow, STUDY_HOUR_MS, type StudyDay, type StudyHour } from "@/lib/effort-timeline";
import { StudyHourTimeline } from "./study-hour-timeline";

export function StudyDayTimeline({ enteredAt }: { enteredAt: number | null }) {
  const t = useT(), anchor = useRef<number | null>(null), entry = useRef(enteredAt), retry = useRef<() => void>(() => {});
  const [data, setData] = useState<StudyDay | null>(null), [date, setDate] = useState(""), [error, setError] = useState("");
  const [view, setView] = useState<"day" | "hour">("day"), [hour, setHour] = useState("recent");
  useEffect(() => {
    const controller = new AbortController(); entry.current ??= performance.now();
    setData(null); setError("");
    let sending = false, again = false;
    const load = async () => {
      if (sending) { again = true; return; }
      sending = true;
      try {
        const clock = anchor.current === null ? `agoMs=${Math.max(0, Math.min(STUDY_HOUR_MS, Math.floor(performance.now() - entry.current!)))}` : `end=${anchor.current}`;
        const response = await fetch(`/api/effort/timeline?scope=day&offset=${-new Date().getTimezoneOffset()}&${clock}${date ? `&date=${encodeURIComponent(date)}` : ""}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json() as StudyDay & { error?: string };
        if (!response.ok) throw new Error(result.error || "学习时间线读取失败，请重试");
        if (controller.signal.aborted) return;
        anchor.current ??= result.asOf; setData(result); setError("");
      } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "学习时间线读取失败，请重试"); }
      finally { sending = false; if (again && !controller.signal.aborted) { again = false; void load(); } }
    };
    retry.current = () => void load(); void load();
    const tail = window.setTimeout(() => void load(), 2500), saved = () => void load();
    window.addEventListener("learning-effort-saved", saved);
    return () => { controller.abort(); window.clearTimeout(tail); window.removeEventListener("learning-effort-saved", saved); };
  }, [date]);
  const duration = (ms: number) => ms >= STUDY_HOUR_MS ? t("{0}小时{1}分{2}秒", { "0": Math.floor(ms / STUDY_HOUR_MS), "1": Math.floor(ms / 60000) % 60, "2": Math.floor(ms / 1000) % 60 }) : t("{0}分{1}秒", { "0": Math.floor(ms / 60000), "1": Math.floor(ms / 1000) % 60 });
  const today = data ? new Date(data.asOf + data.offset * 60000).toISOString().slice(0, 10) : "";
  const hours = data ? Array.from({ length: 24 }, (_, index) => sliceStudyWindow(data, data.start + index * STUDY_HOUR_MS, data.start + (index + 1) * STUDY_HOUR_MS)) : [];
  const selectedHour = hour === "recent" && data?.date === today ? "recent" : String(Math.min(Math.max(0, Number(hour) || 0), 23));
  const hourText = (index: number) => `${String(index).padStart(2, "0")}:00`;
  return <section aria-labelledby="study-day-title" className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="study-day-title" className="text-lg font-semibold">{t("这一天的学习状态")}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{t("全天分成四行，每行六小时；蓝线是有效学习，空白表示未计时。悬停或点按查看时长。")}</p></div><label className="flex min-h-11 flex-wrap items-center gap-2 text-sm text-slate-600"><span>{t("查看日期")}</span><input type="date" aria-label={t("查看日期")} value={date || data?.date || ""} max={today || undefined} onChange={event => { if (event.target.value) { setDate(event.target.value); setHour("recent"); } }} className="min-h-11 max-w-full rounded-xl border border-slate-200 bg-white px-3" /></label></div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><div className="flex rounded-xl bg-slate-100 p-1" aria-label={t("时间线视图")}>{(["day", "hour"] as const).map(mode => <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)} className={`min-h-11 rounded-lg px-4 text-sm font-medium ${view === mode ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>{t(mode === "day" ? "全天总览" : "小时细看")}</button>)}</div>{data && <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">{t("当天有效学习 {0}", { "0": duration(data.activeMs) })}</p>}</div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-700">{t(error)} <button type="button" className="min-h-11 underline" onClick={() => retry.current()}>{t("重试")}</button></p>}
    {!data ? !error && <p role="status" className="py-8 text-sm text-slate-500">{t("正在读取…")}</p> : <>
      <p className="mt-4 text-xs leading-5 text-slate-500">{t("按本机时区显示，记录截至打开本页时；停留期间时间线不移动。")}</p>
      {view === "day" ? <div className="mt-6 space-y-6">{[0, 6, 12, 18].map(from => {
        const range = sliceStudyWindow(data, data.start + from * STUDY_HOUR_MS, data.start + (from + 6) * STUDY_HOUR_MS);
        return <div key={`${data.date}:${from}`}><div className="flex items-center justify-between gap-3 text-sm"><h3 className="font-medium tabular-nums text-slate-700">{hourText(from)}–{hourText(from + 6)}</h3><span className="text-blue-600">{duration(range.activeMs)}</span></div><DayTimelineRail data={range} id={`day-rail-${from}`} label={t("{0}至{1}有效学习时间线", { "0": hourText(from), "1": hourText(from + 6) })} duration={duration} /></div>;
      })}{!data.segments.length && <p className="text-sm text-slate-500">{t("这一天还没有有效学习记录。")}</p>}</div> : <div className="mt-5">
        <label className="flex flex-wrap items-center gap-3 text-sm text-slate-600"><span>{t("选择一小时")}</span><select aria-label={t("选择一小时")} value={selectedHour} onChange={event => setHour(event.target.value)} className="min-h-11 max-w-full rounded-xl border border-slate-200 bg-white px-3">{data.date === today && <option value="recent">{t("最近60分钟（打开本页前）")}</option>}{hours.map((range, index) => <option key={index} value={index} disabled={range.start >= data.asOf}>{hourText(index)}–{hourText(index + 1)} · {duration(range.activeMs)}</option>)}</select></label>
        <div className="mt-5">{selectedHour === "recent" ? <StudyHourTimeline enteredAt={enteredAt} fixedEnd={data.asOf} embedded /> : <div className="rounded-2xl border border-slate-200 p-4 sm:p-5"><div className="flex justify-between gap-3 text-sm text-slate-600"><span>{hourText(Number(selectedHour))}–{hourText(Number(selectedHour) + 1)}</span><strong className="text-blue-700">{t("有效学习 {0}", { "0": duration(hours[Number(selectedHour)].activeMs) })}</strong></div><div className="mt-5 flex justify-between text-sm text-slate-500"><span>{t("第0分钟")}</span><span>{t("第60分钟")}</span></div><DayTimelineRail key={`${data.date}:${selectedHour}`} data={hours[Number(selectedHour)]} id="day-hour-rail" label={t("所选一小时有效学习时间线")} duration={duration} />{!hours[Number(selectedHour)].segments.length && <p className="mt-2 text-sm text-slate-500">{t("这一小时还没有有效学习记录。")}</p>}</div>}</div>
      </div>}
      <p className="mt-5 text-xs leading-5 text-slate-500">{t("悬停、点按蓝色线段，或用Tab键选中，查看起止时间与时长。")}</p>{data.segments.some(segment => segment.approximate) && <p className="mt-2 text-xs leading-5 text-slate-400">{t("浅蓝线为旧记录估算；新版开始记录每次计时的起止，保留暂停间隙。")}</p>}
    </>}
  </section>;
}

function DayTimelineRail({ data, id, label, duration }: { data: StudyHour; id: string; label: string; duration: (ms: number) => string }) {
  const t = useT(), [selected, setSelected] = useState<string | null>(null);
  const time = (value: number) => new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const detail = (segment: StudyHour["segments"][number]) => `${segment.approximate ? t("估算") + " · " : ""}${time(segment.start)}–${time(segment.end)} · ${duration(segment.end - segment.start)}`;
  const active = data.segments.find(segment => segment.id === selected);
  return <div><div className="relative h-14" aria-label={label} onPointerLeave={event => { if (event.pointerType === "mouse") setSelected(null); }}>
    <div aria-hidden="true" className="absolute inset-x-0 top-6 h-1 rounded-full bg-slate-200" />
    {data.segments.map(segment => <button key={segment.id} type="button" aria-label={detail(segment)} aria-describedby={selected === segment.id ? `${id}-detail` : undefined} className="group absolute top-1 h-12 min-w-[2px] rounded outline-offset-2 focus-visible:outline-2 focus-visible:outline-blue-600" style={{ left: `${(segment.start - data.start) / (data.end - data.start) * 100}%`, width: `${(segment.end - segment.start) / (data.end - data.start) * 100}%` }} onPointerEnter={() => setSelected(segment.id)} onFocus={() => setSelected(segment.id)} onBlur={() => setSelected(null)} onClick={() => setSelected(segment.id)}><span className={`absolute inset-x-0 top-[18px] h-2 rounded-full group-hover:bg-blue-800 group-focus-visible:bg-blue-800 ${segment.approximate ? "bg-blue-300" : "bg-blue-600"}`} /></button>)}
    {active && <p id={`${id}-detail`} role="tooltip" className="pointer-events-none absolute left-1/2 top-1 z-10 w-max max-w-full -translate-x-1/2 -translate-y-full rounded-xl bg-slate-900 px-4 py-3 text-center text-sm leading-6 text-white shadow-lg">{detail(active)}</p>}
  </div><p role="status" className="min-h-5 text-xs text-slate-500">{active ? detail(active) : "\u00a0"}</p></div>;
}
