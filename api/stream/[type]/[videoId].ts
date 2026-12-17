import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../../_auth";
import * as db from "../../_db";
import { fetchStreams, addonSupportsResource } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  const type = req.query.type as string;
  const videoId = req.query.videoId as string;

  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const candidates = enabled.filter((a) => addonSupportsResource(a.manifest, "stream", type, videoId));

  const allStreams: any[] = [];
  const promises = candidates.map(async (addon) => {
    try {
      const streams = await fetchStreams(addon.manifestUrl, type, videoId);
      return streams.map((s) => ({ ...s, addonName: addon.manifest.name }));
    } catch { return []; }
  });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") allStreams.push(...r.value);
  }
  res.json({ streams: allStreams });
}
