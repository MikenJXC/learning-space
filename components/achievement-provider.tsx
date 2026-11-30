"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Sparkles, Trophy, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { ACHIEVEMENTS, type AchievementsResponse, type AchievementState } from "@/lib/achievements";

export const ACHIEVEMENT_TOAST_MS = 4200;
type AchievementContextValue = { achievements: AchievementState[]; loaded: boolean; error: boolean; refresh: () => void };
const AchievementContext = createContext<AchievementContextValue>({ achievements: [], loaded: false, error: false, refresh: () => {} });
export const useAchievements = () => useContext(AchievementContext);

export function AchievementProvider({ accountId, children }: { accountId: string | null; children: React.ReactNode }) {
  const t = useT();
  const [achievements, setAchievements] = useState<AchievementState[]>([]);
  const [loaded, setLoaded] = useState(false), [error, setError] = useState(false);
  const [toast, setToast] = useState<{ id: number; ids: string[] } | null>(null);
  const refreshRef = useRef(() => {});
  const refresh = useCallback(() => refreshRef.current(), []);

  useEffect(() => {
    setAchievements([]); setLoaded(false); setError(false); setToast(null);
    if (!accountId) { refreshRef.current = () => {}; return; }
    let disposed = false, sending = false, rerun = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const check = async () => {
      if (disposed || document.visibilityState !== "visible") return;
      if (sending) { rerun = true; return; }
      sending = true;
      try {
        const response = await fetch("/api/achievements", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offset: -new Date().getTimezoneOffset() }), signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json() as AchievementsResponse;
        if (disposed || data.accountId !== accountId) return;
        setAchievements(data.achievements); setLoaded(true); setError(false);
        const fresh = data.newlyEarned.filter(id => ACHIEVEMENTS.some(a => a.id === id));
        if (fresh.length) setToast(current => current ? { ...current, ids: [...new Set([...current.ids, ...fresh])] } : { id: Date.now(), ids: fresh });
      } catch { if (!disposed) setError(true); }
      finally {
        sending = false;
        if (rerun && !disposed) { rerun = false; schedule(); }
      }
    };
    const schedule = () => {
      if (disposed || debounce) return;
      debounce = setTimeout(() => { debounce = undefined; void check(); }, 1200);
    };
    refreshRef.current = schedule;
    const focus = () => { if (document.visibilityState === "visible") schedule(); };
    void check();
    const interval = setInterval(focus, 45000);
    window.addEventListener("learning-effort-saved", schedule);
    window.addEventListener("learning-progress-saved", schedule);
    window.addEventListener("learning-notebook-saved", schedule);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      disposed = true; controller.abort(); clearTimeout(debounce); clearInterval(interval);
      refreshRef.current = () => {};
      window.removeEventListener("learning-effort-saved", schedule);
      window.removeEventListener("learning-progress-saved", schedule);
      window.removeEventListener("learning-notebook-saved", schedule);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [accountId]);

  // Merging another award into the current toast never prolongs its lifetime.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), ACHIEVEMENT_TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast?.id]);
  const main = toast && ACHIEVEMENTS.find(a => a.id === toast.ids[0]);
  return <AchievementContext.Provider value={{ achievements, loaded, error, refresh }}>
    {children}
    {toast && main && <div className="pointer-events-none fixed right-3 z-[100] w-[min(380px,calc(100vw-24px))]" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
      <aside key={toast.id} role="status" aria-live="polite" aria-atomic="true" className="achievement-toast pointer-events-auto relative isolate overflow-hidden rounded-2xl border border-amber-200 bg-white p-4 pr-12 text-slate-900 shadow-[0_10px_45px_#0f172a26]">
        <div aria-hidden="true" className="achievement-confetti pointer-events-none absolute inset-0 overflow-hidden">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ left: `${8 + i * 7}%`, background: ["#fbbf24", "#38bdf8", "#a78bfa", "#34d399"][i % 4], animationDelay: `${i % 4 * 55}ms`, transform: `rotate(${i * 23}deg)` }} />)}</div>
        <button type="button" aria-label={t("关闭成就提醒")} onClick={() => setToast(null)} className="absolute right-1 top-1 grid size-11 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500"><X className="size-4" /></button>
        <div className="relative flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-600"><Trophy className="size-6" /></span><div className="min-w-0">
          <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-700"><Sparkles className="size-3" />{t("成就达成")}</p>
          <h2 className="mt-1 text-base font-bold leading-6">{toast.ids.length > 1 ? t("{0}个里程碑亮起来了", { "0": toast.ids.length }) : t(main.title)}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-600">{t(main.cheer)}</p>
          {toast.ids.length > 1 && <p className="mt-1 text-xs leading-5 text-slate-500">{t(main.title)} · {t("还有{0}个小小成就，一起记在你的努力里。", { "0": toast.ids.length - 1 })}</p>}
          <a href="/effort#milestones" onClick={() => setToast(null)} className="mt-1 inline-flex min-h-8 items-center text-xs font-semibold text-blue-600 hover:underline">{t("看看我的努力成果")} →</a>
        </div></div>
      </aside>
    </div>}
  </AchievementContext.Provider>;
}
