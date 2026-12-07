import React, { useState, useMemo, useCallback } from "react";
import { Search, CheckCircle, ChevronDown, ChevronRight, X } from "lucide-react";
import { ROADMAP_MODULES } from "../../data/curriculum";
import LanguageLogo from "../common/LanguageLogo";

export default function W3Sidebar({
  currentLessonId,
  onSelectLesson,
  progress,
  isOpen,
  onCloseMobile,
  modules = ROADMAP_MODULES,
  activeLanguage = "go",
  compact = false,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedModules, setCollapsedModules] = useState({});

  const toggleModule = useCallback((modId) => {
    setCollapsedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  }, []);

  const filteredModules = useMemo(() => {
    const q = searchQuery.toLowerCase();
    if (!q) return modules;

    return modules
      .map((mod) => {
        const filteredLessons = mod.lessons.filter(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            mod.title.toLowerCase().includes(q)
        );
        return { ...mod, lessons: filteredLessons };
      })
      .filter((mod) => mod.lessons.length > 0);
  }, [searchQuery, modules]);

  const { completedInLanguage, totalInLanguage, progressPct } = useMemo(() => {
    const allLessons = modules.flatMap((m) => m.lessons || []);
    const completedSet = new Set(progress?.completedLessons || []);
    const completed = allLessons.filter((l) => completedSet.has(l.id)).length;
    const total = allLessons.length;
    return {
      completedInLanguage: completed,
      totalInLanguage: total,
      progressPct: Math.min(100, Math.round((completed / Math.max(1, total)) * 100)),
    };
  }, [modules, progress?.completedLessons]);

  const handleLessonClick = (lessonId) => {
    onSelectLesson(lessonId);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 top-14 bg-black/40 backdrop-blur-[2px] z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-14 left-0 z-40 ${
          compact ? "w-[236px]" : "w-[272px]"
        } h-[calc(100vh-56px)] theme-sidebar overflow-y-auto shrink-0 transition-all duration-200 shadow-2xl lg:shadow-none ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Sidebar Header, Mini Progress Bar & Filter Input */}
        <div className="p-3.5 border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-sidebar)]/95 backdrop-blur-md z-10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-[var(--text-heading)] flex items-center gap-2">
              <LanguageLogo language={activeLanguage} size={15} />
              <span>
                {activeLanguage === "javascript"
                  ? "JS / TS DOCS"
                  : `${activeLanguage.toUpperCase()} DOCS`}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {completedInLanguage}/{totalInLanguage}
              </span>
              <button
                onClick={onCloseMobile}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)] lg:hidden cursor-pointer"
                title="Tutup Menu"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Hairline Language Progress Bar */}
          <div className="h-1 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter topik..."
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-heading)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
        </div>

        {/* Docs Navigation Tree */}
        <nav className="p-3 space-y-4">
          {filteredModules.map((mod) => {
            const isCollapsed = collapsedModules[mod.id];
            const completedCount = mod.lessons.filter((l) =>
              progress.completedLessons.includes(l.id)
            ).length;
            const isModuleComplete =
              mod.lessons.length > 0 && completedCount === mod.lessons.length;

            return (
              <div key={mod.id} className="space-y-1">
                {/* Module Group Header */}
                <button
                  onClick={() => toggleModule(mod.id)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded-md text-left hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer select-none group"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-[12px] font-semibold text-[var(--text-heading)] truncate">
                      {mod.title}
                    </span>
                    {isModuleComplete && (
                      <CheckCircle size={12} className="accent-text shrink-0" />
                    )}
                  </div>
                  <span className="text-[var(--text-muted)] group-hover:text-[var(--text-heading)] shrink-0">
                    {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                  </span>
                </button>

                {/* Indented Tree Items */}
                {!isCollapsed && (
                  <div className="ml-2.5 pl-2.5 space-y-0.5 border-l border-[var(--border-subtle)]">
                    {mod.lessons.map((lesson) => {
                      const isActive = currentLessonId === lesson.id;
                      const isCompleted = progress.completedLessons.includes(lesson.id);

                      return (
                        <button
                          key={lesson.id}
                          onClick={() => handleLessonClick(lesson.id)}
                          className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors text-left cursor-pointer ${
                            isActive
                              ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                              : "text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)]"
                          }`}
                        >
                          {isActive && (
                            <span className="absolute -left-[11px] top-1 bottom-1 w-[2px] rounded-full bg-[var(--accent)]" />
                          )}
                          <span className="truncate pr-2">{lesson.title}</span>
                          {isCompleted && (
                            <CheckCircle
                              size={12}
                              className={`shrink-0 ${
                                isActive ? "accent-text" : "text-emerald-500/80"
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {filteredModules.length === 0 && (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              Tidak ada materi yang cocok.
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}
