import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Editor from "@monaco-editor/react";
import {
  Play,
  RotateCcw,
  Copy,
  Check,
  Terminal,
  Database,
  PanelRightClose,
  Key,
  Table2,
  Loader2,
  Trash2,
} from "lucide-react";
import { executeMultiCode, getLanguageConfig } from "../../services/languageManager";
import { getSeededDatabaseSchema } from "../../services/sqlRunner";
import FriendlyErrorBox from "../common/FriendlyErrorBox";
import LanguageLogo from "../common/LanguageLogo";

const FILE_NAMES = {
  go: "main.go",
  java: "Main.java",
  python: "main.py",
  javascript: "index.js",
  php: "index.php",
  sql: "query.sql",
};

export default function LiveWorkspacePane({
  initialCode = "",
  language = "go",
  theme = "light",
  lessonTitle = "",
  onClose,
}) {
  const [code, setCode] = useState(initialCode);
  const [output, setOutput] = useState("");
  const [isError, setIsError] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [execTime, setExecTime] = useState("");
  const [execSource, setExecSource] = useState("");
  const [copied, setCopied] = useState(false);
  const [bottomTab, setBottomTab] = useState("output"); // "output" | "schema"
  const [expandedTable, setExpandedTable] = useState("mahasiswa");

  const codeRef = useRef(code);
  codeRef.current = code;

  const langConfig = useMemo(() => getLanguageConfig(language), [language]);
  const fileName = FILE_NAMES[language] || "main.txt";
  const isSql = language === "sql";

  const sqlSchema = useMemo(() => {
    if (!isSql) return [];
    return getSeededDatabaseSchema();
  }, [isSql]);

  // Sync editor when lesson or loaded snippet changes
  useEffect(() => {
    setCode(initialCode || langConfig.starterCode || "");
    setOutput("");
    setIsError(false);
    setExecTime("");
    setExecSource("");
    if (language !== "sql" && bottomTab === "schema") {
      setBottomTab("output");
    }
  }, [initialCode, language, langConfig.starterCode]);

  const handleRun = useCallback(
    async (overrideCode) => {
      const targetCode = typeof overrideCode === "string" ? overrideCode : codeRef.current;
      setIsRunning(true);
      setBottomTab("output");
      try {
        const res = await executeMultiCode(targetCode, language);
        setOutput(res.output || "");
        setIsError(Boolean(res.isError || !res.success));
        setExecTime(res.executionTime || "");
        setExecSource(res.source || "");
      } catch (err) {
        setOutput(err?.message || "Gagal mengeksekusi kode.");
        setIsError(true);
      } finally {
        setIsRunning(false);
      }
    },
    [language]
  );

  const handleRunRef = useRef(handleRun);
  handleRunRef.current = handleRun;

  const handleEditorMount = useCallback((editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      handleRunRef.current();
    });
  }, []);

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(codeRef.current || "").then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, []);

  const handleReset = useCallback(() => {
    setCode(initialCode || langConfig.starterCode || "");
    setOutput("");
    setIsError(false);
    setExecTime("");
  }, [initialCode, langConfig.starterCode]);

  const handleQuickQueryTable = useCallback(
    (tableName) => {
      const q = `-- Preview isi tabel '${tableName}'\nSELECT * FROM ${tableName};`;
      setCode(q);
      codeRef.current = q;
      handleRun(q);
    },
    [handleRun]
  );

  return (
    <aside className="flex flex-col h-[calc(100vh-56px)] sticky top-14 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] w-full">
      {/* Workspace Header Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <LanguageLogo language={language} size={15} />
          <span className="font-mono text-xs font-semibold text-[var(--text-heading)] truncate">
            {fileName}
          </span>
          {lessonTitle && (
            <span className="hidden 2xl:inline-block text-[11px] text-[var(--text-muted)] truncate max-w-[160px]">
              • {lessonTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => handleRun()}
            disabled={isRunning}
            className="w3-btn-green px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Jalankan Kode (Ctrl + Enter)"
          >
            {isRunning ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Play size={12} className="fill-current" />
            )}
            <span>{isRunning ? "Running..." : "Run"}</span>
            <kbd className="hidden sm:inline text-[9px] font-mono opacity-80 px-1 py-0.2 rounded bg-black/15">
              ⌃↵
            </kbd>
          </button>

          <button
            onClick={handleReset}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
            title="Reset ke Kode Awal"
          >
            <RotateCcw size={14} />
          </button>

          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
            title="Salin Kode"
          >
            {copied ? <Check size={14} className="accent-text" /> : <Copy size={14} />}
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
              title="Tutup Live Editor (Ctrl + \)"
            >
              <PanelRightClose size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Top Half: Live Monaco Code Editor */}
      <div className="flex-1 min-h-[240px] relative bg-[#0c0c0e]">
        <Editor
          height="100%"
          language={langConfig.editorLang || "plaintext"}
          value={code}
          onChange={(val) => setCode(val || "")}
          onMount={handleEditorMount}
          theme={theme === "dark" ? "vs-dark" : "light"}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: "'JetBrains Mono', monospace",
            lineHeight: 21,
            padding: { top: 14, bottom: 14 },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            tabSize: 2,
            automaticLayout: true,
            wordWrap: "on",
            renderLineHighlight: "line",
          }}
        />
      </div>

      {/* Bottom Half: Output Terminal & SQL Schema Inspector */}
      <div className="h-[42%] min-h-[200px] flex flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-app)]">
        {/* Bottom Tabs */}
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] shrink-0">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setBottomTab("output")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                bottomTab === "output"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-heading)]"
              }`}
            >
              <Terminal size={13} />
              <span>Output</span>
            </button>

            {isSql && (
              <button
                onClick={() => setBottomTab("schema")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  bottomTab === "schema"
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                }`}
              >
                <Database size={13} />
                <span>Database Schema</span>
                <span className="text-[10px] font-mono opacity-75">({sqlSchema.length})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
            {bottomTab === "output" && execTime && (
              <span className="text-emerald-500 font-semibold">{execTime}</span>
            )}
            {bottomTab === "output" && execSource && (
              <span className="hidden xl:inline truncate max-w-[160px]">{execSource}</span>
            )}
            {bottomTab === "output" && output && (
              <button
                onClick={() => {
                  setOutput("");
                  setIsError(false);
                  setExecTime("");
                }}
                className="p-1 rounded hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-heading)] cursor-pointer"
                title="Bersihkan Output"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Panel Body */}
        <div className="flex-1 overflow-auto p-3.5 font-mono text-xs">
          {bottomTab === "output" ? (
            isError ? (
              <FriendlyErrorBox rawError={output} language={language} codeContext={code} />
            ) : output ? (
              <pre
                className={`text-[var(--text-heading)] leading-relaxed ${
                  isSql ? "whitespace-pre" : "whitespace-pre-wrap break-words"
                }`}
              >
                {output}
              </pre>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-muted)] space-y-1.5 py-6">
                <Terminal size={20} className="opacity-40" />
                <p className="text-xs font-sans">
                  Klik <strong className="text-[var(--text-heading)]">Run</strong> atau tekan{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[10px]">
                    Ctrl + Enter
                  </kbd>{" "}
                  untuk melihat output secara langsung.
                </p>
              </div>
            )
          ) : (
            /* SQL Database Schema Explorer */
            <div className="space-y-2 font-sans">
              <p className="text-[11px] text-[var(--text-muted)]">
                Seluruh tabel di bawah sudah terisi data simulasi. Klik{" "}
                <span className="font-mono font-semibold accent-text">SELECT *</span> untuk
                langsung query.
              </p>

              <div className="space-y-1.5">
                {sqlSchema.map((tbl) => {
                  const isOpen = expandedTable === tbl.name;
                  return (
                    <div
                      key={tbl.name}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
                    >
                      <div className="flex items-center justify-between px-3 py-2">
                        <button
                          onClick={() => setExpandedTable(isOpen ? "" : tbl.name)}
                          className="flex items-center gap-2 text-left cursor-pointer min-w-0 flex-1"
                        >
                          <Table2 size={13} className="accent-text shrink-0" />
                          <span className="font-mono text-xs font-semibold text-[var(--text-heading)] truncate">
                            {tbl.name}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            ({tbl.rowCount} rows)
                          </span>
                        </button>
                        <button
                          onClick={() => handleQuickQueryTable(tbl.name)}
                          className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold accent-soft border cursor-pointer hover:opacity-85 shrink-0"
                        >
                          SELECT *
                        </button>
                      </div>

                      {isOpen && (
                        <div className="px-3 pb-2.5 pt-1 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {tbl.columns.map((col) => (
                              <div
                                key={col.name}
                                className="flex items-center justify-between text-[11px] font-mono px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                              >
                                <span className="flex items-center gap-1 text-[var(--text-heading)] truncate">
                                  {col.isPrimaryKey && (
                                    <Key size={10} className="text-amber-500 shrink-0" />
                                  )}
                                  <span>{col.name}</span>
                                </span>
                                <span className="text-[10px] text-[var(--text-muted)] ml-2 shrink-0">
                                  {col.type}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
