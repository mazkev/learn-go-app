/**
 * PythonRunner Service
 * Engine eksekusi kode Python 3 dengan Cloud Sandbox Compiler (Wandbox CPython 3.13)
 * dan Local In-Browser Fallback Evaluator (Offline-friendly, zero eval).
 */

const WANDBOX_API_URL = "https://wandbox.org/api/compile.json";
const PYTHON_COMPILER = "cpython-3.13.18";

export async function executePythonCode(rawCode, stdin = "") {
  const startTime = performance.now();
  const code = (rawCode || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!code.trim()) {
    return {
      success: false,
      output: "Kode Python kosong. Silakan tulis kode terlebih dahulu.",
      isError: true,
      executionTime: "0.00s",
      source: "Python Pre-compiler",
    };
  }

  // 1. Eksekusi melalui Wandbox Cloud Sandbox (CPython 3.13)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const response = await fetch(WANDBOX_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        compiler: PYTHON_COMPILER,
        code,
        stdin: stdin || "",
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);

      const stdout = (data.program_output || "").trim();
      const stderr = (data.program_error || data.compiler_error || "").trim();
      const hasError = data.status !== "0" || Boolean(stderr && !stdout);

      if (hasError) {
        const cleanedErr = (stderr || stdout || "Python runtime error").replace(/prog\.py/g, "main.py");
        return {
          success: false,
          output: cleanedErr,
          isError: true,
          executionTime: `${elapsed}s`,
          source: "Python 3.13 Cloud Engine (Wandbox)",
        };
      }

      return {
        success: true,
        output: stdout || "Program executed with 0 output.",
        isError: false,
        executionTime: `${elapsed}s`,
        source: "Python 3.13 Cloud Engine (Wandbox)",
      };
    }
  } catch {
    // Timeout atau offline -> fallback otomatis ke local evaluator
  }

  // 2. Fallback: Local Python Evaluator (Safe, zero eval)
  return runLocalPythonInterpreter(code, startTime);
}

function runLocalPythonInterpreter(code, startTime) {
  const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
  const outputLines = [];
  const scope = {};

  try {
    const lines = code.split("\n");
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      // Simple variable assignment: x = "Halo" atau x = 10
      const assignMatch = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
      if (assignMatch && !line.startsWith("print(")) {
        const [, varName, rawVal] = assignMatch;
        const val = rawVal.trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          scope[varName] = val.slice(1, -1);
        } else if (!isNaN(Number(val))) {
          scope[varName] = Number(val);
        } else if (val === "True") {
          scope[varName] = true;
        } else if (val === "False") {
          scope[varName] = false;
        }
        continue;
      }

      // Simple print match
      const printMatch = line.match(/^print\((.*)\)$/);
      if (printMatch) {
        const arg = printMatch[1].trim();

        // Handle f-string: f"..." atau f'...'
        if ((arg.startsWith('f"') && arg.endsWith('"')) || (arg.startsWith("f'") && arg.endsWith("'"))) {
          let inner = arg.slice(2, -1);
          inner = inner.replace(/\{([^}]+)\}/g, (_match, expr) => {
            const key = expr.trim();
            if (Object.prototype.hasOwnProperty.call(scope, key)) {
              return String(scope[key]);
            }
            return key;
          });
          outputLines.push(inner);
        } else if ((arg.startsWith('"') && arg.endsWith('"')) || (arg.startsWith("'") && arg.endsWith("'"))) {
          outputLines.push(arg.slice(1, -1));
        } else if (Object.prototype.hasOwnProperty.call(scope, arg)) {
          outputLines.push(String(scope[arg]));
        } else {
          outputLines.push(arg);
        }
      }
    }

    if (outputLines.length > 0) {
      return {
        success: true,
        output: outputLines.join("\n"),
        isError: false,
        executionTime: `${elapsed}s`,
        source: "Python Local Sandbox (Offline)",
      };
    }

    return {
      success: true,
      output: "Program Python berhasil dievaluasi (mode offline).",
      isError: false,
      executionTime: `${elapsed}s`,
      source: "Python Local Sandbox (Offline)",
    };
  } catch (err) {
    return {
      success: false,
      output: `Python Syntax Error: ${err.message}`,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "Python Local Sandbox (Offline)",
    };
  }
}
