import { describe, expect, test } from "bun:test";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const PROJECT_ROOT = resolve(import.meta.dir, "../..");
const SERVER_ONLY_CLASS = "bg-[#123456]";
const OWN_APP_SERVER_ONLY_CLASS = "bg-[#654321]";
const UI_CLASS = "bg-[#abcdef]";

function compileThemeInTempProject(): string {
  const tempDir = mkdtempSync(join(tmpdir(), "cid-theme-css-"));
  try {
    cpSync(join(PROJECT_ROOT, "src"), join(tempDir, "src"), {
      recursive: true,
    });
    cpSync(join(PROJECT_ROOT, "theme.css"), join(tempDir, "theme.css"));
    symlinkSync(
      join(PROJECT_ROOT, "node_modules"),
      join(tempDir, "node_modules"),
      "junction",
    );

    writeFileSync(
      join(tempDir, "src", "server", "tailwind-marker.ts"),
      `export const marker = "${SERVER_ONLY_CLASS}";\n`,
    );
    writeFileSync(
      join(tempDir, "src", "own-app", "server", "tailwind-marker.ts"),
      `export const marker = "${OWN_APP_SERVER_ONLY_CLASS}";\n`,
    );
    writeFileSync(
      join(tempDir, "src", "tailwind-marker.tsx"),
      `export const marker = "${UI_CLASS}";\n`,
    );
    writeFileSync(
      join(tempDir, "index.html"),
      `<!doctype html><html><head><link rel="stylesheet" href="./theme.css" /></head><body></body></html>\n`,
    );
    writeFileSync(
      join(tempDir, "bunfig.toml"),
      `[serve.static]\nplugins = ["bun-plugin-tailwind"]\n`,
    );

    const result = Bun.spawnSync(
      [
        process.execPath,
        "-e",
        `import tailwind from "bun-plugin-tailwind";
         const out = await Bun.build({
           entrypoints: ["./index.html"],
           outdir: "./dist",
           plugins: [tailwind],
         });
         if (!out.success) {
           console.error(out.logs);
           process.exit(1);
         }`,
      ],
      { cwd: tempDir, stdout: "pipe", stderr: "pipe" },
    );

    if (result.exitCode !== 0) {
      throw new Error(
        `Falló la compilación de theme.css: ${result.stderr.toString()}`,
      );
    }

    const distFiles = readdirSync(join(tempDir, "dist"));
    const cssFile = distFiles.find((file) => file.endsWith(".css"));
    if (!cssFile) {
      throw new Error(`No se generó CSS en dist: ${distFiles.join(", ")}`);
    }

    return readFileSync(join(tempDir, "dist", cssFile), "utf8");
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

describe("theme.css @source isolation", () => {
  const css = compileThemeInTempProject();

  test("no incluye clases presentes únicamente en src/server", () => {
    expect(css).not.toContain("#123456");
  });

  test("no incluye clases presentes únicamente en src/own-app/server", () => {
    expect(css).not.toContain("#654321");
  });

  test("sí incluye clases presentes en src", () => {
    expect(css).toContain("#abcdef");
  });
});
