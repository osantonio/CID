import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { SQL } from "bun";
import { createDbClient } from "../../../src/server/database/database.ts";
import { runMigrations } from "../../../src/server/database/database-migrator.ts";

const ADMIN_URL =
  process.env.TEST_DATABASE_ADMIN_URL ??
  "postgres://postgres:postgres@localhost:5432/postgres";
const DATABASE = `cid_test_${crypto.randomUUID().replaceAll("-", "")}`;

let admin: SQL;
let db: SQL;
let dir = "";

beforeAll(async () => {
  admin = createDbClient(ADMIN_URL);
  await admin`CREATE DATABASE ${admin(DATABASE)}`;
  const url = new URL(ADMIN_URL);
  url.pathname = `/${DATABASE}`;
  db = createDbClient(url.href);
});

beforeEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = await mkdtemp(join(tmpdir(), "cid-migrations-"));
  await db`DROP SCHEMA public CASCADE`;
  await db`CREATE SCHEMA public`;
});

afterAll(async () => {
  await db?.close();
  await admin`DROP DATABASE IF EXISTS ${admin(DATABASE)}`;
  await admin.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe("runMigrations", () => {
  test("aplica los .sql en orden una sola vez y al repetir los omite", async () => {
    await Bun.write(join(dir, "0002_b.sql"), "ALTER TABLE probe ADD COLUMN extra TEXT;");
    await Bun.write(join(dir, "0001_a.sql"), "CREATE TABLE probe (id INTEGER);");
    await Bun.write(join(dir, "notas.txt"), "no es una migración");
    const files = ["0001_a.sql", "0002_b.sql"];
    expect(await runMigrations(db, dir)).toEqual({ applied: files, skipped: [] });
    expect(await runMigrations(db, dir)).toEqual({ applied: [], skipped: files });
  });

  test("rechaza una migración ya aplicada si su contenido cambia", async () => {
    await Bun.write(join(dir, "0001_a.sql"), "CREATE TABLE probe (id INTEGER);");
    await runMigrations(db, dir);
    await Bun.write(join(dir, "0001_a.sql"), "CREATE TABLE probe (id BIGINT);");
    await expect(runMigrations(db, dir)).rejects.toThrow("0001_a.sql ya fue aplicada");
  });

  test("si no se puede registrar una migración, no deja nada a medias ni la da por aplicada", async () => {
    await Bun.write(join(dir, "0001_a.sql"), "CREATE TABLE probe (id INTEGER); DROP TABLE schema_migrations;");
    await expect(runMigrations(db, dir)).rejects.toThrow("schema_migrations");
    const [row] = await db`SELECT to_regclass('public.probe') AS probe, (SELECT count(*)::int FROM schema_migrations) AS total`;
    expect(row).toEqual({ probe: null, total: 0 });
  });
});
