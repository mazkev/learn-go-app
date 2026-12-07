import React, { useMemo } from "react";
import {
  ArrowRight,
  Flame,
  Zap,
  Award,
  CheckCircle2,
  BookOpen,
  FlaskConical,
  Briefcase,
  Search,
  Calendar,
  Sparkles,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "../../services/languageManager";
import LanguageLogo from "../common/LanguageLogo";

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function LearningDashboard({
  activeLanguage = "go",
  currentLessonId,
  progress,
  onSelectLanguageAndOpen,
  onContinueLearning,
  onNavigateTab,
  onOpenCommandPalette,
  onOpenStreakModal,
}) {
  const completedSet = useMemo(
    () => new Set(progress?.completedLessons || []),
    [progress?.completedLessons]
  );

  // Compute stats across all 6 languages
  const languageTracks = useMemo(() => {
    return SUPPORTED_LANGUAGES.map((lang) => {
      const lessons = (lang.modules || []).flatMap((m) => m.lessons || []);
      const completed = lessons.filter((l) => completedSet.has(l.id)).length;
      const total = lessons.length;
      const percent = Math.min(100, Math.round((completed / Math.max(1, total)) * 100));
      return {
        ...lang,
        completed,
        total,
        percent,
        modulesCount: (lang.modules || []).length,
      };
    });
  }, [completedSet]);

  const totalStats = useMemo(() => {
    const totalLessonsAll = languageTracks.reduce((acc, t) => acc + t.total, 0);
    const totalCompletedAll = languageTracks.reduce((acc, t) => acc + t.completed, 0);
    const overallPercent = Math.min(
      100,
      Math.round((totalCompletedAll / Math.max(1, totalLessonsAll)) * 100)
    );
    const userLevel = Math.floor((progress?.totalXP || 0) / 300) + 1;
    const xpInLevel = (progress?.totalXP || 0) % 300;
    return {
      totalLessonsAll,
      totalCompletedAll,
      overallPercent,
      userLevel,
      xpInLevel,
    };
  }, [languageTracks, progress?.totalXP]);

  const activeTrack = useMemo(
    () => languageTracks.find((t) => t.id === activeLanguage) || languageTracks[0],
    [languageTracks, activeLanguage]
  );

  const currentLessonObj = useMemo(() => {
    const lessons = (activeTrack?.modules || []).flatMap((m) => m.lessons || []);
    return lessons.find((l) => l.id === currentLessonId) || lessons[0];
  }, [activeTrack, currentLessonId]);

  // Build 12-week (84-day) GitHub-style Activity Heatmap
  const heatmapWeeks = useMemo(() => {
    const activeSet = new Set(progress?.activeDaysHistory || []);
    const today = new Date();
    const days = [];

    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = formatLocalDate(d);
      const isToday = i === 0;
      days.push({
        iso,
        active: activeSet.has(iso),
        isToday,
        label: d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      });
    }

    const weeks = [];
    for (let w = 0; w < 12; w++) {
      weeks.push(days.slice(w * 7, w * 7 + 7));
    }
    return weeks;
  }, [progress?.activeDaysHistory]);

  const badges = progress?.badges || [];

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-10 space-y-8">
      {/* 1. Hero Section: Continue Learning + Quick Actions */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 md:p-8 relative overflow-hidden">
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-15 pointer-events-none"
          style={{ backgroundColor: "var(--accent)" }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md accent-soft border font-mono text-[11px] font-semibold">
              <LanguageLogo language={activeTrack.id} size={14} />
              <span>Lanjutkan Jalur {activeTrack.name}</span>
            </div>

            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[var(--text-heading)] tracking-tight">
              {currentLessonObj?.title || `Mulai Belajar ${activeTrack.name}`}
            </h1>

            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {currentLessonObj?.summary || activeTrack.tagline}
            </p>

            <div className="flex items-center gap-2.5 pt-2 flex-wrap">
              <button
                onClick={onContinueLearning}
                className="w3-btn-green px-5 py-2.5 rounded-xl text-xs md:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <BookOpen size={15} />
                <span>Lanjutkan Materi</span>
                <ArrowRight size={15} />
              </button>

              <button
                onClick={() => onNavigateTab("labs")}
                className="px-4 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs md:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FlaskConical size={14} className="accent-text" />
                <span>Interactive Labs</span>
              </button>

              <button
                onClick={onOpenCommandPalette}
                className="px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-heading)] text-xs md:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Search size={14} />
                <span>Cari Topik</span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]">
                  ⌘K
                </kbd>
              </button>
            </div>
          </div>

          {/* Right Mini Progress Card */}
          <div className="w-full lg:w-64 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/70 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-heading)]">
                Progress {activeTrack.shortName}
              </span>
              <span className="font-mono font-bold accent-text">{activeTrack.percent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${activeTrack.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
              <span>
                {activeTrack.completed}/{activeTrack.total} pelajaran
              </span>
              <span>{activeTrack.modulesCount} modul</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Key Metrics Strip (4 Minimalist Bento Cards) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Total XP & Level</span>
            <Zap size={15} className="text-amber-500 fill-amber-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[var(--text-heading)]">
            {progress?.totalXP || 0}{" "}
            <span className="text-xs font-mono font-semibold accent-text">
              Lvl {totalStats.userLevel}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            {300 - totalStats.xpInLevel} XP ke Lvl {totalStats.userLevel + 1}
          </div>
        </div>

        <button
          onClick={onOpenStreakModal}
          className="text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-4 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Daily Streak</span>
            <Flame size={15} className="text-orange-500 fill-orange-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[var(--text-heading)]">
            {progress?.currentStreak || 1}{" "}
            <span className="text-xs font-normal text-[var(--text-muted)]">Hari</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            Rekor terbaik: {progress?.longestStreak || 1} hari
          </div>
        </button>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Pelajaran Selesai</span>
            <CheckCircle2 size={15} className="text-emerald-500" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[var(--text-heading)]">
            {totalStats.totalCompletedAll}
            <span className="text-sm font-mono font-normal text-[var(--text-muted)]">
              /{totalStats.totalLessonsAll}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono">
            {totalStats.overallPercent}% dari 6 kurikulum
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Badges Diraih</span>
            <Award size={15} className="accent-text" />
          </div>
          <div className="font-display text-2xl font-extrabold text-[var(--text-heading)]">
            {badges.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            Terbaru: {badges[badges.length - 1] || "Gopher Rookie"}
          </div>
        </div>
      </section>

      {/* 3. All 6 Language Tracks Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-heading)]">
              Jalur Kurikulum Bahasa
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Pilih bahasa untuk langsung melanjutkan di Split-Pane Live Workspace.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {languageTracks.map((track) => {
            const isCurrent = track.id === activeLanguage;
            return (
              <button
                key={track.id}
                onClick={() => onSelectLanguageAndOpen(track.id)}
                className={`group text-left rounded-xl border p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 bg-[var(--bg-surface)] ${
                  isCurrent
                    ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]"
                    : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center">
                      <LanguageLogo language={track.id} size={22} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isCurrent && (
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md accent-soft border">
                          Aktif
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {track.total} materi
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-heading)] group-hover:text-[var(--accent)] transition-colors flex items-center justify-between">
                      <span>{track.name}</span>
                      <ArrowRight
                        size={14}
                        className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all accent-text"
                      />
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2 leading-relaxed">
                      {track.tagline}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[var(--text-muted)]">
                      {track.completed}/{track.total} selesai
                    </span>
                    <span className="font-semibold text-[var(--text-heading)]">
                      {track.percent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${track.percent}%`,
                        backgroundColor: track.color,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Activity Heatmap (12 Weeks) + Badges & Quick Access */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* GitHub-style Activity Heatmap */}
        <div className="lg:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Calendar size={15} className="accent-text" />
              <h3 className="font-display text-sm font-bold text-[var(--text-heading)]">
                Aktivitas Belajar (12 Minggu Terakhir)
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {(progress?.activeDaysHistory || []).length} hari aktif tercatat
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1.5">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => (
                    <div
                      key={day.iso}
                      title={`${day.label} • ${day.active ? "Aktif belajar" : "Tidak ada aktivitas"}`}
                      className={`w-4 h-4 rounded-[4px] transition-transform hover:scale-125 ${
                        day.active
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]"
                      } ${day.isToday ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]" : ""}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
            <span>Pertahankan konsistensi minimal 1 materi per hari.</span>
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span>Kosong</span>
              <span className="w-3 h-3 rounded-[3px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]" />
              <span className="w-3 h-3 rounded-[3px] bg-[var(--accent)]" />
              <span>Aktif</span>
            </div>
          </div>
        </div>

        {/* Unlocked Badges & Interview Prep Shortcut */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="accent-text" />
              <h3 className="font-display text-sm font-bold text-[var(--text-heading)]">
                Badges & Pencapaian
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {badges.map((b, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg accent-soft border text-[11px] font-semibold"
                >
                  <Award size={11} />
                  <span>{b}</span>
                </span>
              ))}
            </div>
          </div>

          <button
            onClick={() => onNavigateTab("interview")}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-heading)] flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Briefcase size={14} className="accent-text" />
              <span>Simulasi Mock Interview</span>
            </span>
            <ArrowRight size={14} className="text-[var(--text-muted)]" />
          </button>
        </div>
      </section>
    </div>
  );
}
