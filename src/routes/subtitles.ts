import { Router } from "express";
import * as db from "../db";
import { fetchSubtitles, addonSupportsResource } from "../addon-client";
import { SubtitleTrack } from "../types";

export const subtitlesRouter = Router();

// Get subtitles from all add-ons
subtitlesRouter.get("/:type/:videoId", async (req, res) => {
  const { type, videoId } = req.params;
  const addons = db.listAddons().filter((a) => a.enabled);

  const candidates = addons.filter((a) =>
    addonSupportsResource(a.manifest, "subtitles", type, videoId)
  );

  const allSubs: (SubtitleTrack & { addonName: string })[] = [];
  const seen = new Set<string>();

  const promises = candidates.map(async (addon) => {
    try {
      const subs = await fetchSubtitles(addon.manifestUrl, type, videoId);
      return subs.map((s) => ({ ...s, addonName: addon.manifest.name }));
    } catch {
      return [];
    }
  });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const sub of r.value) {
        if (!seen.has(sub.id)) {
          seen.add(sub.id);
          allSubs.push(sub);
        }
      }
    }
  }

  res.json({ subtitles: allSubs });
});

// Get/set subtitle delay preference for a video
subtitlesRouter.get("/prefs/:videoId", (req, res) => {
  const pref = db.getSubtitlePref(req.params.videoId);
  res.json(pref || { delayMs: 0 });
});

subtitlesRouter.post("/prefs/:videoId", (req, res) => {
  const { lang, delayMs } = req.body;
  db.saveSubtitlePref(req.params.videoId, lang, delayMs ?? 0);
  res.json({ ok: true });
});
