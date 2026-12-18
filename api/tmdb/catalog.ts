import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as tmdb from "../_tmdb";

const CATALOG_MAP: Record<string, (page?: number) => Promise<any[]>> = {
  "trending-day": () => tmdb.getTrending("all", "day"),
  "trending-week": () => tmdb.getTrending("all", "week"),
  "popular-movies": (p) => tmdb.getPopular("movie", p),
  "popular-series": (p) => tmdb.getPopular("tv", p),
  "top-rated-movies": (p) => tmdb.getTopRated("movie", p),
  "top-rated-series": (p) => tmdb.getTopRated("tv", p),
  "now-playing": (p) => tmdb.getNowPlaying(p),
  "upcoming": (p) => tmdb.getUpcoming(p),
  "airing-today": (p) => tmdb.getAiringToday(p),
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;

  if (!tmdb.isConfigured()) {
    return res.status(503).json({ error: "TMDB not configured" });
  }

  const catalogId = req.query.id as string;
  const page = parseInt(req.query.page as string) || 1;

  if (catalogId === "available") {
    return res.json({
      catalogs: Object.keys(CATALOG_MAP).map((id) => ({
        id,
        name: id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
      })),
    });
  }

  if (catalogId === "search") {
    const q = req.query.q as string;
    if (!q) return res.status(400).json({ error: "q required" });
    try {
      const metas = await tmdb.searchTMDB(q, page);
      return res.json({ metas });
    } catch (err: any) {
      return res.status(502).json({ error: err.message });
    }
  }

  const fetcher = CATALOG_MAP[catalogId];
  if (!fetcher) {
    return res.status(404).json({ error: "Unknown catalog" });
  }

  try {
    const metas = await fetcher(page);
    res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
    res.json({ metas });
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
}
