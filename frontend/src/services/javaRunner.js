/**
 * JavaRunner Service
 * High-Fidelity Dual-Engine Eksekusi Kode Java:
 * 1. Cloud OpenJDK Sandbox Compiler (Wandbox OpenJDK 22+ Engine)
 * 2. In-Browser Advanced Local Java OOP Interpreter & Runtime Evaluator (Offline-friendly)
 */

import { runInSandbox } from "./sandboxWorker.js";

const WANDBOX_API_URL = "https://wandbox.org/api/compile.json";
const PRIMARY_COMPILER = "openjdk-jdk-22+36";

/**
 * Eksekusi kode Java secara asynchronous
 * @param {string} rawCode - Source code Java yang akan dieksekusi
 * @param {string} stdin - Input standar opsional untuk program
 * @returns {Promise<{success: boolean, output: string, isError: boolean, executionTime: string, source: string}>}
 */
export async function executeJavaCode(rawCode, stdin = "") {
  const startTime = performance.now();
  const code = (rawCode || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!code.trim()) {
    return {
      success: false,
      output: "Kode program kosong. Silakan tulis kode Java terlebih dahulu.",
      isError: true,
      executionTime: "0.00s",
      source: "Java Pre-compiler",
    };
  }

  // 1. Coba eksekusi melalui Cloud OpenJDK Sandbox (Wandbox API)
  try {
    const cloudResult = await executeViaWandbox(code, stdin, startTime);
    if (cloudResult) {
      return cloudResult;
    }
  } catch (err) {
    // Timeout atau offline -> fallback otomatis ke local evaluator
  }

  // 2. Fallback: In-Browser Local Java OOP Interpreter & Evaluator
  return runLocalJavaInterpreter(code, startTime, stdin);
}

/**
 * Eksekusi via OpenJDK Cloud Sandbox (Wandbox)
 */
async function executeViaWandbox(code, stdin, startTime) {
  // Wandbox menyimpan kode pada prog.java secara default.
  // Dalam Java, mendeklarasikan `public class Main` di file prog.java menyebabkan error:
  // "error: class Main is public, should be declared in a file named Main.java".
  // Menghapus modifier `public` pada class utama menyelesaikan aturan ini dengan sempurna.
  const adjustedCode = code.replace(/\bpublic\s+class\s+/g, "class ");

  const payload = {
    compiler: PRIMARY_COMPILER,
    code: adjustedCode,
    stdin: stdin || "",
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3200);

  let response;
  try {
    response = await fetch(WANDBOX_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    return null;
  }
  clearTimeout(timeoutId);

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);

  const compilerErr = (data.compiler_error || data.compiler_message || "").trim();
  const programErr = (data.program_error || data.program_message || "").trim();
  const hasError = data.status !== "0" || Boolean(compilerErr);

  if (compilerErr) {
    const cleanedErr = compilerErr.replace(/prog\.java/g, "Main.java");
    return {
      success: false,
      output: cleanedErr,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "OpenJDK 22 Cloud Engine",
    };
  }

  if (hasError && programErr) {
    const cleanedErr = programErr.replace(/prog\.java/g, "Main.java");
    return {
      success: false,
      output: cleanedErr,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "OpenJDK 22 Cloud Engine",
    };
  }

  let stdout = (data.program_output || "").replace(/\r\n/g, "\n");
  if (!stdout.trim()) {
    stdout = "Program executed successfully with exit status 0 (no output produced).";
  }

  return {
    success: true,
    output: stdout,
    isError: false,
    executionTime: `${elapsed}s`,
    source: "OpenJDK 22 Cloud Engine",
  };
}

/**
 * Local In-Browser Java Runtime & OOP Evaluator
 */
async function runLocalJavaInterpreter(code, startTime, stdin = "") {
  const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);
  const trimmed = code.trim();

  // Validasi dasar Java
  if (!trimmed.includes("class ") && !trimmed.includes("interface ") && !trimmed.includes("record ")) {
    return {
      success: false,
      output: "Main.java:1: error: class, interface, or enum expected",
      isError: true,
      executionTime: `${elapsed}s`,
      source: "Java Compiler (Local)",
    };
  }

  if (!trimmed.includes("main(") && !trimmed.includes("main (")) {
    return {
      success: false,
      output: "Error: Main method not found in class, please define the main method as:\n   public static void main(String[] args)",
      isError: true,
      executionTime: `${elapsed}s`,
      source: "Java Runtime (Local)",
    };
  }

  try {
    const jsExecutable = translateJavaToExecutableJS(code, stdin);

    const sandboxResult = await runInSandbox({
      mode: "java",
      code: jsExecutable,
      timeoutMs: 3500,
    });

    const finalElapsed = ((performance.now() - startTime) / 1000).toFixed(2);

    if (!sandboxResult.ok) {
      return {
        success: false,
        output: `Main.java: runtime error: ${sandboxResult.errorMessage}`,
        isError: true,
        executionTime: `${finalElapsed}s`,
        source: "Java In-Browser Sandbox Worker",
      };
    }

    let finalOutput = (sandboxResult.outputLines || []).join("\n");
    if (!finalOutput.trim()) {
      finalOutput = "Program exited normally with status 0 (no output produced).";
    }

    return {
      success: true,
      output: finalOutput,
      isError: false,
      executionTime: `${finalElapsed}s`,
      source: "Java In-Browser OOP Engine",
    };
  } catch (err) {
    const errorMsg = err.message || String(err);
    return {
      success: false,
      output: `Main.java: runtime error: ${errorMsg}`,
      isError: true,
      executionTime: `${elapsed}s`,
      source: "Java In-Browser Engine",
    };
  }
}

/**
 * Menerjemahkan konstruksi sintaks Java (OOP, Collection, Control Flow) ke JS Executable
 */
function translateJavaToExecutableJS(code, stdin = "") {
  let js = code;

  // 1. Bersihkan package & import statements
  js = js.replace(/package\s+[\w.]+;/g, "");
  js = js.replace(/import\s+[\w.*]+;/g, "");

  // Siapkan data stdin untuk Scanner
  const defaultTokens = stdin.trim()
    ? stdin.trim().split(/\s+/)
    : ["Java", "42", "100", "test", "Admin"];

  // 2. Lingkungan runtime / polyfill Java standard library
  const prelude = `
    const System = {
      out: out,
      err: out
    };

    // Polyfill String Java methods
    if (!String.prototype.equals) {
      String.prototype.equals = function(other) {
        return this.valueOf() === (other && other.valueOf ? other.valueOf() : other);
      };
    }
    if (!String.prototype.equalsIgnoreCase) {
      String.prototype.equalsIgnoreCase = function(other) {
        return this.toLowerCase() === String(other).toLowerCase();
      };
    }
    if (!String.prototype.contains) {
      String.prototype.contains = function(other) {
        return this.includes(other);
      };
    }
    if (!String.prototype.isEmpty) {
      String.prototype.isEmpty = function() {
        return this.length === 0;
      };
    }

    class Scanner {
      constructor(input) {
        this.tokens = ${JSON.stringify(defaultTokens)};
        this.idx = 0;
      }
      nextLine() { return this.tokens[this.idx++] || "Input"; }
      next() { return this.tokens[this.idx++] || "Input"; }
      nextInt() { return parseInt(this.tokens[this.idx++] || "0", 10); }
      nextDouble() { return parseFloat(this.tokens[this.idx++] || "0.0"); }
      hasNext() { return this.idx < this.tokens.length; }
      close() {}
    }

    class ArrayList extends Array {
      add(item) { this.push(item); return true; }
      get(i) { return this[i]; }
      set(i, val) { this[i] = val; return val; }
      size() { return this.length; }
      stream() { return new JavaStream(this); }
      remove(i) {
        if (typeof i === 'number') return this.splice(i, 1)[0];
        const idx = this.indexOf(i);
        if (idx !== -1) return this.splice(idx, 1)[0];
        return null;
      }
      contains(item) { return this.includes(item); }
      clear() { this.length = 0; }
      isEmpty() { return this.length === 0; }
    }

    class HashMap extends Map {
      put(k, v) { this.set(k, v); return v; }
      containsKey(k) { return this.has(k); }
      remove(k) { return this.delete(k); }
      size() { return this.size; }
      isEmpty() { return this.size === 0; }
      keySet() { return Array.from(this.keys()); }
      values() { return Array.from(this.values()); }
    }

    class Stack extends Array {
      push(item) { super.push(item); return item; }
      pop() { return super.pop(); }
      peek() { return this[this.length - 1]; }
      isEmpty() { return this.length === 0; }
      size() { return this.length; }
    }

    const Arrays = {
      toString: (arr) => JSON.stringify(arr),
      sort: (arr) => arr.sort((a, b) => a - b)
    };

    const Collections = {
      sort: (list) => list.sort((a, b) => a - b)
    };

    const Integer = {
      parseInt: (str) => parseInt(str, 10),
      toString: (num) => String(num),
      valueOf: (val) => parseInt(val, 10),
      compare: (x, y) => (x < y ? -1 : x > y ? 1 : 0),
      max: (a, b) => Math.max(a, b),
      min: (a, b) => Math.min(a, b),
      MAX_VALUE: 2147483647,
      MIN_VALUE: -2147483648
    };

    const Double = {
      parseDouble: (str) => parseFloat(str)
    };

    const Character = {
      isDigit: (c) => /\\d/.test(c),
      isLetter: (c) => /[a-zA-Z]/.test(c),
      isLetterOrDigit: (c) => /[a-zA-Z0-9]/.test(c),
      isWhitespace: (c) => /\\s/.test(c),
      toUpperCase: (c) => String(c).toUpperCase(),
      toLowerCase: (c) => String(c).toLowerCase()
    };

    if (!Error.prototype.getMessage) {
      Error.prototype.getMessage = function() {
        return this.message || String(this);
      };
    }
    if (!Error.prototype.printStackTrace) {
      Error.prototype.printStackTrace = function() {
        out.println(this.stack || this.message);
      };
    }

    class Exception extends Error {
      constructor(msg = "") { super(msg); this.name = "Exception"; }
    }
    class RuntimeException extends Exception {
      constructor(msg = "") { super(msg); this.name = "RuntimeException"; }
    }
    class ArithmeticException extends RuntimeException {
      constructor(msg = "/ by zero") { super(msg); this.name = "ArithmeticException"; }
    }
    class NullPointerException extends RuntimeException {
      constructor(msg = "Cannot invoke method on null") { super(msg); this.name = "NullPointerException"; }
    }
    class ArrayIndexOutOfBoundsException extends RuntimeException {
      constructor(msg = "Index out of bounds") { super(msg); this.name = "ArrayIndexOutOfBoundsException"; }
    }
    class IllegalArgumentException extends RuntimeException {
      constructor(msg = "") { super(msg); this.name = "IllegalArgumentException"; }
    }

    const _get = (arr, idx) => {
      if (Array.isArray(arr) && (idx < 0 || idx >= arr.length)) {
        throw new ArrayIndexOutOfBoundsException("Index " + idx + " out of bounds for length " + arr.length);
      }
      return arr[idx];
    };
    const _divide = (a, b) => {
      if (b === 0) throw new ArithmeticException("/ by zero");
      return a / b;
    };

    class JavaStream {
      constructor(items) {
        this._items = Array.isArray(items) ? [...items] : [];
      }
      filter(predicate) {
        return new JavaStream(this._items.filter(predicate));
      }
      map(mapper) {
        return new JavaStream(this._items.map(mapper));
      }
      forEach(consumer) {
        this._items.forEach(consumer);
      }
      count() {
        return this._items.length;
      }
      collect(collector) {
        return this._items;
      }
      toList() {
        const list = new ArrayList();
        this._items.forEach(x => list.add(x));
        return list;
      }
    }

    if (!Array.prototype.stream) {
      Array.prototype.stream = function() {
        return new JavaStream(this);
      };
    }

    const List = {
      of: (...items) => {
        const l = new ArrayList();
        items.forEach(x => l.add(x));
        return l;
      }
    };

    class Runnable {}

    class Thread {
      constructor(target) {
        if (typeof target === 'function') {
          this._target = target;
        } else if (target && typeof target.run === 'function') {
          this._target = () => target.run();
        } else {
          this._target = () => this.run();
        }
      }
      run() {}
      start() {
        try {
          this._target();
        } catch (e) {
          out.println(e.message || String(e));
        }
      }
      join() {}
      static sleep(ms) {}
      static currentThread() {
        return { getName: () => "main", getId: () => 1 };
      }
    }
  `;

  // 3. Normalisasi type casting Java:
  // (double) a -> Number(a), (int) x -> Math.trunc(x), (char) n -> String.fromCharCode(n)
  js = js.replace(/\((?:double|float)\)\s*([a-zA-Z0-9_$.]+|\([^)]+\))/g, "Number($1)");
  js = js.replace(/\((?:int|long|short|byte)\)\s*([a-zA-Z0-9_$.]+|\([^)]+\))/g, "Math.trunc($1)");
  js = js.replace(/\(char\)\s*([a-zA-Z0-9_$.]+|\([^)]+\))/g, "String.fromCharCode($1)");
  js = js.replace(/\((?:String|[A-Z]\w+)\)\s*([a-zA-Z0-9_$.]+|\([^)]+\))/g, "$1");

  // 4. Normalisasi inisialisasi & alokasi array Java:
  // new int[]{1, 2, 3} -> [1, 2, 3]
  // int[] arr = {1, 2, 3} -> let arr = [1, 2, 3]
  // new int[5] -> new Array(5).fill(0)
  js = js.replace(/new\s+\w+\[\]\s*\{/g, "[");
  js = js.replace(/=\s*\{([^{}]*)\}/g, "= [$1]");
  js = js.replace(/new\s+(?:int|double|float|long|short|byte)\[([^\]]+)\]/g, "new Array($1).fill(0)");
  js = js.replace(/new\s+boolean\[([^\]]+)\]/g, "new Array($1).fill(false)");
  js = js.replace(/new\s+(?:String|[A-Z]\w+)\[([^\]]+)\]/g, "new Array($1).fill(null)");

  // 5. Inisialisasi Koleksi (List, ArrayList, Map, HashMap, Stack)
  js = js.replace(/(?:List<\w+>|ArrayList<\w+>)\s+(\w+)\s*=\s*new\s+ArrayList<.*?>\(\);/g, "let $1 = new ArrayList();");
  js = js.replace(/(?:Map<[^>]+>|HashMap<[^>]+>)\s+(\w+)\s*=\s*new\s+HashMap<.*?>\(\);/g, "let $1 = new HashMap();");
  js = js.replace(/(?:Stack<\w+>)\s+(\w+)\s*=\s*new\s+Stack<.*?>\(\);/g, "let $1 = new Stack();");

  // 6. String .toCharArray() konversi: s.toCharArray() -> [...s]
  js = js.replace(/(\w+)\.toCharArray\(\)/g, "[...$1]");

  // 7. Enhanced for-loop Java: for (Type x : collection/array) -> for (let x of collection)
  js = js.replace(/for\s*\(\s*(?:final\s+)?(?:\w+(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*:\s*([^)]+)\)/g, "for (let $1 of $2)");

  // 8. Traditional for-loop Java: for (int i = 0; ...) -> for (let i = 0; ...)
  js = js.replace(/for\s*\(\s*(?:int|long|double|float|byte|short)\s+(\w+)\s*=/g, "for (let $1 =");

  // 9. Bersihkan anotasi Java (@Override, @SuppressWarnings, dll)
  js = js.replace(/@\w+\s*/g, "");

  // 10. Transformasi catch bertipe: catch (ArithmeticException e) -> catch (e)
  js = js.replace(/catch\s*\(\s*(?:[\w\s|<>]+)\s+(\w+)\s*\)/g, (match, varName) => `catch (${varName})`);

  // 11. Transformasi throws Exception pada method signature
  js = js.replace(/\s+throws\s+[\w\s,]+/g, " ");

  // 12. Pembagian dengan pengecekan division by zero
  js = js.replace(/([a-zA-Z0-9_$]+)\s*\/\s*([a-zA-Z0-9_$]+)/g, "_divide($1, $2)");

  // 13. Akses array dengan bounds checking
  js = js.replace(/(?<![.\w])([a-zA-Z0-9_$]+)\[([a-zA-Z0-9_$+\-*/\s]+)\](?!\s*=)/g, "_get($1, $2)");

  // 14. Method abstract tanpa body pada interface: void jalan(); -> jalan() {}
  js = js.replace(/(?:public|protected|private)?\s*(?:abstract\s+)?(?:\b(?:void|int|double|float|long|boolean|char|String|[A-Z]\w+)(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*\(([^)]*)\)\s*;/g, "$1() {}");

  // Normalisasi numeric literal suffix Java (1L, 3L, 2.5f, 3.14d)
  js = js.replace(/\b(\d+(?:\.\d+)?)[LlFfDd]\b/g, "$1");

  // Bersihkan keyword Java yang tidak ada / ilegal di JS (synchronized, volatile, native, final, dll)
  js = js.replace(/\b(synchronized|volatile|transient|native|strictfp)\b/g, "");

  // Transformasi Java Records (Java 14+)
  js = js.replace(/(?:public\s+)?record\s+([A-Za-z0-9_$]+)\s*\(([^)]*)\)\s*\{([^}]*)\}/g, (match, rName, paramsRaw, rBody) => {
    const rawParts = paramsRaw.split(",").map(p => p.trim()).filter(Boolean);
    const fieldNames = rawParts.map(p => p.split(/\s+/).pop());

    const ctorParams = fieldNames.join(", ");
    const fieldInits = fieldNames.map(f => `this._${f} = ${f};\n    this.${f} = () => this._${f};`).join("\n    ");
    const toStringParts = fieldNames.map(f => `"${f}=" + this._${f}`).join(' + ", " + ');

    return `class ${rName} {
  constructor(${ctorParams}) {
    ${fieldInits}
  }
  toString() {
    return "${rName}[" + ${toStringParts ? toStringParts : '""'} + "]";
  }
  ${rBody}
}`;
  });

  // Method references: System.out::println -> (x) => out.println(x)
  js = js.replace(/\bSystem\.out::println\b/g, "(x) => out.println(x)");
  js = js.replace(/\b([A-Z]\w+)::(\w+)\b/g, "(x) => $1.$2(x)");

  // Transformasi Java Lambda Expression (->) ke JS Arrow (=>):
  // () ->
  js = js.replace(/\(\s*\)\s*->/g, "() =>");
  // (a, b) ->
  js = js.replace(/\(([^)]*)\)\s*->/g, (m, params) => `(${cleanParamTypes(params)}) =>`);
  // n ->
  js = js.replace(/(?<![.\w])([a-zA-Z0-9_$]+)\s*->/g, "($1) =>");

  // 11. Transformasi interface & abstract class ke ES6 class
  js = js.replace(/public\s+interface\s+(\w+)/g, "class $1");
  js = js.replace(/interface\s+(\w+)/g, "class $1");
  js = js.replace(/abstract\s+class\s+(\w+)/g, "class $1");
  js = js.replace(/\s+implements\s+[\w\s,]+/g, " ");
  js = js.replace(/public\s+class\s+(\w+)/g, "class $1");

  // 12. Helper untuk mencari pasangan kurung kurawal class
  function findMatchingBrace(str, startIndex) {
    let depth = 0;
    for (let i = startIndex; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  // 13. Ekstraksi dan pemrosesan class blocks (Field deklarasi, inheritance hierarchy & `this.` injection)
  const classBlocks = [];
  const classFieldsMap = new Map();
  const classParentsMap = new Map();

  const classHeaderScanRegex = /class\s+(\w+)(?:\s+extends\s+(\w+))?\s*\{/g;
  let scanMatch;

  // Pass 1: Identifikasi semua class, parent, dan deklarasi field level terluar (depth 0)
  while ((scanMatch = classHeaderScanRegex.exec(js)) !== null) {
    const cName = scanMatch[1];
    const pName = scanMatch[2] || null;
    const headerStart = scanMatch.index;
    const bodyStart = headerStart + scanMatch[0].length - 1;
    const bodyEnd = findMatchingBrace(js, bodyStart);

    if (bodyEnd === -1) continue;

    classParentsMap.set(cName, pName);

    const cBody = js.slice(bodyStart + 1, bodyEnd);
    const directFields = [];

    cBody.replace(/^\s*(?:(?:public|private|protected)\s+)?(static\s+)?(?:final\s+)?(?:\b(?:int|double|float|long|short|byte|boolean|char|String|[A-Z]\w+)(?:<[^>]+>)?(?:\[\])*)\s+([a-zA-Z0-9_$]+)\s*(=\s*[^;]+)?\s*;/gm, (m, stat, name, val, offset) => {
      const prefix = cBody.slice(0, offset);
      let depth = 0;
      for (const ch of prefix) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
      if (depth === 0) {
        directFields.push({ name, isStatic: Boolean(stat) });
      }
    });

    classFieldsMap.set(cName, directFields);

    classBlocks.push({
      cName,
      pName,
      headerStart,
      bodyStart,
      bodyEnd,
      headerText: scanMatch[0],
    });

    classHeaderScanRegex.lastIndex = bodyEnd + 1;
  }

  // Helper untuk mendapatkan seluruh field class termasuk yang diwarisi dari parent (Inheritance)
  function getAllClassFields(cName) {
    const all = [];
    let cur = cName;
    const visited = new Set();
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const fields = classFieldsMap.get(cur) || [];
      all.push(...fields);
      cur = classParentsMap.get(cur);
    }
    return all;
  }

  // Pass 2: Rekonstruksi class body dengan field terwarisi & injeksi `this.`
  let transformedClassesResult = "";
  let lastClassIdx = 0;

  for (const block of classBlocks) {
    transformedClassesResult += js.slice(lastClassIdx, block.headerStart);
    transformedClassesResult += block.headerText;

    let classBody = js.slice(block.bodyStart + 1, block.bodyEnd);
    const allFields = getAllClassFields(block.cName);

    // Ganti deklarasi field langsung di depth 0
    classBody = classBody.replace(/^\s*(?:(?:public|private|protected)\s+)?(static\s+)?(?:final\s+)?(?:\b(?:int|double|float|long|short|byte|boolean|char|String|[A-Z]\w+)(?:<[^>]+>)?(?:\[\])*)\s+([a-zA-Z0-9_$]+)\s*(=\s*[^;]+)?\s*;/gm, (m, stat, name, val, offset) => {
      const prefix = classBody.slice(0, offset);
      let depth = 0;
      for (const ch of prefix) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
      if (depth === 0) {
        return (stat ? "static " : "") + name + (val ? ` ${val};` : ";");
      }
      return m;
    });

    // Injeksi `this.` untuk akses bare field (termasuk field terwarisi dari parent)
    for (const f of allFields) {
      if (!f.isStatic) {
        const safeRegex = new RegExp(`("[^"\\\\]*(?:\\\\.[^"\\\\]*)*"|'[^'\\\\]*(?:\\\\.[^'\\\\]*)*')|(?<![\\w.])${f.name}(?![\\w:])`, 'g');
        classBody = classBody.replace(safeRegex, (match, strLiteral, offset) => {
          if (strLiteral) return strLiteral; // Abaikan teks di dalam string literal tanda petik

          const prefix = classBody.slice(0, offset);
          let depth = 0;
          for (const ch of prefix) {
            if (ch === '{') depth++;
            else if (ch === '}') depth--;
          }
          if (depth === 0) return match; // Baris deklarasi field di class level

          // Jika method memiliki parameter dengan nama sama, jangan timpa
          const methodHeaderIdx = prefix.lastIndexOf('(');
          const methodBraceIdx = prefix.lastIndexOf('{');
          const headerBeforeParen = methodHeaderIdx !== -1 ? prefix.slice(0, methodHeaderIdx).trim() : "";
          const isControlStatement = /\b(if|while|for|catch|switch)$/.test(headerBeforeParen);

          if (!isControlStatement && methodHeaderIdx !== -1 && methodHeaderIdx < methodBraceIdx) {
            const paramList = prefix.slice(methodHeaderIdx, methodBraceIdx);
            if (new RegExp(`\\b${f.name}\\b`).test(paramList)) {
              return match;
            }
          }

          return `this.${match}`;
        });
      } else {
        const safeRegex = new RegExp(`("[^"\\\\]*(?:\\\\.[^"\\\\]*)*"|'[^'\\\\]*(?:\\\\.[^'\\\\]*)*')|(?<![\\w.])${f.name}(?![\\w:])`, 'g');
        classBody = classBody.replace(safeRegex, (match, strLiteral, offset) => {
          if (strLiteral) return strLiteral;

          const prefix = classBody.slice(0, offset);
          let depth = 0;
          for (const ch of prefix) {
            if (ch === '{') depth++;
            else if (ch === '}') depth--;
          }
          if (depth === 0) return match;

          const methodHeaderIdx = prefix.lastIndexOf('(');
          const methodBraceIdx = prefix.lastIndexOf('{');
          const headerBeforeParen = methodHeaderIdx !== -1 ? prefix.slice(0, methodHeaderIdx).trim() : "";
          const isControlStatement = /\b(if|while|for|catch|switch)$/.test(headerBeforeParen);

          if (!isControlStatement && methodHeaderIdx !== -1 && methodHeaderIdx < methodBraceIdx) {
            const paramList = prefix.slice(methodHeaderIdx, methodBraceIdx);
            if (new RegExp(`\\b${f.name}\\b`).test(paramList)) {
              return match;
            }
          }

          return `${block.cName}.${match}`;
        });
      }
    }

    transformedClassesResult += classBody + "}";
    lastClassIdx = block.bodyEnd + 1;
  }

  transformedClassesResult += js.slice(lastClassIdx);
  js = transformedClassesResult;

  // 14. Ambil semua nama class yang didefinisikan
  const classMatches = [...new Set([...code.matchAll(/(?:class|interface)\s+(\w+)/g)].map((m) => m[1]))];

  // 15. Transformasi constructor class: ClassName(...) { -> constructor(...) {
  for (const cName of classMatches) {
    const ctorRegex = new RegExp(`(?:public|protected|private)?\\s*\\b${cName}\\s*\\(([^)]*)\\)\\s*\\{`, "g");
    js = js.replace(ctorRegex, (match, params) => {
      return `constructor(${cleanParamTypes(params)}) {`;
    });
  }

  // 16. Transformasi main method: public static void main(...) { -> static main(args = []) {
  js = js.replace(/(?:public\s+)?static\s+void\s+main\s*\([^)]*\)\s*\{/g, "static main(args = []) {");

  // 17. Cari semua static methods
  const staticMethodMatches = [...code.matchAll(/(?:public|private|protected)?\s*static\s+(?:\w+(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*\(/g)].map((m) => m[1]);
  const staticMethodNames = [...new Set(staticMethodMatches.filter((m) => m !== "main"))];

  // 18. Transformasi methods:
  // Static methods
  js = js.replace(/(?:public|private|protected)?\s*static\s+(?:\w+(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*\(([^)]*)\)\s*\{/g, (match, name, params) => {
    return `static ${name}(${cleanParamTypes(params)}) {`;
  });
  // Instance methods
  js = js.replace(/(?:public|private|protected)?\s*(?:\b(?:void|int|double|float|long|boolean|char|String|[A-Z]\w+)(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*\(([^)]*)\)\s*\{/g, (match, name, params) => {
    return `${name}(${cleanParamTypes(params)}) {`;
  });

  // 19. Panggilan static method tanpa prefix dalam static main: isValid(...) -> this.isValid(...)
  for (const sMethod of staticMethodNames) {
    const callRegex = new RegExp(`(?<!\\bstatic\\s+)(?<![\\w.])${sMethod}\\s*\\(`, "g");
    js = js.replace(callRegex, `this.${sMethod}(`);
  }

  // 20. Transformasi variabel lokal dalam method
  js = js.replace(/\b(int|double|float|long|short|byte|boolean|char|String|var)\s+(\w+)\s*=/g, "let $2 =");
  js = js.replace(/\b(int|double|float|long|short|byte|boolean|char|String|var)\s+(\w+)\s*;/g, "let $2;");
  js = js.replace(/\b(?:int|double|String|boolean|float|long|char)\[\]\s+(\w+)\s*=/g, "let $1 =");
  js = js.replace(/\b(?:int|double|String|boolean|float|long|char)\[\]\s+(\w+)\s*;/g, "let $1;");
  js = js.replace(/\b([A-Z]\w*(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*=/g, "let $2 =");
  js = js.replace(/\b([A-Z]\w*(?:<[^>]+>)?(?:\[\])*)\s+(\w+)\s*;/g, "let $2;");

  // 20. Output statements: System.out.println, print, printf
  js = js.replace(/System\.out\.println\(([\s\S]*?)\);/g, "out.println($1);");
  js = js.replace(/System\.out\.print\(([\s\S]*?)\);/g, "out.print($1);");
  js = js.replace(/System\.out\.printf\(([\s\S]*?)\);/g, "out.printf($1);");

  // 21. Method umum String
  js = js.replace(/\.length\(\)/g, ".length");

  // 22. Runner Invocation: panggil static main() pada class yang memilikinya
  const runnerInvocation = `
    const candidateClasses = [${classMatches.map((c) => `typeof ${c} !== 'undefined' ? ${c} : null`).filter(Boolean).join(", ")}];
    let executed = false;
    for (const cls of candidateClasses) {
      if (cls && typeof cls.main === 'function') {
        cls.main([]);
        executed = true;
        break;
      }
    }
    if (!executed && candidateClasses.length > 0) {
      const last = candidateClasses[candidateClasses.length - 1];
      if (last) {
        try {
          const inst = new last();
          if (typeof inst.main === 'function') inst.main([]);
        } catch (e) {}
      }
    }
  `;

  return prelude + "\n" + js + "\n" + runnerInvocation;
}

/**
 * Membersihkan tipe data pada parameter method Java:
 * (int a, String b) -> (a, b)
 */
function cleanParamTypes(paramStr) {
  if (!paramStr || !paramStr.trim()) return "";
  return paramStr
    .split(",")
    .map((p) => {
      const parts = p.trim().split(/\s+/);
      return parts[parts.length - 1];
    })
    .join(", ");
}

/**
 * Format string printf sederhana
 */
function formatJavaPrintf(format, ...args) {
  if (typeof format !== "string") return String(format);
  let formatted = format;
  args.forEach((arg) => {
    formatted = formatted.replace(/%s|%d|%f|%\.?[0-9]*f|%b|%n/, String(arg));
  });
  return formatted.replace(/\\n$|%n$/, "");
}
