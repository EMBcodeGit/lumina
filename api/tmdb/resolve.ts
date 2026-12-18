import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import { getExternalIds, isConfigured } from "../_tmdb";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  if (!isConfigured()) {
    return res.status(503).json({ error: "TMDB not configured" });
  }

  const tmdbId = parseInt(req.query.tmdbId as string);
  const type = req.query.type as string;

  if (!tmdbId || !type) {
    return res.status(400).json({ error: "tmdbId and type required" });
  }

  try {
    const imdbId = await getExternalIds(tmdbId, type === "series" ? "tv" : "movie");
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
    res.json({ imdbId });
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
}
