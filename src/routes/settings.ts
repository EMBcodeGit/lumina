import { Router } from "express";
import * as db from "../db";

export const settingsRouter = Router();

const DEFAULTS: Record<string, string> = {
  "player.autoplay": "true",
  "player.seekStep": "10",
  "player.nextEpisode": "countdown",
  "player.nextEpisodeDelay": "10",
  "player.stillWatchingAfter": "4",
  "player.skipIntroAuto": "false",
  "subtitles.defaultLang": "eng",
  "subtitles.fontSize": "medium",
};

settingsRouter.get("/", (_req, res) => {
  const stored = db.getAllSettings();
  res.json({ ...DEFAULTS, ...stored });
});

settingsRouter.get("/:key", (req, res) => {
  const val = db.getSetting(req.params.key) ?? DEFAULTS[req.params.key];
  if (val === undefined) {
    res.status(404).json({ error: "Setting not found" });
    return;
  }
  res.json({ key: req.params.key, value: val });
});

settingsRouter.put("/:key", (req, res) => {
  const { value } = req.body;
  if (value === undefined) {
    res.status(400).json({ error: "value required" });
    return;
  }
  db.setSetting(req.params.key, String(value));
  res.json({ ok: true });
});
