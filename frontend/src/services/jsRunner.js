/**
 * JavaScript & TypeScript Runner Service
 * Engine eksekusi kode JS/TS instan berbasis Isolated Web Worker Sandbox
 * dengan proteksi DOM, jaringan, dan infinite loop timeout.
 */

import { runInSandbox } from "./sandboxWorker.js";

export async function executeJsCode(rawCode) {
  const startTime = performance.now();
  const code = (rawCode || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!code.trim()) {
    return {
      success: false,
      output: "Kode JavaScript kosong. Silakan tulis kode terlebih dahulu.",
      isError: true,
      executionTime: "0.00s",
      source: "JavaScript V8 Sandbox Worker",
    };
  }

  // Strip simple TypeScript type annotations for browser runtime
  const sanitizedCode = code
    .replace(/:\s*(string|number|boolean|any|void|object|unknown|never)(\[\])?/g, "")
    .replace(/interface\s+\w+\s*\{[^}]*\}/g, "")
    .replace(/type\s+\w+\s*=\s*[^;]+;/g, "");

  const result = await runInSandbox({
    mode: "js",
    code: sanitizedCode,
    timeoutMs: 3500,
  });

  const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);

  if (!result.ok) {
    return {
      success: false,
      output: `${result.errorName || "Error"}: ${result.errorMessage}`,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "JavaScript V8 Sandbox Worker",
    };
  }

  const outputText =
    result.outputLines && result.outputLines.length > 0
      ? result.outputLines.join("\n")
      : "Program executed successfully with 0 output.";

  return {
    success: true,
    output: outputText,
    isError: false,
    executionTime: `${elapsed}s`,
    source: "JavaScript V8 Sandbox Worker",
  };
}
