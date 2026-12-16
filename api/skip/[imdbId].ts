import type { VercelRequest, VercelResponse } from "@vercel/node";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const imdbId = req.query.imdbId as string;
  const season = req.query.season as string | undefined;
  const episode = req.query.episode as string | undefined;

  const segments: any[] = [];

  // TheIntroDB
  try {
    let url = `https://api.theintro.db.to/v1/intro/${imdbId}`;
    if (season && episode) url = `https://api.theintro.db.to/v1/intro/${imdbId}/${season}/${episode}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      if (data?.introStart != null && data?.introEnd != null) {
        segments.push({ type: "intro", startMs: data.introStart * 1000, endMs: data.introEnd * 1000, source: "theintro" });
      }
      if (data?.outroStart != null && data?.outroEnd != null) {
        segments.push({ type: "outro", startMs: data.outroStart * 1000, endMs: data.outroEnd * 1000, source: "theintro" });
      }
    }
  } catch {}

  res.json({ segments });
}
