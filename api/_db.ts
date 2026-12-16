import { sql, db as vercelDb } from "@vercel/postgres";

let initialized = false;

export async function ensureDb() {
  if (initialized) return;
  await sql`
    CREATE TABLE IF NOT EXISTS addons (
      id TEXT PRIMARY KEY,
      manifest_url TEXT NOT NULL UNIQUE,
      manifest JSONB NOT NULL,
      installed_at TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS library (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      poster TEXT,
      last_watched TEXT,
      state JSONB
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS watch_progress (
      video_id TEXT PRIMARY KEY,
      meta_id TEXT NOT NULL,
      time_offset REAL NOT NULL DEFAULT 0,
      duration REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS subtitle_prefs (
      video_id TEXT PRIMARY KEY,
      lang TEXT,
      delay_ms REAL NOT NULL DEFAULT 0
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`;
  initialized = true;
}

// --- Add-ons ---

export async function listAddons() {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM addons ORDER BY sort_order ASC, installed_at ASC`;
  return rows.map((r: any) => ({
    id: r.id,
    manifestUrl: r.manifest_url,
    manifest: r.manifest,
    installedAt: r.installed_at,
    enabled: r.enabled,
    sortOrder: r.sort_order,
  }));
}

export async function getAddon(id: string) {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM addons WHERE id = ${id}`;
  if (!rows.length) return undefined;
  const r = rows[0];
  return {
    id: r.id,
    manifestUrl: r.manifest_url,
    manifest: r.manifest,
    installedAt: r.installed_at,
    enabled: r.enabled,
    sortOrder: r.sort_order,
  };
}

export async function installAddon(manifestUrl: string, manifest: any) {
  await ensureDb();
  const { rows: maxRows } = await sql`SELECT COALESCE(MAX(sort_order), -1) as m FROM addons`;
  const maxOrder = maxRows[0]?.m ?? -1;
  const now = new Date().toISOString();
  await sql`
    INSERT INTO addons (id, manifest_url, manifest, installed_at, enabled, sort_order)
    VALUES (${manifest.id}, ${manifestUrl}, ${JSON.stringify(manifest)}, ${now}, true, ${maxOrder + 1})
    ON CONFLICT (id) DO UPDATE SET manifest_url = ${manifestUrl}, manifest = ${JSON.stringify(manifest)}`;
  return {
    id: manifest.id,
    manifestUrl,
    manifest,
    installedAt: now,
    enabled: true,
    sortOrder: maxOrder + 1,
  };
}

export async function removeAddon(id: string) {
  await ensureDb();
  const result = await sql`DELETE FROM addons WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

export async function toggleAddon(id: string, enabled: boolean) {
  await ensureDb();
  const result = await sql`UPDATE addons SET enabled = ${enabled} WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

// --- Library ---

export async function getLibrary() {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM library ORDER BY last_watched DESC`;
  return rows.map((r: any) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    poster: r.poster ?? undefined,
    lastWatched: r.last_watched ?? undefined,
    state: r.state ?? undefined,
  }));
}

export async function upsertLibraryItem(item: any) {
  await ensureDb();
  await sql`
    INSERT INTO library (id, type, name, poster, last_watched, state)
    VALUES (${item.id}, ${item.type}, ${item.name}, ${item.poster ?? null}, ${item.lastWatched ?? null}, ${item.state ? JSON.stringify(item.state) : null})
    ON CONFLICT (id) DO UPDATE SET
      type = ${item.type}, name = ${item.name}, poster = ${item.poster ?? null},
      last_watched = ${item.lastWatched ?? null}, state = ${item.state ? JSON.stringify(item.state) : null}`;
}

export async function removeLibraryItem(id: string) {
  await ensureDb();
  const result = await sql`DELETE FROM library WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

// --- Watch Progress ---

export async function getProgress(videoId: string) {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM watch_progress WHERE video_id = ${videoId}`;
  if (!rows.length) return undefined;
  const r = rows[0];
  return { videoId: r.video_id, metaId: r.meta_id, timeOffset: r.time_offset, duration: r.duration, updatedAt: r.updated_at };
}

export async function getProgressForMeta(metaId: string) {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM watch_progress WHERE meta_id = ${metaId}`;
  return rows.map((r: any) => ({
    videoId: r.video_id, metaId: r.meta_id, timeOffset: r.time_offset, duration: r.duration, updatedAt: r.updated_at,
  }));
}

export async function saveProgress(p: any) {
  await ensureDb();
  await sql`
    INSERT INTO watch_progress (video_id, meta_id, time_offset, duration, updated_at)
    VALUES (${p.videoId}, ${p.metaId}, ${p.timeOffset}, ${p.duration}, ${p.updatedAt})
    ON CONFLICT (video_id) DO UPDATE SET
      meta_id = ${p.metaId}, time_offset = ${p.timeOffset}, duration = ${p.duration}, updated_at = ${p.updatedAt}`;
}

// --- Subtitle Prefs ---

export async function getSubtitlePref(videoId: string) {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM subtitle_prefs WHERE video_id = ${videoId}`;
  if (!rows.length) return undefined;
  const r = rows[0];
  return { lang: r.lang ?? undefined, delayMs: r.delay_ms };
}

export async function saveSubtitlePref(videoId: string, lang: string | undefined, delayMs: number) {
  await ensureDb();
  await sql`
    INSERT INTO subtitle_prefs (video_id, lang, delay_ms)
    VALUES (${videoId}, ${lang ?? null}, ${delayMs})
    ON CONFLICT (video_id) DO UPDATE SET lang = ${lang ?? null}, delay_ms = ${delayMs}`;
}

// --- Settings ---

export async function getSetting(key: string) {
  await ensureDb();
  const { rows } = await sql`SELECT value FROM settings WHERE key = ${key}`;
  return rows[0]?.value;
}

export async function setSetting(key: string, value: string) {
  await ensureDb();
  await sql`
    INSERT INTO settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}`;
}

export async function getAllSettings() {
  await ensureDb();
  const { rows } = await sql`SELECT * FROM settings`;
  const result: Record<string, string> = {};
  for (const r of rows) result[r.key] = r.value;
  return result;
}
