import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Play,
  Sparkles,
  HelpCircle,
  Check,
  X,
  Code,
  Zap,
  Terminal,
  RotateCcw,
  BookOpen,
  Info,
  ArrowRight,
  CheckCircle2,
  Volume2,
  VolumeX,
  Pause,
  Square,
  Clock,
  Compass,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { ROADMAP_MODULES } from "../../data/curriculum";
import { executeMultiCode } from "../../services/languageManager";
import FriendlyErrorBox from "../common/FriendlyErrorBox";
import CodeAnatomyModal from "../common/CodeAnatomyModal";

/**
 * Format string inline (bold, code, arrow)
 */
function renderInlineFormatted(text) {
  if (!text) return text;

  // Split by inline code first `...`
  const codeParts = text.split(/(`[^`]+`)/g);

  return codeParts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="inline-code mx-0.5">
          {part.slice(1, -1)}
        </code>
      );
    }

    // Split by bold **...**
    const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
    return boldParts.map((bPart, j) => {
      if (bPart.startsWith("**") && bPart.endsWith("**")) {
        return (
          <strong key={j} className="font-extrabold theme-heading tracking-tight">
            {bPart.slice(2, -2)}
          </strong>
        );
      }
      return bPart.replace(/\\rightarrow|->/g, "→");
    });
  });
}

/**
 * Normalize raw markdown to separate combined numbered lists & headers
 */
function normalizeMarkdownContent(raw) {
  if (!raw) return "";

  let text = raw;

  // 1. Separate headings from subsequent text if separated only by a single newline:
  text = text.replace(/^(#{1,6}\s+[^\n]+)\n([^\n#])/gm, "$1\n\n$2");

  // 2. Separate blockquotes:
  text = text.replace(/([^\n])\n(>\s+)/g, "$1\n\n$2");
  text = text.replace(/(>\s+[^\n]+)\n([^>\n])/g, "$1\n\n$2");

  // 3. Separate numbered lists:
  text = text.replace(/([^\n])\s+(\d+\.\s+)/g, "$1\n\n$2");
  text = text.replace(/([^\n])\n(\d+\.\s+)/g, "$1\n\n$2");

  // 4. Separate bullet items:
  text = text.replace(/([^\n])\s+(-\s+)/g, "$1\n\n$2");
  text = text.replace(/([^\n])\n(-\s+)/g, "$1\n\n$2");

  // 5. Separate emoji headers:
  text = text.replace(/([^\n])\s+([📌💡⚡🎯🔥💎🛡️🚀]\s+)/g, "$1\n\n$2");

  return text;
}

/**
 * Rich Tutorial Markdown Content Renderer
 */
function RichContentRenderer({ content }) {
  if (!content) return null;

  const normalized = normalizeMarkdownContent(content);
  const rawBlocks = normalized.split(/\n\s*\n/);

  return (
    <div className="space-y-5 text-sm md:text-[15px] theme-body leading-relaxed min-w-0 break-words">
      {rawBlocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        // 1. Heading 3: ### Title
        if (trimmed.startsWith("### ")) {
          return (
            <div key={idx} className="pt-5 border-b border-[var(--border-subtle)] pb-2.5">
              <h2 className="font-display text-lg md:text-xl font-bold theme-heading tracking-tight flex items-center gap-2.5">
                <span className="w-1 h-5 rounded-full bg-[var(--accent)] shrink-0" />
                <span>{trimmed.replace("### ", "")}</span>
              </h2>
            </div>
          );
        }

        // 2. Heading 4: #### Subtitle
        if (trimmed.startsWith("#### ")) {
          return (
            <h3 key={idx} className="text-sm md:text-base font-bold accent-text pt-3 tracking-tight flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
              <span>{trimmed.replace("#### ", "")}</span>
            </h3>
          );
        }

        // 3. Blockquote: > Note / Warning
        if (trimmed.startsWith("> ")) {
          const cleanText = trimmed.replace(/^>\s*/gm, "");
          return (
            <div
              key={idx}
              className="accent-soft border border-l-[3px] p-3.5 rounded-xl text-xs md:text-sm theme-heading space-y-1.5 my-4 flex items-start gap-3"
            >
              <Info size={16} className="accent-text shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 leading-relaxed text-[var(--text-body)]">
                {cleanText.split("\n").map((line, lIdx) => (
                  <p key={lIdx}>{renderInlineFormatted(line)}</p>
                ))}
              </div>
            </div>
          );
        }

        // 4. Code Block: ```go ... ```
        if (trimmed.startsWith("```")) {
          const codeLines = trimmed.replace(/```[a-z]*|```/g, "").trim();
          return (
            <div key={idx} className="my-4 max-w-full">
              <pre className="bg-[#0c0c0e] text-zinc-100 p-4 rounded-xl border border-zinc-800/80 font-mono text-xs md:text-[13px] overflow-x-auto leading-relaxed">
                {codeLines}
              </pre>
            </div>
          );
        }

        // 5. Markdown Table: | Col1 | Col2 |
        if (trimmed.startsWith("|") && trimmed.includes("\n|")) {
          const tableLines = trimmed.split("\n").filter((l) => l.trim().startsWith("|"));
          if (tableLines.length >= 2) {
            const headerCols = tableLines[0].split("|").filter((c) => c.trim()).map((c) => c.trim());
            const bodyRows = tableLines.slice(2).map((row) =>
              row.split("|").filter((c) => c.trim()).map((c) => c.trim())
            );

            return (
              <div key={idx} className="overflow-x-auto my-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xs">
                <table className="w-full text-left text-xs md:text-sm">
                  <thead className="theme-card-subtle theme-heading border-b border-slate-200 dark:border-white/10 font-bold">
                    <tr>
                      {headerCols.map((h, hIdx) => (
                        <th key={hIdx} className="p-3.5">{renderInlineFormatted(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/5 font-mono text-xs">
                    {bodyRows.map((r, rIdx) => (
                      <tr key={rIdx} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="p-3.5 theme-body">{renderInlineFormatted(cell)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
        }

        // 6. Ordered List Item: 1. ...
        if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+)\.\s+(.*)/s);
          const num = match ? match[1] : idx + 1;
          const textOnly = match ? match[2] : trimmed;
          return (
            <div key={idx} className="flex items-start gap-3.5 p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 shadow-2xs my-2 hover:border-[#04AA6D]/40 transition-colors">
              <span className="w-7 h-7 rounded-full bg-[#04AA6D]/15 text-[#04AA6D] font-black text-xs flex items-center justify-center shrink-0 mt-0.5 font-mono">
                {num}
              </span>
              <div className="flex-1 min-w-0 leading-relaxed text-[var(--text-body)]">
                {renderInlineFormatted(textOnly)}
              </div>
            </div>
          );
        }

        // 7. Unordered List Item: - ...
        if (/^[-*]\s+/.test(trimmed)) {
          const textOnly = trimmed.replace(/^[-*]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-3 pl-2 my-1.5">
              <span className="w-2 h-2 rounded-full bg-[#04AA6D] shrink-0 mt-2" />
              <div className="flex-1 min-w-0 leading-relaxed text-[var(--text-body)]">
                {renderInlineFormatted(textOnly)}
              </div>
            </div>
          );
        }

        // 8. Highlight Feature Callout for Emojis (📌, 💡, ⚡, 🎯, 🔥, 💎, 🛡️, 🚀)
        if (/^[📌💡⚡🎯🔥💎🛡️🚀]/.test(trimmed)) {
          return (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 shadow-2xs space-y-1.5 my-3"
            >
              <div className="leading-relaxed font-bold text-slate-900 dark:text-slate-100">
                {renderInlineFormatted(trimmed)}
              </div>
            </div>
          );
        }

        // 9. Standard Clean Paragraph
        return (
          <p key={idx} className="leading-relaxed text-slate-800 dark:text-slate-200">
            {renderInlineFormatted(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export default function W3TutorialReader({
  currentLessonId,
  onSelectLesson,
  onOpenTryIt,
  progress,
  markLessonComplete,
  recordQuizResult,
  modules = ROADMAP_MODULES,
  activeLanguage = "go",
  onBackToMobileHub,
  isSplitEditorOpen = false,
  onToggleSplitEditor,
}) {
  const { currentModule, currentLesson, prevLesson, nextLesson } = useMemo(() => {
    let mod = null;
    let les = null;

    for (const m of modules) {
      const found = m.lessons.find((l) => l.id === currentLessonId);
      if (found) {
        mod = m;
        les = found;
        break;
      }
    }

    if (!les) {
      mod = modules[0] || ROADMAP_MODULES[0];
      les = mod.lessons[0];
    }

    const allLessons = modules.flatMap((m) => m.lessons);
    const cIdx = allLessons.findIndex((l) => l.id === les.id);
    const prev = cIdx > 0 ? allLessons[cIdx - 1] : null;
    const next = cIdx < allLessons.length - 1 ? allLessons[cIdx + 1] : null;

    return {
      currentModule: mod,
      currentLesson: les,
      prevLesson: prev,
      nextLesson: next,
    };
  }, [currentLessonId, modules]);

  const isCompleted = progress.completedLessons.includes(currentLesson.id);

  // Inline Quick Runner State for Example Box
  const [exampleRun, setExampleRun] = useState({
    isRunning: false,
    isOpen: false,
    text: "",
    isError: false,
    executionTime: null,
  });

  // Inline Quick Runner State for Exercise Box
  const [exerciseRun, setExerciseRun] = useState({
    isRunning: false,
    isOpen: false,
    text: "",
    isError: false,
    executionTime: null,
  });

  // Quiz State
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Code Anatomy Modal Target
  const [anatomyTarget, setAnatomyTarget] = useState(null);

  // Reading Scroll Progress State
  const [scrollProgress, setScrollProgress] = useState(0);

  // Text-to-Speech Voice Narrator State (100% Offline)
  const [speechState, setSpeechState] = useState({
    isPlaying: false,
    isPaused: false,
    rate: 1.0,
  });

  // Reading Time Estimation (Words / 180 wpm)
  const readingTimeMinutes = useMemo(() => {
    if (!currentLesson?.content) return 2;
    const words = (currentLesson.content + " " + (currentLesson.summary || "")).split(/\s+/).length;
    return Math.max(1, Math.ceil(words / 180));
  }, [currentLesson]);

  // Clean Markdown Text for Natural Speech
  const getCleanSpeechText = useCallback(() => {
    if (!currentLesson) return "";
    const title = currentLesson.title || "";
    const summary = currentLesson.summary || "";
    let content = currentLesson.content || "";

    content = content
      .replace(/```[\s\S]*?```/g, "Contoh kode pemrograman berikut dapat Anda coba langsung di editor.")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/###\s*(.*)/g, "Bagian: $1. ")
      .replace(/####\s*(.*)/g, "Poin: $1. ")
      .replace(/>\s*(.*)/g, "Catatan penting: $1. ")
      .replace(/[*_#\[\]\(\)]/g, " ");

    return `${title}. ${summary}. ${content}`;
  }, [currentLesson]);

  const handleStartSpeech = () => {
    if (!("speechSynthesis" in window)) {
      alert("Browser Anda belum mendukung Web Speech API.");
      return;
    }

    if (speechState.isPaused) {
      window.speechSynthesis.resume();
      setSpeechState((prev) => ({ ...prev, isPlaying: true, isPaused: false }));
      return;
    }

    window.speechSynthesis.cancel();
    const text = getCleanSpeechText();
    const utterance = new SpeechSynthesisUtterance(text);

    // Auto-detect Indonesian voice if installed
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find(
      (v) => v.lang.includes("id") || v.lang.includes("ID") || v.name.toLowerCase().includes("indonesia")
    );
    if (idVoice) {
      utterance.voice = idVoice;
    }
    utterance.lang = "id-ID";
    utterance.rate = speechState.rate;

    utterance.onend = () => {
      setSpeechState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
    };
    utterance.onerror = () => {
      setSpeechState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
    };

    window.speechSynthesis.speak(utterance);
    setSpeechState((prev) => ({ ...prev, isPlaying: true, isPaused: false }));
  };

  const handlePauseSpeech = () => {
    if ("speechSynthesis" in window && speechState.isPlaying) {
      window.speechSynthesis.pause();
      setSpeechState((prev) => ({ ...prev, isPaused: true }));
    }
  };

  const handleStopSpeech = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeechState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
    }
  };

  const handleCycleRate = () => {
    const nextRate = speechState.rate === 1.0 ? 1.25 : speechState.rate === 1.25 ? 1.5 : 1.0;
    setSpeechState((prev) => ({ ...prev, rate: nextRate }));
    if (speechState.isPlaying && !speechState.isPaused) {
      handleStopSpeech();
      setTimeout(handleStartSpeech, 50);
    }
  };

  // Track Reading Scroll Progress
  useEffect(() => {
    const handleScroll = () => {
      const scrollEl = document.querySelector("main.overflow-y-auto") || document.documentElement;
      const scrollTop = scrollEl.scrollTop || window.scrollY;
      const scrollHeight = scrollEl.scrollHeight - scrollEl.clientHeight;
      if (scrollHeight > 0) {
        setScrollProgress(Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100)));
      }
    };

    const mainEl = document.querySelector("main.overflow-y-auto");
    if (mainEl) mainEl.addEventListener("scroll", handleScroll);
    window.addEventListener("scroll", handleScroll);

    return () => {
      if (mainEl) mainEl.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [currentLessonId]);

  // Cancel speech on lesson change or unmount
  useEffect(() => {
    setExampleRun({ isRunning: false, isOpen: false, text: "", isError: false, executionTime: null });
    setExerciseRun({ isRunning: false, isOpen: false, text: "", isError: false, executionTime: null });
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setScrollProgress(0);

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeechState((prev) => ({ ...prev, isPlaying: false, isPaused: false }));
    }
  }, [currentLessonId]);

  const handleRunExampleDirect = async () => {
    setExampleRun({
      isRunning: true,
      isOpen: true,
      text: "⚡ Mengompilasi kode...",
      isError: false,
      executionTime: null,
    });

    try {
      const result = await executeMultiCode(currentLesson.codeSnippet, activeLanguage);
      setExampleRun({
        isRunning: false,
        isOpen: true,
        text: result.output,
        isError: result.isError,
        executionTime: result.executionTime,
      });
    } catch (e) {
      setExampleRun({
        isRunning: false,
        isOpen: true,
        text: `Error: ${e.message}`,
        isError: true,
        executionTime: null,
      });
    }
  };

  const handleRunExerciseDirect = async () => {
    setExerciseRun({
      isRunning: true,
      isOpen: true,
      text: "⚡ Mengompilasi kode latihan...",
      isError: false,
      executionTime: null,
    });

    try {
      const result = await executeMultiCode(currentLesson.exercise.starterCode, activeLanguage);
      setExerciseRun({
        isRunning: false,
        isOpen: true,
        text: result.output,
        isError: result.isError,
        executionTime: result.executionTime,
      });
    } catch (e) {
      setExerciseRun({
        isRunning: false,
        isOpen: true,
        text: `Error: ${e.message}`,
        isError: true,
        executionTime: null,
      });
    }
  };

  const handleQuizAnswer = (qIdx, optIdx) => {
    if (quizSubmitted) return;
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleQuizSubmit = () => {
    setQuizSubmitted(true);
    const questions = currentLesson.quiz || [];
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswer) correctCount++;
    });
    recordQuizResult(currentLesson.id, correctCount, correctCount === questions.length);
  };

  return (
    <div
      className={`mx-auto py-4 md:py-6 space-y-6 md:space-y-8 relative min-w-0 break-words ${
        isSplitEditorOpen ? "max-w-3xl px-4 lg:px-6" : "max-w-4xl px-3 md:px-8"
      }`}
    >
      {/* Sticky Reading Scroll Progress Bar */}
      <div className="sticky top-0 z-30 h-1 bg-[var(--bg-surface-subtle)] overflow-hidden -mx-4 md:-mx-6 -mt-4 md:-mt-6 mb-4">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Mobile Back to Map Hub Banner */}
      {onBackToMobileHub && (
        <button
          onClick={onBackToMobileHub}
          className="md:hidden w-full flex items-center justify-between p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-[#04AA6D] border border-[#04AA6D]/30 text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98"
        >
          <span className="flex items-center gap-1.5">
            <Compass size={15} /> « Kembali ke Peta Belajar
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#04AA6D] text-white font-bold">
            {currentModule.title.split(".")[0] || "Modul"}
          </span>
        </button>
      )}

      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center justify-between gap-2.5 flex-wrap border-b border-[var(--border-subtle)] pb-3.5">
        <div className="text-xs font-medium text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="truncate max-w-[200px] sm:max-w-none">{currentModule.title}</span>
          <span className="opacity-50">/</span>
          <span className="accent-text font-semibold">{currentLesson.title}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleSplitEditor && (
            <button
              onClick={onToggleSplitEditor}
              className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                isSplitEditorOpen
                  ? "accent-soft"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-heading)] hover:border-[var(--accent-border)]"
              }`}
              title="Toggle Live Editor Split-Pane (Ctrl + \)"
            >
              {isSplitEditorOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              <span>{isSplitEditorOpen ? "Sembunyikan Editor" : "Live Editor"}</span>
            </button>
          )}

          {prevLesson && (
            <button
              onClick={() => onSelectLesson(prevLesson.id)}
              className="w3-nav-btn cursor-pointer"
              title="Pelajaran Sebelumnya (Alt + ←)"
            >
              <ChevronLeft size={14} /> <span>Prev</span>
            </button>
          )}

          {nextLesson && (
            <button
              onClick={() => onSelectLesson(nextLesson.id)}
              className="w3-nav-btn cursor-pointer"
              title="Pelajaran Berikutnya (Alt + →)"
            >
              <span>Next</span> <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Title Header — Editorial Docs Typography */}
      <div className="space-y-3.5 pt-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md accent-soft border font-mono text-[11px] font-semibold">
          <BookOpen size={12} />
          <span>Lesson {currentLesson.id}</span>
        </div>

        <h1 className="font-display text-3xl md:text-4xl font-extrabold theme-heading tracking-tight leading-tight">
          {currentLesson.title}
        </h1>

        <p className="text-[15px] md:text-base theme-muted leading-relaxed max-w-3xl">
          {currentLesson.summary}
        </p>

        {/* Lesson Meta Bar: Reading Time + Offline Voice Narrator */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex-wrap mt-3">
          <div className="flex items-center gap-3 text-xs font-mono text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5 font-medium text-[var(--text-body)]">
              <Clock size={13} className="accent-text" /> ~{readingTimeMinutes} menit baca
            </span>
            <span className="h-3 w-px bg-[var(--border-strong)]" />
            <span className="hidden sm:inline">Offline Audio Ready</span>
          </div>

          {/* Audio Narrator Button Group */}
          <div className="flex items-center gap-2">
            {!speechState.isPlaying ? (
              <button
                onClick={handleStartSpeech}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:border-[var(--accent-border)] text-[var(--text-heading)] hover:text-[var(--accent)] text-xs font-semibold transition-colors cursor-pointer border border-[var(--border-subtle)]"
                title="Dengarkan narasi suara otomatis materi ini (100% Offline)"
              >
                <Volume2 size={13} className="accent-text" />
                <span>Dengarkan Materi</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 p-1 rounded-lg accent-soft border">
                <div className="flex items-end gap-0.5 h-4 px-1.5">
                  <span className={`w-0.5 bg-[var(--accent)] rounded-full ${speechState.isPaused ? "h-2" : "h-3.5 animate-bounce"}`} />
                  <span className={`w-0.5 bg-[var(--accent)] rounded-full ${speechState.isPaused ? "h-3" : "h-2 animate-pulse"}`} />
                  <span className={`w-0.5 bg-[var(--accent)] rounded-full ${speechState.isPaused ? "h-1.5" : "h-4 animate-bounce"}`} />
                </div>

                {speechState.isPaused ? (
                  <button
                    onClick={handleStartSpeech}
                    className="p-1.5 rounded-md w3-btn-green cursor-pointer"
                    title="Lanjutkan Suara"
                  >
                    <Play size={12} />
                  </button>
                ) : (
                  <button
                    onClick={handlePauseSpeech}
                    className="p-1.5 rounded-md theme-card text-amber-500 hover:bg-black/5 cursor-pointer"
                    title="Jeda Suara"
                  >
                    <Pause size={12} />
                  </button>
                )}

                <button
                  onClick={handleStopSpeech}
                  className="p-1.5 rounded-md theme-card text-rose-500 hover:bg-black/5 cursor-pointer"
                  title="Hentikan Suara"
                >
                  <Square size={12} className="fill-rose-500" />
                </button>

                <button
                  onClick={handleCycleRate}
                  className="px-2 py-1 rounded-md bg-[var(--bg-surface)] text-[10px] font-mono font-bold accent-text cursor-pointer border border-[var(--border-subtle)]"
                  title="Ubah Kecepatan Suara (1.0x / 1.25x / 1.5x)"
                >
                  {speechState.rate}x
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tutorial Content Body with Rich Typography & Markdown Formatting */}
      <RichContentRenderer content={currentLesson.content} />

      {/* Modern Developer Docs Code Example Card */}
      <div className="w3-example-box space-y-4 min-w-0 max-w-full overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm md:text-[15px] font-bold theme-heading flex items-center gap-2">
            <Code size={16} className="accent-text" />
            <span>
              {activeLanguage === "java"
                ? "Java Example"
                : activeLanguage === "python"
                ? "Python Example"
                : activeLanguage === "javascript"
                ? "JavaScript / TS Example"
                : activeLanguage === "php"
                ? "PHP Example"
                : activeLanguage === "sql"
                ? "SQL Query Example"
                : "Go Example"}
            </span>
          </h3>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            {activeLanguage === "java"
              ? "Main.java"
              : activeLanguage === "python"
              ? "main.py"
              : activeLanguage === "javascript"
              ? "index.js"
              : activeLanguage === "php"
              ? "index.php"
              : activeLanguage === "sql"
              ? "query.sql"
              : "main.go"}
          </span>
        </div>

        <pre className="bg-[#0c0c0e] text-zinc-100 p-4 rounded-xl border border-zinc-800/80 font-mono text-xs md:text-[13px] overflow-x-auto leading-relaxed">
          {currentLesson.codeSnippet}
        </pre>

        {/* Action Buttons: Run Direct vs Bedah Kode vs TryIt */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleRunExampleDirect}
            disabled={exampleRun.isRunning}
            className="w3-btn-green px-4 py-2 rounded-lg text-xs md:text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play size={13} className={exampleRun.isRunning ? "animate-spin" : "fill-current"} />
            <span>{exampleRun.isRunning ? "Menjalankan..." : "Run Code"}</span>
          </button>

          <button
            onClick={() => setAnatomyTarget({ code: currentLesson.codeSnippet, title: currentLesson.title })}
            className="px-3.5 py-2 rounded-lg accent-soft border text-xs md:text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer hover:opacity-90"
          >
            <Sparkles size={13} />
            <span>Bedah Kode</span>
          </button>

          <button
            onClick={() => onOpenTryIt(currentLesson.codeSnippet)}
            className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs md:text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Load ke Live Editor</span>
            <ChevronRight size={13} />
          </button>
        </div>

        {/* Inline Mini Terminal for Example */}
        {exampleRun.isOpen && (
          <div className="mt-3 rounded-xl overflow-hidden border border-zinc-800 bg-[#09090b] text-zinc-100">
            <div className="flex items-center justify-between bg-zinc-900/90 border-b border-zinc-800 px-3.5 py-2 text-[11px] font-mono">
              <div className="flex items-center gap-2">
                <Terminal size={13} className="accent-text" />
                <span className="text-zinc-300 font-semibold">Output</span>
              </div>
              <div className="flex items-center gap-3">
                {exampleRun.executionTime && (
                  <span className="text-emerald-400 text-[11px]">{exampleRun.executionTime}</span>
                )}
                <button
                  onClick={() => setExampleRun((prev) => ({ ...prev, isOpen: false }))}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                  title="Tutup Terminal"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
            <div className="p-4 font-mono text-xs overflow-x-auto bg-[#09090b]">
              {exampleRun.isError ? (
                <FriendlyErrorBox rawError={exampleRun.text} language={activeLanguage} codeContext={currentLesson?.codeSnippet} />
              ) : (
                <pre className="text-zinc-100 leading-relaxed">
                  {exampleRun.text}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modern Exercise Card */}
      {currentLesson.exercise && (
        <div className="theme-card rounded-2xl p-5 md:p-6 space-y-4 min-w-0 max-w-full overflow-hidden">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md accent-soft border font-mono text-[11px] font-semibold uppercase tracking-wider">
            <Code size={13} />
            <span>Interactive Exercise</span>
          </div>

          <p className="text-sm theme-body leading-relaxed font-medium">
            {currentLesson.exercise.instruction}
          </p>

          <div className="bg-[#0c0c0e] text-zinc-100 p-4 rounded-xl border border-zinc-800/80 font-mono text-xs md:text-[13px] overflow-x-auto">
            <pre>{currentLesson.exercise.starterCode}</pre>
          </div>

          <div className="pt-2 flex items-center justify-between flex-wrap gap-2.5">
            <span className="text-xs theme-muted">
              💡 {currentLesson.exercise.expectedHint}
            </span>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleRunExerciseDirect}
                disabled={exerciseRun.isRunning}
                className="w3-btn-green px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play size={13} className={exerciseRun.isRunning ? "animate-spin" : "fill-white"} />
                <span>{exerciseRun.isRunning ? "Menguji..." : "⚡ Uji Latihan di Tempat"}</span>
              </button>

              <button
                onClick={() => setAnatomyTarget({ code: currentLesson.exercise.starterCode, title: `Latihan: ${currentLesson.title}` })}
                className="px-3.5 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-[#04AA6D] border border-[#04AA6D]/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Sparkles size={13} />
                <span>🔬 Bedah Kode Latihan</span>
              </button>

              <button
                onClick={() => onOpenTryIt(currentLesson.exercise.starterCode)}
                className="px-3.5 py-2 rounded-lg theme-card-subtle theme-heading text-xs font-bold transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
              >
                <span>Edit di Tryit »</span>
              </button>
            </div>
          </div>

          {/* Inline Mini Terminal for Exercise */}
          {exerciseRun.isOpen && (
            <div className="mt-3 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-950 text-slate-100 shadow-lg">
              <div className="flex items-center justify-between bg-slate-900 px-4 py-2 text-xs font-mono font-bold">
                <div className="flex items-center gap-2">
                  <Terminal size={14} className="text-[#04AA6D]" />
                  <span className="text-slate-200">Hasil Uji Latihan:</span>
                </div>
                <div className="flex items-center gap-3">
                  {exerciseRun.executionTime && (
                    <span className="text-emerald-400 text-[11px]">⏱ {exerciseRun.executionTime}</span>
                  )}
                  <button
                    onClick={() => setExerciseRun((prev) => ({ ...prev, isOpen: false }))}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    title="Tutup Terminal"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="p-4 font-mono text-xs overflow-x-auto bg-slate-950 shadow-inner">
                {exerciseRun.isError ? (
                  <FriendlyErrorBox rawError={exerciseRun.text} language={activeLanguage} codeContext={currentLesson?.exercise?.starterCode} />
                ) : (
                  <pre className="text-emerald-400 leading-relaxed">
                    {exerciseRun.text}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* W3 Quiz Section */}
      {currentLesson.quiz && currentLesson.quiz.length > 0 && (
        <div className="theme-card rounded-2xl p-6 space-y-5 shadow-md">
          <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 font-extrabold text-sm uppercase tracking-wider">
            <HelpCircle size={16} />
            <span>Test Your Knowledge (Quiz)</span>
          </div>

          {currentLesson.quiz.map((q, qIndex) => {
            const selected = selectedAnswers[qIndex];

            return (
              <div key={qIndex} className="space-y-3">
                <p className="text-sm md:text-base font-bold theme-heading">
                  {qIndex + 1}. {q.question}
                </p>

                <div className="space-y-2">
                  {q.options.map((opt, optIndex) => {
                    const isSelected = selected === optIndex;
                    const isCorrect = optIndex === q.correctAnswer;

                    let optClass = "theme-card-subtle theme-heading hover:border-[#04AA6D]";
                    if (quizSubmitted) {
                      if (isCorrect) optClass = "bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold";
                      else if (isSelected && !isCorrect) optClass = "bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-300";
                    } else if (isSelected) {
                      optClass = "bg-[#04AA6D]/20 border-[#04AA6D] text-[#04AA6D] font-bold";
                    }

                    return (
                      <button
                        key={optIndex}
                        onClick={() => handleQuizAnswer(qIndex, optIndex)}
                        disabled={quizSubmitted}
                        className={`w-full text-left p-3 rounded-lg border text-xs md:text-sm transition-all flex items-center justify-between cursor-pointer ${optClass}`}
                      >
                        <span>{opt}</span>
                        {quizSubmitted && isCorrect && <Check size={16} className="text-emerald-600 shrink-0" />}
                        {quizSubmitted && isSelected && !isCorrect && <X size={16} className="text-rose-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {quizSubmitted && (
                  <div className="p-3.5 rounded-lg theme-inset text-xs theme-body">
                    <strong className="text-[#04AA6D]">Penjelasan:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          <div>
            {!quizSubmitted ? (
              <button
                onClick={handleQuizSubmit}
                disabled={Object.keys(selectedAnswers).length === 0}
                className="w3-btn-green px-5 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Submit Answer »
              </button>
            ) : (
              <button
                onClick={() => {
                  setSelectedAnswers({});
                  setQuizSubmitted(false);
                }}
                className="px-4 py-2 rounded-lg theme-card-subtle theme-heading text-xs font-bold cursor-pointer"
              >
                Coba Lagi
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Completion & Navigation Bar */}
      <div className="border-t border-slate-200 dark:border-white/[0.08] pt-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-8 md:pb-0">
        <button
          onClick={() => markLessonComplete(currentLesson.id, 100)}
          className={`w-full md:w-auto px-5 py-3 md:py-2.5 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all ${
            isCompleted
              ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40"
              : "w3-btn-green"
          }`}
        >
          <CheckCircle size={16} />
          <span>{isCompleted ? "✓ Materi Sudah Selesai (+100 XP)" : "Tandai Selesai (+100 XP)"}</span>
        </button>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {prevLesson && (
            <button
              onClick={() => onSelectLesson(prevLesson.id)}
              className="w3-nav-btn flex-1 md:flex-initial justify-center py-2.5 md:py-1.5 cursor-pointer"
            >
              <ChevronLeft size={16} /> ❮ Previous
            </button>
          )}

          {nextLesson && (
            <button
              onClick={() => onSelectLesson(nextLesson.id)}
              className="w3-nav-btn flex-1 md:flex-initial justify-center py-2.5 md:py-1.5 cursor-pointer"
            >
              Next ❯ <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Code Anatomy Modal */}
      {anatomyTarget && (
        <CodeAnatomyModal
          isOpen={Boolean(anatomyTarget)}
          onClose={() => setAnatomyTarget(null)}
          code={anatomyTarget.code}
          title={anatomyTarget.title}
        />
      )}
    </div>
  );
}
