"use client";
import { useState } from "react";
import { Check, Sparkles, Trophy } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { useT } from "@/lib/i18n";
import { useAchievements } from "./achievement-provider";

export function AchievementGallery() {
  const t = useT(), { achievements, loaded, error, refresh } = useAchievements();
  const [filter, setFilter] = useState("all"), [expanded, setExpanded] = useState(false);
  const states = new Map(achievements.map(a => [a.id, a]));
  const earned = achievements.filter(a => a.unlockedAt !== null).length;
  const visible = ACHIEVEMENTS.filter(a => filter === "all" || (filter === "earned") === !!states.get(a.id)?.unlockedAt);
  const shown = expanded ? visible : visible.slice(0, 12);
  return <section id="milestones" className="scroll-mt-5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Trophy className="size-5 text-amber-500" />{t("小小里程碑")}</h2><span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">{t("已点亮 {0}/{1} 项", { "0": earned, "1": ACHIEVEMENTS.length })}</span></div>
    <p className="mt-2 text-xs leading-5 text-slate-500">{t("这些成就按全部历史记录计算，不受上方日期范围影响；已获得的徽章会一直保留。阅读达末尾代表阅读位置，不代表已经掌握。")}</p>
    <div className="my-4 flex flex-wrap gap-2" aria-label={t("成就筛选")}>{[["all", "全部成就"], ["earned", "已达成"], ["pending", "待解锁"]].map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => { setFilter(value); setExpanded(false); }} className={`min-h-10 rounded-xl px-3 text-xs font-medium ${filter === value ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{t(label)}</button>)}</div>
    {error && <button onClick={refresh} className="mb-3 min-h-11 text-sm text-blue-600">{t("成就读取失败，请稍后重试")} · {t("再试一次")}</button>}
    {!loaded ? <p role="status" className="py-5 text-sm text-slate-400">{t("正在读取…")}</p> : <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{shown.map(a => {
        const state = states.get(a.id), unlocked = !!state?.unlockedAt;
        const percent = unlocked ? 100 : Math.min(100, Math.floor((state?.value ?? 0) / a.target * 100));
        return <article key={a.id} className={`min-w-0 rounded-2xl border p-4 ${unlocked ? "border-amber-200 bg-gradient-to-br from-amber-50 to-white" : "border-slate-100 bg-slate-50"}`}>
          <span className={`mb-3 inline-flex size-9 items-center justify-center rounded-xl ${unlocked ? "bg-amber-400 text-white" : "bg-slate-200 text-slate-400"}`}>{unlocked ? <Check className="size-5" /> : <Sparkles className="size-4" />}</span>
          <p className="mb-1 text-[10px] text-slate-400">{t(a.group)}</p><h3 className="break-words text-sm font-semibold">{t(a.title)}</h3>
          <p className="mt-1 min-h-10 text-xs leading-5 text-slate-500">{t(a.detail)}</p>
          <div role="progressbar" aria-label={t(a.title)} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${unlocked ? "bg-amber-400" : "bg-blue-400"}`} style={{ width: `${percent}%` }} /></div>
          <p className={`mt-2 text-[11px] ${unlocked ? "text-amber-700" : "text-slate-400"}`}>{unlocked ? t("已达成") : t("进展 {0}%", { "0": percent })}</p>
        </article>;
      })}</div>
      {!visible.length && <p className="py-5 text-sm text-slate-400">{t("暂时没有这一类成就，继续按自己的节奏来。")}</p>}
      {visible.length > 12 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} className="mt-4 min-h-11 w-full rounded-xl bg-slate-50 text-sm font-medium text-blue-600 hover:bg-blue-50">{expanded ? t("收起成就列表") : t("查看全部{0}项成就", { "0": visible.length })}</button>}
    </>}
  </section>;
}
