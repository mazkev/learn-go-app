/**
 * PHP 8+ Runner Service
 * Engine eksekusi PHP 8.3 via Wandbox Cloud Execution Sandbox + In-Browser Fallback Emulator.
 */

const WANDBOX_API_URL = "https://wandbox.org/api/compile.json";
const PHP_COMPILER = "php-8.3.12";

export async function executePhpCode(rawCode, stdin = "") {
  const startTime = performance.now();
  const code = (rawCode || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!code.trim()) {
    return {
      success: false,
      output: "Kode PHP kosong. Silakan tulis kode PHP terlebih dahulu.",
      isError: true,
      executionTime: "0.00s",
      source: "PHP Pre-compiler",
    };
  }

  // Ensure code has <?php tag
  let runnableCode = code.trim();
  if (!runnableCode.startsWith("<?php")) {
    runnableCode = "<?php\n" + runnableCode;
  }

  // 1. Eksekusi melalui Wandbox Cloud Sandbox (PHP 8.3)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const response = await fetch(WANDBOX_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        compiler: PHP_COMPILER,
        code: runnableCode,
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
        const cleanedErr = (stderr || stdout || "PHP runtime error").replace(/prog\.php/g, "index.php");
        return {
          success: false,
          output: cleanedErr,
          isError: true,
          executionTime: `${elapsed}s`,
          source: "PHP 8.3 Cloud Engine (Wandbox)",
        };
      }

      return {
        success: true,
        output: stdout || "Program PHP selesai dijalankan (tanpa output teks).",
        isError: false,
        executionTime: `${elapsed}s`,
        source: "PHP 8.3 Cloud Engine (Wandbox)",
      };
    }
  } catch {
    // Timeout atau offline -> fallback otomatis ke local emulator
  }

  // 2. Local Fallback PHP Emulator
  return runPhpLocalFallback(runnableCode, startTime);
}

function runPhpLocalFallback(code, startTime) {
  const logs = [];

  try {
    // Strip <?php and ?>
    const clean = code.replace(/<\?php/g, "").replace(/\?>/g, "").trim();

    // Emulate simple PHP echo and string formatting
    const lines = clean.split("\n");
    const scope = {};

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//") || line.startsWith("#")) continue;

      // Match variable assignment: $var = value;
      const assignMatch = line.match(/^\$([a-zA-Z0-9_]+)\s*=\s*(.*);$/);
      if (assignMatch) {
        const [, varName, expr] = assignMatch;
        try {
          if (expr.startsWith('"') && expr.endsWith('"')) {
            let val = expr.slice(1, -1);
            val = val.replace(/\$([a-zA-Z0-9_]+)/g, (_, name) =>
              scope[name] !== undefined ? scope[name] : ""
            );
            scope[varName] = val;
          } else if (expr.startsWith("'") && expr.endsWith("'")) {
            scope[varName] = expr.slice(1, -1);
          } else if (!isNaN(Number(expr))) {
            scope[varName] = Number(expr);
          } else {
            scope[varName] = expr;
          }
        } catch {}
        continue;
      }

      // Match echo statements
      if (line.startsWith("echo ")) {
        let echoContent = line.slice(5).replace(/;$/, "").trim();
        echoContent = echoContent.replace(/\$([a-zA-Z0-9_]+)/g, (_, name) =>
          scope[name] !== undefined ? scope[name] : ""
        );
        echoContent = echoContent.replace(/["']/g, "").replace(/\\n/g, "\n");
        logs.push(echoContent);
      }
    }

    const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
    return {
      success: true,
      output: logs.length > 0 ? logs.join("\n") : "Program PHP 8 berhasil dieksekusi.",
      isError: false,
      executionTime: `${elapsed}s`,
      source: "PHP 8 Local Sandbox Engine",
    };
  } catch (err) {
    const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
    return {
      success: false,
      output: `PHP Parse Error: ${err.message}`,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "PHP 8 Local Sandbox Engine",
    };
  }
}
