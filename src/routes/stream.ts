import { Router } from "express";
import * as db from "../db";
import { fetchStreams, addonSupportsResource } from "../addon-client";
import { Stream } from "../types";

export const streamRouter = Router();

streamRouter.get("/:type/:videoId", async (req, res) => {
  const { type, videoId } = req.params;
  const addons = db.listAddons().filter((a) => a.enabled);

  const candidates = addons.filter((a) =>
    addonSupportsResource(a.manifest, "stream", type, videoId)
  );

  const allStreams: (Stream & { addonName: string })[] = [];

  const promises = candidates.map(async (addon) => {
    try {
      const streams = await fetchStreams(addon.manifestUrl, type, videoId);
      return streams.map((s) => ({ ...s, addonName: addon.manifest.name }));
    } catch {
      return [];
    }
  });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      allStreams.push(...r.value);
    }
  }

  res.json({ streams: allStreams });
});
