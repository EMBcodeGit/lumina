import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { InstalledAddon, AddonManifest, WatchProgress, LibraryItem } from "./types";

const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "streaming.db"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS addons (
    id TEXT PRIMARY KEY,
    manifestUrl TEXT NOT NULL UNIQUE,
    manifest TEXT NOT NULL,
    installedAt TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    sortOrder INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS library (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    poster TEXT,
    lastWatched TEXT,
    state TEXT
  );

  CREATE TABLE IF NOT EXISTS watch_progress (
    videoId TEXT PRIMARY KEY,
    metaId TEXT NOT NULL,
    timeOffset REAL NOT NULL DEFAULT 0,
    duration REAL NOT NULL DEFAULT 0,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subtitle_prefs (
    videoId TEXT PRIMARY KEY,
    lang TEXT,
    delayMs REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// --- Add-ons ---

export function listAddons(): InstalledAddon[] {
  const rows = db
    .prepare("SELECT * FROM addons ORDER BY sortOrder ASC, installedAt ASC")
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    manifestUrl: r.manifestUrl,
    manifest: JSON.parse(r.manifest),
    installedAt: r.installedAt,
    enabled: !!r.enabled,
    sortOrder: r.sortOrder,
  }));
}

export function getAddon(id: string): InstalledAddon | undefined {
  const r = db.prepare("SELECT * FROM addons WHERE id = ?").get(id) as any;
  if (!r) return undefined;
  return {
    id: r.id,
    manifestUrl: r.manifestUrl,
    manifest: JSON.parse(r.manifest),
    installedAt: r.installedAt,
    enabled: !!r.enabled,
    sortOrder: r.sortOrder,
  };
}

export function installAddon(manifestUrl: string, manifest: AddonManifest): InstalledAddon {
  const maxOrder = (db.prepare("SELECT MAX(sortOrder) as m FROM addons").get() as any)?.m ?? -1;
  const addon: InstalledAddon = {
    id: manifest.id,
    manifestUrl,
    manifest,
    installedAt: new Date().toISOString(),
    enabled: true,
    sortOrder: maxOrder + 1,
  };
  db.prepare(
    `INSERT OR REPLACE INTO addons (id, manifestUrl, manifest, installedAt, enabled, sortOrder)
     VALUES (@id, @manifestUrl, @manifest, @installedAt, @enabled, @sortOrder)`
  ).run({
    id: addon.id,
    manifestUrl: addon.manifestUrl,
    manifest: JSON.stringify(addon.manifest),
    installedAt: addon.installedAt,
    enabled: addon.enabled ? 1 : 0,
    sortOrder: addon.sortOrder,
  });
  return addon;
}

export function removeAddon(id: string): boolean {
  return db.prepare("DELETE FROM addons WHERE id = ?").run(id).changes > 0;
}

export function toggleAddon(id: string, enabled: boolean): boolean {
  return db.prepare("UPDATE addons SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id).changes > 0;
}

export function reorderAddons(ids: string[]): void {
  const stmt = db.prepare("UPDATE addons SET sortOrder = ? WHERE id = ?");
  const tx = db.transaction(() => {
    ids.forEach((id, i) => stmt.run(i, id));
  });
  tx();
}

// --- Library ---

export function getLibrary(): LibraryItem[] {
  const rows = db
    .prepare("SELECT * FROM library ORDER BY lastWatched DESC")
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    poster: r.poster ?? undefined,
    lastWatched: r.lastWatched ?? undefined,
    state: r.state ? JSON.parse(r.state) : undefined,
  }));
}

export function upsertLibraryItem(item: LibraryItem): void {
  db.prepare(
    `INSERT OR REPLACE INTO library (id, type, name, poster, lastWatched, state)
     VALUES (@id, @type, @name, @poster, @lastWatched, @state)`
  ).run({
    id: item.id,
    type: item.type,
    name: item.name,
    poster: item.poster ?? null,
    lastWatched: item.lastWatched ?? null,
    state: item.state ? JSON.stringify(item.state) : null,
  });
}

export function removeLibraryItem(id: string): boolean {
  return db.prepare("DELETE FROM library WHERE id = ?").run(id).changes > 0;
}

// --- Watch Progress ---

export function getProgress(videoId: string): WatchProgress | undefined {
  const r = db.prepare("SELECT * FROM watch_progress WHERE videoId = ?").get(videoId) as any;
  if (!r) return undefined;
  return { videoId: r.videoId, metaId: r.metaId, timeOffset: r.timeOffset, duration: r.duration, updatedAt: r.updatedAt };
}

export function getProgressForMeta(metaId: string): WatchProgress[] {
  return (db.prepare("SELECT * FROM watch_progress WHERE metaId = ?").all(metaId) as any[]).map((r) => ({
    videoId: r.videoId, metaId: r.metaId, timeOffset: r.timeOffset, duration: r.duration, updatedAt: r.updatedAt,
  }));
}

export function saveProgress(p: WatchProgress): void {
  db.prepare(
    `INSERT OR REPLACE INTO watch_progress (videoId, metaId, timeOffset, duration, updatedAt)
     VALUES (@videoId, @metaId, @timeOffset, @duration, @updatedAt)`
  ).run(p);
}

// --- Subtitle Prefs ---

export function getSubtitlePref(videoId: string): { lang?: string; delayMs: number } | undefined {
  const r = db.prepare("SELECT * FROM subtitle_prefs WHERE videoId = ?").get(videoId) as any;
  if (!r) return undefined;
  return { lang: r.lang ?? undefined, delayMs: r.delayMs };
}

export function saveSubtitlePref(videoId: string, lang: string | undefined, delayMs: number): void {
  db.prepare(
    `INSERT OR REPLACE INTO subtitle_prefs (videoId, lang, delayMs) VALUES (?, ?, ?)`
  ).run(videoId, lang ?? null, delayMs);
}

// --- Settings ---

export function getSetting(key: string): string | undefined {
  const r = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as any;
  return r?.value;
}

export function setSetting(key: string, value: string): void {
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
}

export function getAllSettings(): Record<string, string> {
  const rows = db.prepare("SELECT * FROM settings").all() as any[];
  const result: Record<string, string> = {};
  for (const r of rows) result[r.key] = r.value;
  return result;
}
