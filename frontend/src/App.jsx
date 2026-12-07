import React, { useState, useEffect, Suspense, lazy, useCallback, useMemo } from "react";
import Navbar from "./components/common/Navbar";
import W3Sidebar from "./components/w3layout/W3Sidebar";
import W3TutorialReader from "./components/w3layout/W3TutorialReader";
import LoadingSpinner from "./components/common/LoadingSpinner";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { useLearningProgress } from "./store/learningStore";
import { getLanguageConfig, SUPPORTED_LANGUAGES } from "./services/languageManager";

// Code-split heavy views with React.lazy
const LearningDashboard = lazy(() => import("./components/dashboard/LearningDashboard"));
const W3TryItStudio = lazy(() => import("./components/w3layout/W3TryItStudio"));
const LiveWorkspacePane = lazy(() => import("./components/w3layout/LiveWorkspacePane"));
const LabsHub = lazy(() => import("./components/labs/LabsHub"));
const InterviewPrepLab = lazy(() => import("./components/interview/InterviewPrepLab"));
const CheatSheet = lazy(() => import("./components/cheatsheet/CheatSheet"));
const BackupSyncModal = lazy(() => import("./components/sync/BackupSyncModal"));
const CommandPaletteModal = lazy(() => import("./components/common/CommandPaletteModal"));
const StreakDetailModal = lazy(() => import("./components/common/StreakDetailModal"));
const MobileLearningHub = lazy(() => import("./components/mobile/MobileLearningHub"));

const THEME_STORAGE_KEY = "w3_golearn_theme";
const LANG_STORAGE_KEY = "w3_active_language";
const LAST_LESSONS_STORAGE_KEY = "m3_last_lessons_v1";
const SPLIT_WIDTH_STORAGE_KEY = "m3_split_width_v1";
const DEFAULT_SPLIT_WIDTH = 460;
const MIN_SPLIT_WIDTH = 320;
const MAX_SPLIT_WIDTH = 760;
const VALID_TABS = new Set(["dashboard", "tutorial", "labs", "interview", "cheatsheet"]);
const VALID_LANGS = new Set(SUPPORTED_LANGUAGES.map((l) => l.id));

function readLastLessonsMap() {
  try {
    const raw = localStorage.getItem(LAST_LESSONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {}
  return {};
}

function saveLastLessonForLang(langId, lessonId) {
  try {
    const map = readLastLessonsMap();
    map[langId] = lessonId;
    localStorage.setItem(LAST_LESSONS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function findValidLessonId(langId, candidateId) {
  const cfg = getLanguageConfig(langId);
  const allLessons = (cfg.modules || []).flatMap((m) => m.lessons || []);
  if (candidateId && allLessons.some((l) => l.id === candidateId)) {
    return candidateId;
  }
  const savedMap = readLastLessonsMap();
  if (savedMap[langId] && allLessons.some((l) => l.id === savedMap[langId])) {
    return savedMap[langId];
  }
  return allLessons[0]?.id || "1-1";
}

function parseHashRoute() {
  const hash = (window.location.hash || "").replace(/^#\/?/, "").trim();
  if (!hash) return null;
  const parts = hash.split("/").filter(Boolean);
  if (parts.length === 0) return null;

  const first = parts[0].toLowerCase();
  if (VALID_TABS.has(first)) {
    if (first === "tutorial") {
      const lang = parts[1] && VALID_LANGS.has(parts[1].toLowerCase()) ? parts[1].toLowerCase() : null;
      const lessonId = parts[2] || null;
      return { tab: "tutorial", lang, lessonId };
    }
    return { tab: first, lang: null, lessonId: null };
  }

  // Shorthand support: #/sql/sql-5-1
  if (VALID_LANGS.has(first)) {
    return { tab: "tutorial", lang: first, lessonId: parts[1] || null };
  }
  return null;
}

export default function App() {
  const initialRoute = useMemo(() => parseHashRoute(), []);

  const [activeTab, setActiveTab] = useState(() => initialRoute?.tab || "dashboard");
  const [mobileTutorialMode, setMobileTutorialMode] = useState("hub"); // "hub" | "reader"
  const [activeLanguage, setActiveLanguage] = useState(() => {
    if (initialRoute?.lang) return initialRoute.lang;
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved && VALID_LANGS.has(saved)) return saved;
    } catch {}
    return "go";
  });

  const langConfig = getLanguageConfig(activeLanguage);
  const activeModules = langConfig.modules;

  const [currentLessonId, setCurrentLessonId] = useState(() =>
    findValidLessonId(activeLanguage, initialRoute?.lessonId)
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [tryItCode, setTryItCode] = useState(null);
  const [isTryItMode, setIsTryItMode] = useState(false);
  const [isSplitEditorOpen, setIsSplitEditorOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1280;
    }
    return true;
  });
  const [splitEditorWidth, setSplitEditorWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(SPLIT_WIDTH_STORAGE_KEY));
      if (!isNaN(saved) && saved >= MIN_SPLIT_WIDTH && saved <= MAX_SPLIT_WIDTH) {
        return saved;
      }
    } catch {}
    return DEFAULT_SPLIT_WIDTH;
  });
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [workspaceOverrideCode, setWorkspaceOverrideCode] = useState(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isStreakModalOpen, setIsStreakModalOpen] = useState(false);

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved) return saved;
    } catch {}
    return "light";
  });

  const allLessonsFlat = useMemo(
    () => (activeModules || []).flatMap((m) => m.lessons || []),
    [activeModules]
  );

  const currentLessonObj = useMemo(
    () => allLessonsFlat.find((l) => l.id === currentLessonId) || allLessonsFlat[0],
    [allLessonsFlat, currentLessonId]
  );

  // Sync URL Hash with current state (enables bookmarking & browser Back/Forward)
  useEffect(() => {
    const nextHash =
      activeTab === "tutorial"
        ? `#/tutorial/${activeLanguage}/${currentLessonId}`
        : `#/${activeTab}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash);
    }
    if (activeTab === "tutorial" && currentLessonId) {
      saveLastLessonForLang(activeLanguage, currentLessonId);
    }
  }, [activeTab, activeLanguage, currentLessonId]);

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHashRoute();
      if (!parsed) return;
      setActiveTab(parsed.tab);
      setIsTryItMode(false);
      if (parsed.lang) {
        setActiveLanguage(parsed.lang);
        setCurrentLessonId(findValidLessonId(parsed.lang, parsed.lessonId));
        setWorkspaceOverrideCode(null);
      } else if (parsed.lessonId) {
        setCurrentLessonId(findValidLessonId(activeLanguage, parsed.lessonId));
        setWorkspaceOverrideCode(null);
      }
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [activeLanguage]);

  const {
    progress,
    markLessonComplete,
    recordQuizResult,
    importProgress,
    resetAllProgress,
  } = useLearningProgress();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-lang", activeLanguage);
  }, [activeLanguage]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const handleSelectLanguage = useCallback((langId) => {
    setActiveLanguage(langId);
    setWorkspaceOverrideCode(null);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, langId);
    } catch {}
    setCurrentLessonId(findValidLessonId(langId, null));
  }, []);

  const handleSelectLanguageAndOpenTutorial = useCallback((langId) => {
    handleSelectLanguage(langId);
    setActiveTab("tutorial");
    setIsTryItMode(false);
    setMobileTutorialMode("reader");
  }, [handleSelectLanguage]);

  // Drag-to-Resize Split-Pane Live Workspace Handler
  const handleStartSplitResize = useCallback((e) => {
    e.preventDefault();
    setIsResizingSplit(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const handleMouseMove = (moveEvent) => {
      const maxAllowed = Math.min(MAX_SPLIT_WIDTH, Math.floor(window.innerWidth * 0.58));
      const nextWidth = Math.max(
        MIN_SPLIT_WIDTH,
        Math.min(maxAllowed, window.innerWidth - moveEvent.clientX)
      );
      setSplitEditorWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizingSplit(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      setSplitEditorWidth((latest) => {
        try {
          localStorage.setItem(SPLIT_WIDTH_STORAGE_KEY, String(latest));
        } catch {}
        return latest;
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, []);

  const handleResetSplitWidth = useCallback(() => {
    setSplitEditorWidth(DEFAULT_SPLIT_WIDTH);
    try {
      localStorage.setItem(SPLIT_WIDTH_STORAGE_KEY, String(DEFAULT_SPLIT_WIDTH));
    } catch {}
  }, []);

  const handleSelectLesson = useCallback((lessonId, openReader = false) => {
    setCurrentLessonId(lessonId);
    setWorkspaceOverrideCode(null);
    setIsTryItMode(false);
    if (openReader) {
      setMobileTutorialMode("reader");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Desktop: load directly into Split-Pane Live Workspace; Mobile: open full-screen TryIt Studio
  const handleOpenTryIt = useCallback((codeSnippet) => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024 && activeTab === "tutorial") {
      setWorkspaceOverrideCode(codeSnippet);
      setIsSplitEditorOpen(true);
      setIsTryItMode(false);
    } else {
      setTryItCode(codeSnippet);
      setIsTryItMode(true);
    }
  }, [activeTab]);

  const handleLoadSnippetToTryIt = useCallback((codeSnippet) => {
    setTryItCode(codeSnippet);
    setActiveTab("tutorial");
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setWorkspaceOverrideCode(codeSnippet);
      setIsSplitEditorOpen(true);
      setIsTryItMode(false);
    } else {
      setIsTryItMode(true);
    }
  }, []);

  // Global Keyboard Shortcuts: Ctrl+K (Command Palette), Ctrl+\ (Split Editor), Alt+←/→ (Prev/Next Lesson)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setIsSplitEditorOpen((prev) => !prev);
        return;
      }

      if (e.altKey && activeTab === "tutorial" && !isTryItMode) {
        const idx = allLessonsFlat.findIndex((l) => l.id === currentLessonId);
        if (e.key === "ArrowLeft" && idx > 0) {
          e.preventDefault();
          handleSelectLesson(allLessonsFlat[idx - 1].id);
        } else if (e.key === "ArrowRight" && idx !== -1 && idx < allLessonsFlat.length - 1) {
          e.preventDefault();
          handleSelectLesson(allLessonsFlat[idx + 1].id);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [activeTab, isTryItMode, allLessonsFlat, currentLessonId, handleSelectLesson]);

  // Dynamic SEO Page Title and Description based on active view
  useEffect(() => {
    let title = "M3.learn • Platform Belajar Pemrograman & Arsitektur Interaktif";
    let desc = "Platform interaktif belajar Go, Java, Python, JavaScript, PHP 8, dan SQL secara mendalam.";

    if (activeTab === "tutorial") {
      const lessonTitle = currentLessonObj?.title || "";
      title = `${lessonTitle ? lessonTitle + " • " : ""}Tutorial ${langConfig.name} | M3.learn`;
      desc = `Pelajari ${lessonTitle || langConfig.name} dengan interaktif di M3.learn. Lengkap dengan latihan, kuis, dan in-browser code runner.`;
    } else if (activeTab === "labs") {
      title = "Interactive Labs & System Design Studio | M3.learn";
      desc = "Eksplorasi 11 lab interaktif: System Design 500k RPS, Visualizer Algoritma & Pathfinding, Bug Hunter Arena, Clean Architecture, dan GORM Studio.";
    } else if (activeTab === "interview") {
      title = "Mock Technical Interview Room | M3.learn";
      desc = "Simulasi wawancara kerja teknis level Senior/Lead di Tier-1 Tech Unicorn dengan penilaian dan scorecard langsung.";
    } else if (activeTab === "cheatsheet") {
      title = "Cheatsheet & Code Snippet Reference | M3.learn";
      desc = "Kumpulan cheatsheet cepat dan cuplikan sintaks siap pakai untuk Go dan bahasa pemrograman lainnya.";
    }

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", desc);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", desc);
  }, [activeTab, activeLanguage, currentLessonObj, langConfig]);

  const activeWorkspaceCode =
    workspaceOverrideCode !== null
      ? workspaceOverrideCode
      : currentLessonObj?.codeSnippet || langConfig.starterCode || "";

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[var(--bg-app)] text-[var(--text-body)]">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setIsTryItMode(false);
          if (tab === "tutorial") setMobileTutorialMode("hub");
        }}
        progress={progress}
        theme={theme}
        onToggleTheme={toggleTheme}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        isSidebarOpen={isSidebarOpen}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        activeLanguage={activeLanguage}
        onSelectLanguage={handleSelectLanguage}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenStreakModal={() => setIsStreakModalOpen(true)}
      />

      {/* Main App Body */}
      <div className="flex-1 flex min-w-0 w-full min-h-0 pb-14 md:pb-0">
        <ErrorBoundary key={`${activeTab}_${activeLanguage}_${isTryItMode}`}>
          {/* Hub 0: Interactive Learning Dashboard (Overview) */}
          {activeTab === "dashboard" && (
            <main className="flex-1 min-w-0 overflow-y-auto">
              <Suspense fallback={<LoadingSpinner message="Memuat Learning Dashboard..." />}>
                <LearningDashboard
                  activeLanguage={activeLanguage}
                  currentLessonId={currentLessonId}
                  progress={progress}
                  onSelectLanguageAndOpen={handleSelectLanguageAndOpenTutorial}
                  onContinueLearning={() => {
                    setActiveTab("tutorial");
                    setIsTryItMode(false);
                    setMobileTutorialMode("reader");
                  }}
                  onNavigateTab={(tab) => {
                    setActiveTab(tab);
                    setIsTryItMode(false);
                  }}
                  onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
                  onOpenStreakModal={() => setIsStreakModalOpen(true)}
                />
              </Suspense>
            </main>
          )}

          {/* Hub 1: Docs + Split-Pane Live Workspace */}
          {activeTab === "tutorial" && (
            <>
              {!isTryItMode ? (
                <div className="flex-1 flex min-w-0 w-full min-h-0">
                  {/* Mobile View: Dedicated Mobile Learning Hub vs Reader */}
                  <div className="flex-1 md:hidden overflow-y-auto">
                    {mobileTutorialMode === "hub" ? (
                      <Suspense fallback={<LoadingSpinner message="Memuat Peta Petualangan Belajar..." />}>
                        <MobileLearningHub
                          activeLanguage={activeLanguage}
                          onSelectLanguage={handleSelectLanguage}
                          modules={activeModules}
                          currentLessonId={currentLessonId}
                          onSelectLesson={(lessonId) => handleSelectLesson(lessonId, true)}
                          progress={progress}
                          onOpenStreakModal={() => setIsStreakModalOpen(true)}
                          onOpenSyncModal={() => setIsSyncModalOpen(true)}
                        />
                      </Suspense>
                    ) : (
                      <W3TutorialReader
                        currentLessonId={currentLessonId}
                        onSelectLesson={handleSelectLesson}
                        onOpenTryIt={handleOpenTryIt}
                        progress={progress}
                        markLessonComplete={markLessonComplete}
                        recordQuizResult={recordQuizResult}
                        modules={activeModules}
                        activeLanguage={activeLanguage}
                        onBackToMobileHub={() => setMobileTutorialMode("hub")}
                      />
                    )}
                  </div>

                  {/* Desktop View: Docs Sidebar + Editorial Reader + Split-Pane Live IDE */}
                  <div className="hidden md:flex flex-1 min-w-0 w-full min-h-0">
                    <W3Sidebar
                      currentLessonId={currentLessonId}
                      onSelectLesson={handleSelectLesson}
                      progress={progress}
                      isOpen={isSidebarOpen}
                      onCloseMobile={() => setIsSidebarOpen(false)}
                      modules={activeModules}
                      activeLanguage={activeLanguage}
                      compact={isSplitEditorOpen}
                    />

                    <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
                      <W3TutorialReader
                        currentLessonId={currentLessonId}
                        onSelectLesson={handleSelectLesson}
                        onOpenTryIt={handleOpenTryIt}
                        progress={progress}
                        markLessonComplete={markLessonComplete}
                        recordQuizResult={recordQuizResult}
                        modules={activeModules}
                        activeLanguage={activeLanguage}
                        isSplitEditorOpen={isSplitEditorOpen}
                        onToggleSplitEditor={() => setIsSplitEditorOpen((prev) => !prev)}
                      />
                    </main>

                    {isSplitEditorOpen && (
                      <>
                        {/* Resizable Drag Handle (Double-click to reset) */}
                        <div
                          onMouseDown={handleStartSplitResize}
                          onDoubleClick={handleResetSplitWidth}
                          title="Geser untuk mengatur lebar Live Editor (Klik 2x untuk reset)"
                          className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center group transition-colors select-none ${
                            isResizingSplit
                              ? "bg-[var(--accent)]"
                              : "bg-transparent hover:bg-[var(--accent-border)]"
                          }`}
                        >
                          <div
                            className={`w-[2px] h-10 rounded-full transition-colors ${
                              isResizingSplit
                                ? "bg-white"
                                : "bg-[var(--border-strong)] group-hover:bg-[var(--accent)]"
                            }`}
                          />
                        </div>

                        <div
                          className="hidden lg:block shrink-0 relative"
                          style={{ width: `${splitEditorWidth}px` }}
                        >
                          {isResizingSplit && (
                            <div className="absolute inset-0 z-50 cursor-col-resize bg-transparent" />
                          )}
                          <Suspense fallback={<LoadingSpinner message="Memuat Live Workspace..." />}>
                            <LiveWorkspacePane
                              initialCode={activeWorkspaceCode}
                              language={activeLanguage}
                              theme={theme}
                              lessonTitle={currentLessonObj?.title || ""}
                              onClose={() => setIsSplitEditorOpen(false)}
                            />
                          </Suspense>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                /* Full-screen TryIt Studio (Mobile / Fallback) */
                <div className="flex-1">
                  <Suspense fallback={<LoadingSpinner message="Mempersiapkan TryIt Studio..." />}>
                    <W3TryItStudio
                      key={`${currentLessonId}_${tryItCode ? tryItCode.slice(0, 15) : ""}`}
                      initialCode={tryItCode}
                      lessonTitle={`Lesson ${currentLessonId}`}
                      onBackToTutorial={() => setIsTryItMode(false)}
                      theme={theme}
                      onToggleTheme={toggleTheme}
                      language={activeLanguage}
                    />
                  </Suspense>
                </div>
              )}
            </>
          )}

          {/* Hub 2: Interactive Labs Workbench */}
          {activeTab === "labs" && (
            <main className="flex-1 overflow-y-auto">
              <Suspense fallback={<LoadingSpinner message="Memuat Interactive Labs Workbench..." />}>
                <LabsHub onOpenTryIt={handleLoadSnippetToTryIt} />
              </Suspense>
            </main>
          )}

          {/* Hub 3: Interview Preparation Center */}
          {activeTab === "interview" && (
            <main className="flex-1 overflow-y-auto">
              <Suspense fallback={<LoadingSpinner message="Memuat Interview Prep & Quiz Arena..." />}>
                <InterviewPrepLab />
              </Suspense>
            </main>
          )}

          {/* Hub 4: Cheatsheet & Snippets Reference */}
          {activeTab === "cheatsheet" && (
            <main className="flex-1 overflow-y-auto">
              <Suspense fallback={<LoadingSpinner message="Memuat Cheatsheet..." />}>
                <CheatSheet onLoadSnippetToStudio={handleLoadSnippetToTryIt} />
              </Suspense>
            </main>
          )}
        </ErrorBoundary>
      </div>

      {/* Backup & Sync Modal */}
      {isSyncModalOpen && (
        <Suspense fallback={null}>
          <BackupSyncModal
            isOpen={isSyncModalOpen}
            onClose={() => setIsSyncModalOpen(false)}
            progress={progress}
            onImportProgress={importProgress}
            onResetProgress={resetAllProgress}
          />
        </Suspense>
      )}

      {/* Global Command Palette (Ctrl + K) */}
      {isCommandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            activeLanguage={activeLanguage}
            onSelectLanguage={handleSelectLanguage}
            onSelectLesson={handleSelectLesson}
            setActiveTab={(tab) => {
              setActiveTab(tab);
              setIsTryItMode(false);
            }}
            darkMode={theme === "dark"}
            setDarkMode={(isDark) => setTheme(isDark ? "dark" : "light")}
            onOpenSync={() => setIsSyncModalOpen(true)}
          />
        </Suspense>
      )}

      {/* Daily Learning Streak Detail Modal */}
      {isStreakModalOpen && (
        <Suspense fallback={null}>
          <StreakDetailModal
            isOpen={isStreakModalOpen}
            onClose={() => setIsStreakModalOpen(false)}
            progress={progress}
          />
        </Suspense>
      )}
    </div>
  );
}
