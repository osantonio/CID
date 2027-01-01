import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

const SRC_DIR = resolve(import.meta.dir, "../src");

type LayerId = "ui" | "server" | "own-app/server" | "own-app/web";

interface LayerRule {
  id: LayerId;
  dir: string;
  allowedTargets: readonly LayerId[];
  isAllowedExternal: (specifier: string) => boolean;
}

const isReactExternal = (specifier: string): boolean =>
  specifier === "react" || specifier.startsWith("react/");

const isServerExternal = (specifier: string): boolean =>
  specifier === "bun" || specifier.startsWith("node:");

const LAYER_RULES: readonly LayerRule[] = [
  {
    id: "ui",
    dir: resolve(SRC_DIR, "ui"),
    allowedTargets: ["ui"],
    isAllowedExternal: isReactExternal,
  },
  {
    id: "server",
    dir: resolve(SRC_DIR, "server"),
    allowedTargets: ["server"],
    isAllowedExternal: isServerExternal,
  },
  {
    id: "own-app/server",
    dir: resolve(SRC_DIR, "own-app/server"),
    allowedTargets: ["own-app/server", "server"],
    isAllowedExternal: (specifier) =>
      isServerExternal(specifier) || specifier === "elysia",
  },
  {
    id: "own-app/web",
    dir: resolve(SRC_DIR, "own-app/web"),
    allowedTargets: ["own-app/web", "ui"],
    isAllowedExternal: isReactExternal,
  },
];

function listCodeFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listCodeFiles(full));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))
    ) {
      results.push(full);
    }
  }
  return results;
}

function isInsideDir(filePath: string, dirPath: string): boolean {
  const rel = relative(dirPath, filePath);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

function findLayer(filePath: string): LayerRule | null {
  return LAYER_RULES.find((rule) => isInsideDir(filePath, rule.dir)) ?? null;
}

function formatRelPath(filePath: string): string {
  return relative(SRC_DIR, filePath).replaceAll("\\", "/");
}

describe("Aislamiento de capas en CID (Plan CID 2.3.1 / Art. 51.2.1)", () => {
  const allFiles = listCodeFiles(SRC_DIR);
  const tsTranspiler = new Bun.Transpiler({ loader: "ts" });
  const tsxTranspiler = new Bun.Transpiler({ loader: "tsx" });

  test("todo el código en src/ vive dentro de una de las cuatro carpetas de capa", () => {
    expect(allFiles.length).toBeGreaterThan(0);
    const outside = allFiles
      .filter((file) => findLayer(file) === null)
      .map(formatRelPath);
    expect(outside).toEqual([]);
  });

  for (const rule of LAYER_RULES) {
    test(`src/${rule.id} solo importa de sus capas y dependencias permitidas`, () => {
      const files = allFiles.filter((file) => isInsideDir(file, rule.dir));
      expect(files.length).toBeGreaterThan(0);

      const violations: string[] = [];
      for (const file of files) {
        const code = readFileSync(file, "utf8");
        const transpiler = file.endsWith(".tsx") ? tsxTranspiler : tsTranspiler;
        const imports = transpiler.scanImports(code);

        for (const imp of imports) {
          if (imp.path.startsWith(".")) {
            const target = resolve(dirname(file), imp.path);
            const targetLayer = findLayer(target);
            if (
              !targetLayer ||
              !rule.allowedTargets.includes(targetLayer.id)
            ) {
              violations.push(
                `${formatRelPath(file)} -> ${imp.path} (${targetLayer?.id ?? "fuera de capas"})`,
              );
            }
          } else if (!rule.isAllowedExternal(imp.path)) {
            violations.push(`${formatRelPath(file)} -> ${imp.path}`);
          }
        }
      }

      expect(violations).toEqual([]);
    });
  }
});
