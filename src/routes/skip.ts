import { Router } from "express";
import { SkipSegment } from "../types";

export const skipRouter = Router();

const INTRODB_BASE = "https://api.introdb.app/v1";
const ANISKIP_BASE = "https://api.aniskip.com/v2";

// Get skip segments for a video (checks TheIntroDB + Anime-Skip)
skipRouter.get("/:imdbId", async (req, res) => {
  const { imdbId } = req.params;
  const { season, episode, malId } = req.query;
  const segments: SkipSegment[] = [];

  // TheIntroDB — works for movies and series with IMDB IDs
  try {
    const introDbUrl = season && episode
      ? `${INTRODB_BASE}/intro/${imdbId}/${season}/${episode}`
      : `${INTRODB_BASE}/intro/${imdbId}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const introRes = await fetch(introDbUrl, { signal: ctrl.signal });
    clearTimeout(timer);

    if (introRes.ok) {
      const data = await introRes.json() as any;
      if (data && typeof data === "object") {
        if (data.introStart !== undefined && data.introEnd !== undefined) {
          segments.push({
            type: "intro",
            startMs: Math.round(data.introStart * 1000),
            endMs: Math.round(data.introEnd * 1000),
          });
        }
        if (data.outroStart !== undefined && data.outroEnd !== undefined) {
          segments.push({
            type: "credits",
            startMs: Math.round(data.outroStart * 1000),
            endMs: Math.round(data.outroEnd * 1000),
          });
        }
        if (data.recapStart !== undefined && data.recapEnd !== undefined) {
          segments.push({
            type: "recap",
            startMs: Math.round(data.recapStart * 1000),
            endMs: Math.round(data.recapEnd * 1000),
          });
        }
      }
    }
  } catch { /* IntroDB unavailable, continue */ }

  // Anime-Skip — for anime content with MAL IDs
  if (malId && episode) {
    try {
      const aniskipUrl = `${ANISKIP_BASE}/skip-times/${malId}/${episode}?types=op&types=ed&types=recap&episodeLength=0`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const aniRes = await fetch(aniskipUrl, { signal: ctrl.signal });
      clearTimeout(timer);

      if (aniRes.ok) {
        const data = await aniRes.json() as any;
        if (data.results && Array.isArray(data.results)) {
          for (const r of data.results) {
            const typeMap: Record<string, SkipSegment["type"]> = {
              op: "intro", ed: "outro", recap: "recap",
            };
            const segType = typeMap[r.skipType] || "intro";
            if (r.interval?.startTime !== undefined && r.interval?.endTime !== undefined) {
              segments.push({
                type: segType,
                startMs: Math.round(r.interval.startTime * 1000),
                endMs: Math.round(r.interval.endTime * 1000),
              });
            }
          }
        }
      }
    } catch { /* AniSkip unavailable, continue */ }
  }

  res.json({ segments });
});
