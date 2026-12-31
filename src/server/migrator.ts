import { readdir } from "node:fs/promises";
import path from "node:path";
import type { SQL } from "bun";

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

interface AppliedMigrationRow {
  version: string;
  checksum: string;
}

function computeChecksum(content: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(content);
  return hasher.digest("hex");
}

export async function runMigrations(
  db: SQL,
  migrationsDir: string,
): Promise<MigrationResult> {
  await db`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  const entries = await readdir(migrationsDir, { withFileTypes: true });
  const migrationFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const appliedRows = await db<AppliedMigrationRow[]>`
    SELECT version, checksum FROM schema_migrations
  `;
  const appliedByVersion = new Map(
    appliedRows.map((row) => [row.version, row.checksum]),
  );

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const filename of migrationFiles) {
    const filePath = path.join(migrationsDir, filename);
    const sqlContent = await Bun.file(filePath).text();
    const checksum = computeChecksum(sqlContent);
    const existingChecksum = appliedByVersion.get(filename);

    if (existingChecksum !== undefined) {
      if (existingChecksum !== checksum) {
        throw new Error(
          `La migración ${filename} ya fue aplicada y su contenido cambió (checksum distinto).`,
        );
      }
      skipped.push(filename);
      continue;
    }

    await db.begin(async (tx) => {
      if (sqlContent.trim().length > 0) {
        await tx.unsafe(sqlContent).simple();
      }
      await tx`
        INSERT INTO schema_migrations (version, checksum)
        VALUES (${filename}, ${checksum})
      `;
    });

    applied.push(filename);
  }

  return { applied, skipped };
}
