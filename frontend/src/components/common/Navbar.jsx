import { useState, useRef, useEffect } from "react";
import {
  Menu,
  X,
  LayoutDashboard,
  BookOpen,
  FlaskConical,
  Briefcase,
  FileCode,
  Sun,
  Moon,
  Award,
  FolderSync,
  Search,
  ChevronDown,
  Check,
  Zap,
  Flame,
} from "lucide-react";

import BrandLogo from "./BrandLogo";
import LanguageLogo from "./LanguageLogo";
import { SUPPORTED_LANGUAGES } from "../../services/languageManager";

const NAV_LINKS = [
  { id: "dashboard", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { id: "tutorial", label: "Docs & Tutorial", shortLabel: "Docs", icon: BookOpen },
  { id: "labs", label: "Interactive Labs", shortLabel: "Labs", icon: FlaskConical },
  { id: "interview", label: "Interview Prep", shortLabel: "Interview", icon: Briefcase },
  { id: "cheatsheet", label: "Cheatsheet", shortLabel: "Snippets", icon: FileCode },
];

const NAV_LANGUAGES = SUPPORTED_LANGUAGES.map((lang) => {
  const lessonsCount = (lang.modules || []).reduce(
    (acc, mod) => acc + (mod.lessons?.length || 0),
    0
  );
  return {
    id: lang.id,
    name: lang.name,
    shortName: lang.shortName,
    color: lang.color,
    modules: lang.modules || [],
    lessonsCount,
    badge: `${lessonsCount} Pelajaran`,
  };
});

export default function Navbar({
  activeTab,
  setActiveTab,
  progress,
  theme,
  onToggleTheme,
  onToggleSidebar,
  isSidebarOpen,
  onOpenSyncModal,
  activeLanguage = "go",
  onSelectLanguage,
  onOpenCommandPalette,
  onOpenStreakModal,
}) {
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const langDropdownRef = useRef(null);

  const currentLang = NAV_LANGUAGES.find((l) => l.id === activeLanguage) || NAV_LANGUAGES[0];
  const activeLessonIds = new Set(
    currentLang.modules.flatMap((mod) => (mod.lessons || []).map((l) => l.id))
  );
  const completedCount = (progress?.completedLessons || []).filter((id) =>
    activeLessonIds.has(id)
  ).length;
  const progressPercent = Math.min(
    100,
    Math.round((completedCount / Math.max(1, currentLang.lessonsCount)) * 100)
  );
  const userLevel = Math.floor((progress?.totalXP || 0) / 300) + 1;
  const isLight = theme === "light";

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target)) {
        setIsLangDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 theme-navbar h-14 flex items-center px-3.5 md:px-6">
        <div className="w-full flex items-center justify-between gap-3">
          {/* Left: Mobile Toggle, Brand, Vercel-style Slash & Language Switcher */}
          <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
            {activeTab === "tutorial" && (
              <button
                onClick={onToggleSidebar}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)] lg:hidden transition-colors cursor-pointer"
                title="Toggle Sidebar Menu"
                aria-label="Toggle Sidebar Menu"
              >
                {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            )}

            {/* Brand */}
            <button
              onClick={() => setActiveTab("dashboard")}
              className="flex items-center gap-2 cursor-pointer select-none group"
              title="Kembali ke Dashboard Overview"
            >
              <BrandLogo size={26} className="group-hover:scale-105 transition-transform" />
              <span className="font-display font-extrabold text-[15px] md:text-base text-[var(--text-heading)] tracking-tight">
                M3<span className="accent-text">.learn</span>
              </span>
            </button>

            {/* Vercel-style slash divider */}
            {onSelectLanguage && (
              <>
                <span className="text-zinc-300 dark:text-zinc-700 font-light text-lg select-none hidden sm:inline">
                  /
                </span>

                {/* Language Selector Dropdown */}
                <div className="relative" ref={langDropdownRef}>
                  <button
                    onClick={() => setIsLangDropdownOpen((prev) => !prev)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-xs font-semibold text-[var(--text-heading)] transition-colors cursor-pointer border border-[var(--border-subtle)]"
                    title="Pilih Bahasa Pemrograman"
                  >
                    <LanguageLogo language={currentLang.id} size={15} />
                    <span className="font-mono text-[12px]">{currentLang.shortName}</span>
                    <ChevronDown
                      size={12}
                      className={`text-[var(--text-muted)] transition-transform duration-150 ${
                        isLangDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isLangDropdownOpen && (
                    <div className="absolute left-0 mt-2 w-60 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-xl p-1.5 z-50">
                      <div className="px-2.5 py-1.5 text-[10px] font-mono font-semibold text-[var(--text-muted)] uppercase tracking-wider border-b border-[var(--border-subtle)] mb-1">
                        Kurikulum Bahasa
                      </div>
                      {NAV_LANGUAGES.map((lang) => {
                        const isSelected = lang.id === activeLanguage;
                        return (
                          <button
                            key={lang.id}
                            onClick={() => {
                              onSelectLanguage(lang.id);
                              setIsLangDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                                : "text-[var(--text-body)] hover:bg-[var(--bg-surface-subtle)]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-6 h-6 rounded-md bg-[var(--bg-surface-subtle)] flex items-center justify-center shrink-0 border border-[var(--border-subtle)]">
                                <LanguageLogo language={lang.id} size={15} />
                              </div>
                              <div className="text-left">
                                <div className="leading-tight">{lang.name}</div>
                                <span className="text-[10px] text-[var(--text-muted)] font-normal">
                                  {lang.badge}
                                </span>
                              </div>
                            </div>
                            {isSelected && <Check size={14} className="accent-text shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Center: Clean Minimalist Docs Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1 h-14">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative h-full px-3 text-[13px] font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? "text-[var(--text-heading)] font-semibold"
                      : "text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                  }`}
                >
                  <Icon size={14} className={isActive ? "accent-text" : ""} />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Search Command Bar, Compact Stats, Sync & Theme */}
          <div className="flex items-center gap-1.5 md:gap-2">
            {onOpenCommandPalette && (
              <button
                onClick={onOpenCommandPalette}
                className="flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors cursor-pointer border border-[var(--border-subtle)] sm:min-w-[148px]"
                title="Cari Materi / Aksi Cepat (Ctrl + K)"
              >
                <span className="flex items-center gap-1.5">
                  <Search size={13} />
                  <span className="text-[12px] hidden sm:inline">Cari docs...</span>
                </span>
                <kbd className="hidden sm:inline-block text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                  ⌘K
                </kbd>
              </button>
            )}

            {/* Compact Streak Pill */}
            {onOpenStreakModal && (
              <button
                onClick={onOpenStreakModal}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-xs font-mono font-semibold text-orange-600 dark:text-orange-400 transition-colors cursor-pointer border border-[var(--border-subtle)]"
                title="Lihat Rincian Daily Learning Streak"
              >
                <Flame size={13} className="text-orange-500 fill-orange-500" />
                <span>{progress.currentStreak || 1}d</span>
              </button>
            )}

            {/* Minimalist XP & Progress Pill */}
            <div className="hidden xl:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] text-[11px] font-mono font-medium border border-[var(--border-subtle)]">
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-semibold">
                <Zap size={11} className="fill-amber-500 text-amber-500" /> {progress.totalXP}
              </span>
              <span className="h-3 w-px bg-[var(--border-subtle)]" />
              <span className="accent-text flex items-center gap-1 font-semibold">
                <Award size={11} /> Lvl {userLevel}
              </span>
              <span className="h-3 w-px bg-[var(--border-subtle)]" />
              <span className="text-[var(--text-muted)]">{progressPercent}%</span>
            </div>

            {/* Backup & Sync */}
            <button
              onClick={onOpenSyncModal}
              className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors cursor-pointer border border-[var(--border-subtle)]"
              title="Backup & Sync Progres (Ekspor / Impor JSON)"
              aria-label="Backup and Sync Progress"
            >
              <FolderSync size={15} />
            </button>

            {/* Theme Toggle */}
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors cursor-pointer border border-[var(--border-subtle)]"
              title={isLight ? "Beralih ke Dark Mode" : "Beralih ke Light Mode"}
              aria-label="Toggle Dark and Light Mode"
            >
              {isLight ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 theme-navbar border-t border-[var(--border-subtle)] px-2 py-1.5 flex items-center justify-around">
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? "accent-text font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-heading)]"
              }`}
            >
              <div className={`p-1 rounded-lg ${isActive ? "bg-[var(--accent-soft)]" : ""}`}>
                <Icon size={18} />
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
