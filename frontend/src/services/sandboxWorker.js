/**
 * Isolated Web Worker Sandbox Utility
 * Mengeksekusi kode JS / hasil transpilasi Java & Go di thread terpisah (Blob Worker):
 * - Terisolasi penuh dari DOM (window, document, localStorage tidak dapat diakses).
 * - Memblokir API jaringan (fetch, XMLHttpRequest, WebSocket, importScripts).
 * - Proteksi Infinite Loop via timeout otomatis (worker.terminate()).
 * - Proteksi Output Flood (maksimal 2.000 baris output).
 */

const MAX_OUTPUT_LINES = 2000;

const WORKER_SCRIPT = `
"use strict";

// Blokir API jaringan & loader eksternal di dalam worker
try {
  self.fetch = () => { throw new Error("Network access (fetch) dinonaktifkan di sandbox."); };
  self.XMLHttpRequest = function() { throw new Error("Network access (XHR) dinonaktifkan di sandbox."); };
  self.WebSocket = function() { throw new Error("Network access (WebSocket) dinonaktifkan di sandbox."); };
  self.importScripts = () => { throw new Error("importScripts dinonaktifkan di sandbox."); };
} catch {}

function formatArg(arg) {
  if (typeof arg === "object" && arg !== null) {
    try {
      return JSON.stringify(arg, null, 2);
    } catch {
      return String(arg);
    }
  }
  return String(arg);
}

function formatPrintf(format, ...args) {
  let i = 0;
  return String(format)
    .replace(/\\\\n/g, "\\n")
    .replace(/\\\\t/g, "\\t")
    .replace(/%(\\.\\d+)?[vdfsTbcxq%]/g, (match, precision) => {
      if (match === "%%") return "%";
      const val = args[i++];
      if (val === undefined) return "";
      if (match.endsWith("T")) return typeof val;
      if (match.endsWith("f") && precision) {
        const digits = parseInt(precision.slice(1), 10);
        return Number(val).toFixed(digits);
      }
      if (match.endsWith("q")) return JSON.stringify(String(val));
      return String(val);
    });
}

self.onmessage = async (event) => {
  const { mode, code, maxLines = 2000 } = event.data || {};
  const outputLines = [];
  const deferLogs = [];
  let truncated = false;

  const pushLine = (line) => {
    if (outputLines.length >= maxLines) {
      truncated = true;
      return;
    }
    outputLines.push(line);
  };

  try {
    if (mode === "js") {
      const customConsole = {
        log: (...args) => pushLine(args.map(formatArg).join(" ")),
        error: (...args) => pushLine("[ERROR] " + args.map(formatArg).join(" ")),
        warn: (...args) => pushLine("[WARN] " + args.map(formatArg).join(" ")),
        info: (...args) => pushLine("[INFO] " + args.map(formatArg).join(" ")),
      };
      const runner = new Function("console", '"use strict";\\n' + code);
      const res = runner(customConsole);
      if (res && typeof res.then === "function") {
        await res;
      }
    } else if (mode === "java") {
      const out = {
        println: (...args) => pushLine(args.join(" ")),
        print: (...args) => {
          const text = args.join("");
          if (outputLines.length === 0) {
            pushLine(text);
          } else {
            outputLines[outputLines.length - 1] += text;
          }
        },
        printf: (format, ...args) => pushLine(formatPrintf(format, ...args)),
      };
      const runFn = new Function("out", code);
      runFn(out);
    } else if (mode === "go") {
      const sandboxConsole = {
        log: (...args) => pushLine(args.join(" ")),
        printf: (format, ...args) => pushLine(formatPrintf(format, ...args)),
        defer: (msg) => {
          if (deferLogs.length < maxLines) deferLogs.push(msg);
        },
      };
      const fmt = {
        Println: (...args) => sandboxConsole.log(...args),
        Printf: (fmtStr, ...args) => sandboxConsole.printf(fmtStr, ...args),
        Print: (...args) => pushLine(args.join("")),
        Fprintln: (_w, ...args) => sandboxConsole.log(...args),
        Fprintf: (_w, fmtStr, ...args) => sandboxConsole.printf(fmtStr, ...args),
      };
      const executeFunction = new Function("console", "fmt", code);
      executeFunction(sandboxConsole, fmt);
      if (deferLogs.length > 0) {
        for (const msg of deferLogs.reverse()) {
          pushLine(msg);
        }
      }
    } else {
      throw new Error("Unsupported sandbox mode: " + mode);
    }

    if (truncated) {
      outputLines.push("... [Output dipotong: melebihi batas " + maxLines + " baris]");
    }

    self.postMessage({ ok: true, outputLines });
  } catch (err) {
    self.postMessage({
      ok: false,
      errorName: err?.name || "Error",
      errorMessage: err?.message || String(err),
      outputLines,
    });
  }
};
`;

let cachedWorkerUrl = null;

function getWorkerBlobUrl() {
  if (!cachedWorkerUrl && typeof Blob !== "undefined" && typeof URL !== "undefined") {
    const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" });
    cachedWorkerUrl = URL.createObjectURL(blob);
  }
  return cachedWorkerUrl;
}

/**
 * Jalankan kode di Web Worker terisolasi dengan timeout.
 * @param {{ mode: "js" | "java" | "go", code: string, timeoutMs?: number }} options
 * @returns {Promise<{ ok: boolean, outputLines: string[], errorName?: string, errorMessage?: string, timedOut?: boolean }>}
 */
export async function runInSandbox({ mode, code, timeoutMs = 3500 }) {
  // Gunakan Web Worker jika tersedia di browser
  if (typeof Worker !== "undefined" && typeof Blob !== "undefined" && typeof URL !== "undefined") {
    return new Promise((resolve) => {
      const workerUrl = getWorkerBlobUrl();
      let worker;
      try {
        worker = new Worker(workerUrl);
      } catch {
        // Fallback jika CSP memblokir blob worker
        resolve(runInDirectFallback({ mode, code }));
        return;
      }

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            worker.terminate();
          } catch {}
          const secs = (timeoutMs / 1000).toFixed(1);
          resolve({
            ok: false,
            timedOut: true,
            outputLines: [],
            errorName: "TimeoutError",
            errorMessage: `Execution Timeout (>${secs}s): Kemungkinan terjadi infinite loop (perulangan tak terbatas). Proses dihentikan otomatis demi keamanan browser.`,
          });
        }
      }, timeoutMs);

      worker.onmessage = (e) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          worker.terminate();
        } catch {}
        resolve(e.data);
      };

      worker.onerror = (e) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          worker.terminate();
        } catch {}
        resolve({
          ok: false,
          outputLines: [],
          errorName: "RuntimeError",
          errorMessage: e?.message || "Terjadi kesalahan runtime di sandbox worker.",
        });
      };

      worker.postMessage({ mode, code, maxLines: MAX_OUTPUT_LINES });
    });
  }

  // Fallback untuk non-browser environment (misal Node.js unit test)
  return runInDirectFallback({ mode, code });
}

async function runInDirectFallback({ mode, code }) {
  const outputLines = [];
  const deferLogs = [];

  const formatArg = (arg) => {
    if (typeof arg === "object" && arg !== null) {
      try {
        return JSON.stringify(arg, null, 2);
      } catch {
        return String(arg);
      }
    }
    return String(arg);
  };

  const formatPrintf = (format, ...args) => {
    let i = 0;
    return String(format)
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/%(\.\d+)?[vdfsTbcxq%]/g, (match, precision) => {
        if (match === "%%") return "%";
        const val = args[i++];
        if (val === undefined) return "";
        if (match.endsWith("T")) return typeof val;
        if (match.endsWith("f") && precision) {
          const digits = parseInt(precision.slice(1), 10);
          return Number(val).toFixed(digits);
        }
        if (match.endsWith("q")) return JSON.stringify(String(val));
        return String(val);
      });
  };

  try {
    if (mode === "js") {
      const customConsole = {
        log: (...args) => outputLines.push(args.map(formatArg).join(" ")),
        error: (...args) => outputLines.push("[ERROR] " + args.map(formatArg).join(" ")),
        warn: (...args) => outputLines.push("[WARN] " + args.map(formatArg).join(" ")),
        info: (...args) => outputLines.push("[INFO] " + args.map(formatArg).join(" ")),
      };
      const runner = new Function("console", `"use strict";\n${code}`);
      const res = runner(customConsole);
      if (res && typeof res.then === "function") await res;
    } else if (mode === "java") {
      const out = {
        println: (...args) => outputLines.push(args.join(" ")),
        print: (...args) => {
          const text = args.join("");
          if (outputLines.length === 0) outputLines.push(text);
          else outputLines[outputLines.length - 1] += text;
        },
        printf: (format, ...args) => outputLines.push(formatPrintf(format, ...args)),
      };
      const runFn = new Function("out", code);
      runFn(out);
    } else if (mode === "go") {
      const sandboxConsole = {
        log: (...args) => outputLines.push(args.join(" ")),
        printf: (format, ...args) => outputLines.push(formatPrintf(format, ...args)),
        defer: (msg) => deferLogs.push(msg),
      };
      const fmt = {
        Println: (...args) => sandboxConsole.log(...args),
        Printf: (fmtStr, ...args) => sandboxConsole.printf(fmtStr, ...args),
        Print: (...args) => outputLines.push(args.join("")),
        Fprintln: (_w, ...args) => sandboxConsole.log(...args),
        Fprintf: (_w, fmtStr, ...args) => sandboxConsole.printf(fmtStr, ...args),
      };
      const executeFunction = new Function("console", "fmt", code);
      executeFunction(sandboxConsole, fmt);
      if (deferLogs.length > 0) {
        outputLines.push(...deferLogs.reverse());
      }
    }
    return { ok: true, outputLines };
  } catch (err) {
    return {
      ok: false,
      errorName: err?.name || "Error",
      errorMessage: err?.message || String(err),
      outputLines,
    };
  }
}
