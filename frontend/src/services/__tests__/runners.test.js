import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { executeSqlCode } from "../sqlRunner.js";
import { executeJsCode } from "../jsRunner.js";
import { executeJavaCode } from "../javaRunner.js";
import { executeGoCode } from "../goRunner.js";
import { SUPPORTED_LANGUAGES, getLanguageConfig, executeMultiCode } from "../languageManager.js";
import { SQL_MODULES } from "../../data/sqlCurriculum.js";

describe("Language Manager & Curriculum Integrity", () => {
  it("registers all 6 supported languages with non-empty modules", () => {
    const ids = SUPPORTED_LANGUAGES.map((l) => l.id);
    assert.deepEqual(ids, ["go", "java", "python", "javascript", "php", "sql"]);

    for (const lang of SUPPORTED_LANGUAGES) {
      assert.ok(Array.isArray(lang.modules) && lang.modules.length > 0, `${lang.id} should have modules`);
      const totalLessons = lang.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
      assert.ok(totalLessons > 0, `${lang.id} should have lessons`);
    }
  });

  it("falls back to Go config for unknown language id", () => {
    assert.equal(getLanguageConfig("unknown-lang").id, "go");
    assert.equal(getLanguageConfig("sql").id, "sql");
  });

  it("memoizes repeated executions in LRU cache", async () => {
    const first = await executeMultiCode("console.log('cache-test');", "javascript", true);
    assert.equal(first.success, true);
    assert.match(first.output, /cache-test/);

    const second = await executeMultiCode("console.log('cache-test');", "javascript", false);
    assert.equal(second.cached, true);
    assert.match(second.executionTime, /Instant Cache/);
  });
});

describe("SQL Relational Engine (Pre-Seeded DB + Hash Join)", () => {
  it("supports SHOW TABLES and DESCRIBE on pre-seeded database", async () => {
    const show = await executeSqlCode("SHOW TABLES;");
    assert.equal(show.success, true);
    assert.match(show.output, /mahasiswa/);
    assert.match(show.output, /pesanan/);

    const desc = await executeSqlCode("DESCRIBE produk;");
    assert.equal(desc.success, true);
    assert.match(desc.output, /PRI/);
    assert.match(desc.output, /harga/);
  });

  it("executes WHERE, GROUP BY, HAVING, and ORDER BY accurately", async () => {
    const res = await executeSqlCode(`
      SELECT jurusan, COUNT(*) AS total, AVG(ipk) AS rata_ipk
      FROM mahasiswa
      GROUP BY jurusan
      HAVING COUNT(*) >= 1
      ORDER BY rata_ipk DESC;
    `);
    assert.equal(res.success, true);
    assert.match(res.output, /Informatika/);
    assert.match(res.output, /Teknik Komputer/);
  });

  it("executes INNER JOIN and LEFT JOIN via Hash Join", async () => {
    const inner = await executeSqlCode(`
      SELECT users.nama, pesanan.produk
      FROM users
      INNER JOIN pesanan ON users.id = pesanan.user_id;
    `);
    assert.equal(inner.success, true);
    assert.match(inner.output, /Kevin Pratama/);
    assert.doesNotMatch(inner.output, /Budi Santoso/);

    const left = await executeSqlCode(`
      SELECT users.nama, pesanan.produk
      FROM users
      LEFT JOIN pesanan ON users.id = pesanan.user_id;
    `);
    assert.equal(left.success, true);
    assert.match(left.output, /Budi Santoso/);
    assert.match(left.output, /NULL/);
  });

  it("passes all 16 SQL curriculum snippets and starter codes", async () => {
    for (const mod of SQL_MODULES) {
      for (const les of mod.lessons) {
        const res1 = await executeSqlCode(les.codeSnippet);
        assert.equal(res1.success, true, `Snippet failed for ${les.id}: ${res1.output}`);
        if (les.exercise?.starterCode) {
          const res2 = await executeSqlCode(les.exercise.starterCode);
          assert.equal(res2.success, true, `Starter failed for ${les.id}: ${res2.output}`);
        }
      }
    }
  });
});

describe("JavaScript / TypeScript Runner", () => {
  it("strips basic TypeScript annotations and runs ES6+ code", async () => {
    const res = await executeJsCode(`
      interface User { name: string; }
      const score: number = 40;
      console.log("Total:", score + 2);
    `);
    assert.equal(res.success, true);
    assert.equal(res.output, "Total: 42");
  });

  it("captures runtime errors cleanly", async () => {
    const res = await executeJsCode(`throw new Error("Boom!");`);
    assert.equal(res.success, false);
    assert.equal(res.isError, true);
    assert.match(res.output, /Boom!/);
  });
});

describe("Java Runner (OOP, Exceptions, Streams, Records)", () => {
  it("executes try-catch-finally with ArithmeticException", async () => {
    const res = await executeJavaCode(`
      public class Main {
        public static void main(String[] args) {
          try {
            int x = 10 / 0;
            System.out.println(x);
          } catch (ArithmeticException e) {
            System.out.println("Caught: " + e.getMessage());
          } finally {
            System.out.println("Done");
          }
        }
      }
    `);
    assert.equal(res.success, true);
    assert.match(res.output, /Caught: \/ by zero/);
    assert.match(res.output, /Done/);
  });

  it("executes Java 14+ Records and Lambda Stream API", async () => {
    const res = await executeJavaCode(`
      import java.util.ArrayList;
      record Produk(String nama, int harga) {}
      public class Main {
        public static void main(String[] args) {
          Produk p = new Produk("Monitor", 4500000);
          System.out.println(p.nama() + ":" + p.harga());
          ArrayList<String> list = new ArrayList<>();
          list.add("Andi");
          list.add("Budi");
          list.stream().filter(n -> n.startsWith("A")).forEach(n -> System.out.println("Hit:" + n));
        }
      }
    `);
    assert.equal(res.success, true);
    assert.match(res.output, /Monitor:4500000/);
    assert.match(res.output, /Hit:Andi/);
  });
});

describe("Go Runner Validation", () => {
  it("rejects Go code without package main", async () => {
    const res = await executeGoCode(`func main() { fmt.Println("hi") }`);
    assert.equal(res.success, false);
    assert.equal(res.isError, true);
  });
});
