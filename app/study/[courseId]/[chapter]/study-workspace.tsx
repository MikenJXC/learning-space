"use client";
import { useT } from "@/lib/i18n";
import { ReadingWorkbench } from "@/components/reading-workbench";
import { SettingsLink } from "@/components/settings-link";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LibraryResponse } from "@/lib/library-types";
import { getReadingProgress } from "@/lib/reading-progress";
import { useMobileEdition } from "@/lib/use-mobile-edition";
import { selectReadingAsset } from "@/lib/study-files";

export function StudyWorkspace({
  initialCourseId,
  initialChapterNumber,
  accountId,
}: {
  initialCourseId: string;
  initialChapterNumber: number;
  accountId: string;
}) {
  const t = useT();
  const router = useRouter();
  const [library, setLibrary] = useState<LibraryResponse>({ courses: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSlideId, setSelectedSlideId] = useState("");
  const [selectedStudyId, setSelectedStudyId] = useState("");
  const mobile = useMobileEdition();
  const [workbenchCollapsed, setWorkbenchCollapsed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/library", { cache: "no-store" });
      const data = (await response.json()) as LibraryResponse & { error?: string };
      if (!response.ok) throw new Error(data.error || t("读取章节失败"));
      setLibrary({ courses: data.courses.map((course) => ({ ...course, chapters: course.chapters.map((chapter) => ({
        ...chapter, assets: chapter.assets.map((asset) => ({ ...asset, progress: getReadingProgress(asset) })),
      })) })) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("读取章节失败"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const course = library.courses.find((item) => item.id === initialCourseId);
  const chapter = course?.chapters.find((item) => item.chapterNumber === initialChapterNumber);
  const slideFiles = chapter?.assets.filter((asset) => asset.kind === "slides") ?? [];
  const studyFiles = chapter?.assets.filter((asset) => asset.kind === "study") ?? [];
  const slides = selectReadingAsset(slideFiles, selectedSlideId);
  const study = selectReadingAsset(studyFiles, selectedStudyId);

  useEffect(() => {
    setSelectedSlideId("");
    setSelectedStudyId("");
  }, [initialCourseId, initialChapterNumber]);

  const chapters = useMemo(
    () => [...(course?.chapters ?? [])].sort((a, b) => a.chapterNumber - b.chapterNumber),
    [course],
  );

  function navigate(courseId: string, chapterNumber?: number) {
    const targetCourse = library.courses.find((item) => item.id === courseId);
    const target = chapterNumber ?? targetCourse?.chapters[0]?.chapterNumber ?? 1;
    router.push(`/study/${courseId}/${target}`);
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-[#0b1020] text-slate-300">{t("正在打开学习空间…")}</main>;
  }

  if (error || !course || !chapter || (!slides && !study)) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0b1020] px-6 text-white">
        <div className="text-center"><SettingsLink dark /><h1 className="text-2xl font-semibold">{t("这个存储单元暂时无法打开")}</h1><p className="mt-2 text-slate-400">{t(error || "章节或课件不存在")}</p><Button asChild className="mt-6"><a href="/">{t("返回课程矩阵")}</a></Button></div>
      </main>
    );
  }

  const source = slides ?? study!;
  return <main data-edition={mobile ? "mobile" : "desktop"} data-workbench-collapsed={workbenchCollapsed} className="study-shell relative flex h-dvh min-h-0 flex-col overflow-hidden bg-[#0b1020] text-white">
    <header id="study-workbench-header" style={{ display: workbenchCollapsed ? "none" : undefined }} className="study-header shrink-0 border-b border-white/10 bg-[#0d1326] py-2 pl-2 pr-14 sm:pl-4"><div className="mx-auto flex max-w-[1800px] items-center gap-2">
      <Button asChild size="icon" variant="ghost" className="size-11 shrink-0 text-slate-300 hover:bg-white/10"><a href="/" aria-label={t("返回课程矩阵")}><ArrowLeft /></a></Button>
        <label className="min-w-0 flex-1 sm:max-w-80"><span className="sr-only">{t("选择课程")}</span><select value={course.id} onChange={e => navigate(e.target.value)} className="h-11 w-full min-w-0 truncate rounded-xl border border-white/10 bg-[#202739] px-2 text-sm font-semibold">{library.courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="w-24 shrink-0 sm:w-36"><span className="sr-only">{t("选择章节")}</span><select value={chapter.chapterNumber} onChange={e => navigate(course.id, Number(e.target.value))} className="h-11 w-full truncate rounded-xl border border-white/10 bg-[#202739] px-2 text-sm font-semibold">{chapters.map(c => <option key={c.id} value={c.chapterNumber}>{c.chapterNumber === 0 ? t("课程资料") : t("第 {0} 章", { "0": c.chapterNumber })}</option>)}</select></label>
      <div className="ml-auto"><SettingsLink dark /></div>
    </div></header>
    <Button size="icon" variant="ghost" className="absolute right-2 z-40 size-11 rounded-xl border border-white/10 bg-[#17213a]/95 text-slate-200 shadow-sm backdrop-blur hover:bg-[#25314d] hover:text-white sm:right-3" style={{ top: "max(8px, env(safe-area-inset-top))" }} aria-label={t(workbenchCollapsed ? "展开工作台" : "收起工作台")} title={t(workbenchCollapsed ? "展开工作台" : "收起工作台")} aria-expanded={!workbenchCollapsed} aria-controls="study-workbench-header study-workbench-controls" onClick={() => setWorkbenchCollapsed(value => !value)}>{workbenchCollapsed ? <ChevronDown /> : <ChevronUp />}</Button>
    <ReadingWorkbench key={source.id} accountId={accountId} courseId={course.id} chapterNumber={chapter.chapterNumber} source={source} slides={slides} study={study} slideFiles={slideFiles} studyFiles={studyFiles} onSlide={setSelectedSlideId} onStudy={setSelectedStudyId} mobile={mobile} toolbarCollapsed={workbenchCollapsed} />
  </main>;
}
