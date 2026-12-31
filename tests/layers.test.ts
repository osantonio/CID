import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const SERVER_DIR = resolve(import.meta.dir, "../src/server");

function listTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(full);
    }
  }
  return results;
}

function isAllowedLayer2Import(specifier: string): boolean {
  return (
    specifier === "bun" ||
    specifier.startsWith("node:") ||
    specifier.startsWith("./")
  );
}

describe("Aislamiento de capas en src/server (Plan CID 3.1.1)", () => {
  test("src/server/**/*.ts solo importa bun, node:* o módulos locales (./)", () => {
    const transpiler = new Bun.Transpiler({ loader: "ts" });
    const files = listTsFiles(SERVER_DIR);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      const imports = transpiler.scanImports(code);
      for (const imp of imports) {
        if (!isAllowedLayer2Import(imp.path)) {
          violations.push(`${relative(SERVER_DIR, file)} -> ${imp.path}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
