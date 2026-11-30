"use client";
import { useEffect, useRef, useState } from "react";
import { addActiveInterval, EFFORT_BUCKET_MS, EFFORT_IDLE_MS, EFFORT_MAX_GAP_MS, EFFORT_WINDOW_MS, validEffortTicks, type EffortTick } from "./study-effort";
import { appendStudySpan, validStudySpans, type StudySpan } from "./effort-timeline";

export function useStudyEffort(courseId: string, chapter: number, visibleAssetIds: string[]) {
  const visible = useRef(visibleAssetIds);
  visible.current = visibleAssetIds;
  const wake = useRef(() => {});
  const [status, setStatus] = useState<"reading" | "paused" | "loading" | "offline">("loading");
  useEffect(() => {
    const sessionId = crypto.randomUUID(), queue = new Map<number, EffortTick>(), acknowledged = new Map<number, number>();
    const spans = new Map<number, StudySpan>(), acknowledgedSpans = new Map<number, number>();
    let openSpan: number | null = null, nextSpan = 1;
    const ready = new Set<string>();
    const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const monotonic = () => Math.floor(performance.now());
    let clock: { server: number; mono: number } | null = null, clockReady = false, calibrating = false;
    let lastInteraction = monotonic(), lastSample = lastInteraction, lastServer = 0, wasActive = false;
    let activeAsset = "", sending = false, flushAgain = false, forcePartial = false, disposed = false, failed = false;
    const serverNow = () => clock ? Math.floor(clock.server + monotonic() - clock.mono) : 0;
    const sample = () => {
      const mono = monotonic(), now = serverNow(), delta = mono - lastSample;
      // Credit only an interval that began in a readable foreground state.
      // Never turn a long suspended timer into study time.
      if (clockReady && wasActive && delta > 0 && delta <= EFFORT_MAX_GAP_MS) {
        const end = Math.min(now, lastServer + Math.max(0, lastInteraction + EFFORT_IDLE_MS - lastSample));
        addActiveInterval(queue, lastServer, end, activeAsset);
        openSpan = appendStudySpan(spans, openSpan, nextSpan, lastServer, end, activeAsset);
        if (openSpan === nextSpan) nextSpan++;
      } else if (delta > EFFORT_MAX_GAP_MS) {
        openSpan = null;
      }
      lastSample = mono; lastServer = now;
      if (!visible.current.includes(activeAsset)) activeAsset = visible.current[0] ?? "";
      const available = ready.has(activeAsset);
      wasActive = clockReady && available && document.visibilityState === "visible" && (mobile || document.hasFocus()) && mono - lastInteraction < EFFORT_IDLE_MS;
      if (!wasActive) openSpan = null;
      if (!disposed) setStatus(!clockReady ? failed ? "offline" : "loading" : !available ? "loading" : failed ? "offline" : wasActive ? "reading" : "paused");
    };
    const calibrate = async () => {
      if (calibrating || disposed || document.visibilityState !== "visible") return;
      calibrating = true; clockReady = false; wasActive = false; openSpan = null;
      const sent = monotonic();
      try {
        const response = await fetch("/api/effort?clock=1", { cache: "no-store" });
        const data = await response.json() as { serverNow?: number };
        const received = monotonic();
        if (!response.ok || !Number.isSafeInteger(data.serverNow) || received - sent > 4000) throw new Error("clock");
        if (disposed) return;
        clock = { server: data.serverNow!, mono: (sent + received) / 2 };
        clockReady = true; failed = false; lastSample = received; lastServer = serverNow(); sample();
      } catch { failed = true; if (!disposed) setStatus("offline"); }
      finally { calibrating = false; }
    };
    const flush = async (final = false) => {
      if (final) forcePartial = true;
      if (sending) { flushAgain = true; return; }
      if (!clock) { void calibrate(); return; }
      const now = serverNow();
      for (const [bucket, tick] of queue) {
        if (bucket < now - EFFORT_WINDOW_MS + EFFORT_BUCKET_MS || (bucket + EFFORT_BUCKET_MS < now && acknowledged.get(bucket) === tick.activeMs)) {
          queue.delete(bucket); acknowledged.delete(bucket);
        }
      }
      for (const [number, span] of spans) {
        if (span.lastAt < now - EFFORT_WINDOW_MS || (number !== openSpan && acknowledgedSpans.get(number) === span.lastAt)) {
          spans.delete(number); acknowledgedSpans.delete(number);
        }
      }
      // Routine sync sends settled slots; leaving the reader also flushes the
      // partial slot. This avoids rejecting a slot a few milliseconds too soon.
      const includePartial = forcePartial; forcePartial = false;
      const ticks = [...queue.values()].filter(t => acknowledged.get(t.bucketStart) !== t.activeMs && (includePartial || t.bucketStart + EFFORT_BUCKET_MS <= now - 2000)).map(t => ({ ...t }));
      const dirtySpans = [...spans.values()].filter(span => acknowledgedSpans.get(span.number) !== span.lastAt);
      const pendingSpans = dirtySpans.slice(0, 40).map(span => ({ ...span }));
      if (dirtySpans.length > 40) flushAgain = true;
      if (!ticks.length && !pendingSpans.length) return;
      sending = true;
      try {
        const response = await fetch("/api/effort", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, ticks, spans: pendingSpans }), keepalive: true });
        failed = !response.ok;
        if (response.ok) {
          for (const tick of ticks) acknowledged.set(tick.bucketStart, tick.activeMs);
          for (const span of pendingSpans) acknowledgedSpans.set(span.number, span.lastAt);
          window.dispatchEvent(new Event("learning-effort-saved"));
        } else if (response.status === 400) {
          const rejected = await response.json() as { serverNow?: number };
          if (Number.isSafeInteger(rejected.serverNow)) for (const [bucket, tick] of queue) {
            if (!validEffortTicks([tick], rejected.serverNow!)) { queue.delete(bucket); acknowledged.delete(bucket); }
          }
          if (Number.isSafeInteger(rejected.serverNow)) for (const [number, span] of spans) {
            if (!validStudySpans([span], rejected.serverNow!)) { spans.delete(number); acknowledgedSpans.delete(number); if (openSpan === number) openSpan = null; }
          }
          if (!disposed) void calibrate();
        }
      } catch { failed = true; }
      finally {
        sending = false;
        // A navigation/close during an in-flight request must still send the
        // last unsent seconds after that request completes.
        if (flushAgain) { flushAgain = false; void flush(); }
      }
    };
    const interact = (event?: Event) => {
      sample();
      lastInteraction = monotonic();
      const target = event?.target instanceof Element ? event.target.closest<HTMLElement>("[data-study-asset]") : null;
      if (target?.dataset.studyAsset && visible.current.includes(target.dataset.studyAsset)) activeAsset = target.dataset.studyAsset;
      sample(); if (!clockReady) void calibrate();
    };
    wake.current = () => interact();
    const rendered = (event: Event) => { sample(); const id = (event as CustomEvent<{ assetId: string }>).detail?.assetId; if (id) ready.add(id); sample(); };
    const suspend = () => { sample(); wasActive = false; openSpan = null; void flush(true); clockReady = false; };
    const focus = () => { wasActive = false; openSpan = null; lastInteraction = monotonic(); void calibrate(); };
    const visibility = () => { if (document.visibilityState === "visible") focus(); else suspend(); };
    const blur = () => { if (!mobile || document.visibilityState !== "visible") suspend(); };
    const events = ["pointerdown", "pointermove", "wheel", "keydown", "touchstart", "scroll"];
    for (const event of events) document.addEventListener(event, interact, { capture: true, passive: true });
    window.addEventListener("learning-reading-ready", rendered);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", blur); window.addEventListener("focus", focus); window.addEventListener("pagehide", suspend); window.addEventListener("pageshow", focus);
    const timer = window.setInterval(sample, 1000), sync = window.setInterval(() => { if (!clockReady) void calibrate(); void flush(); }, 15000);
    void calibrate();
    return () => {
      sample(); disposed = true; wasActive = false; void flush(true);
      clearInterval(timer); clearInterval(sync);
      for (const event of events) document.removeEventListener(event, interact, true);
      window.removeEventListener("learning-reading-ready", rendered);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", blur); window.removeEventListener("focus", focus); window.removeEventListener("pagehide", suspend); window.removeEventListener("pageshow", focus);
    };
  }, [courseId, chapter]);
  return { status, resume: () => wake.current() };
}
