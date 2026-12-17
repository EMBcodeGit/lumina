import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as db from "../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { items, progress } = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: "items array required" });
  }

  let imported = 0;
  let progressImported = 0;

  for (const item of items) {
    if (!item.id || !item.type || !item.name) continue;
    try {
      await db.upsertLibraryItem({
        id: item.id,
        type: item.type,
        name: item.name,
        poster: item.poster || null,
        lastWatched: item.lastWatched || null,
        state: item.state || null,
      });
      imported++;
    } catch {}
  }

  if (Array.isArray(progress)) {
    for (const p of progress) {
      if (!p.videoId || !p.metaId) continue;
      try {
        await db.saveProgress({
          videoId: p.videoId,
          metaId: p.metaId,
          timeOffset: p.timeOffset || 0,
          duration: p.duration || 0,
          updatedAt: new Date().toISOString(),
        });
        progressImported++;
      } catch {}
    }
  }

  res.json({ imported, progressImported });
}
