import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";
import { fetchSubtitles, addonSupportsResource } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const type = req.query.type as string;
  const videoId = req.query.videoId as string;

  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const candidates = enabled.filter((a) => addonSupportsResource(a.manifest, "subtitles", type, videoId));

  const allSubs: any[] = [];
  const promises = candidates.map(async (addon) => {
    try { return await fetchSubtitles(addon.manifestUrl, type, videoId); }
    catch { return []; }
  });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") allSubs.push(...r.value);
  }
  res.json({ subtitles: allSubs });
}
