import { Router } from "express";
import * as db from "../db";
import { LibraryItem, WatchProgress } from "../types";

export const libraryRouter = Router();

// Get full library
libraryRouter.get("/", (_req, res) => {
  res.json(db.getLibrary());
});

// Add/update a library item
libraryRouter.post("/", (req, res) => {
  const item: LibraryItem = req.body;
  if (!item.id || !item.type || !item.name) {
    res.status(400).json({ error: "id, type, and name are required" });
    return;
  }
  item.lastWatched = item.lastWatched || new Date().toISOString();
  db.upsertLibraryItem(item);
  res.json({ ok: true });
});

// Remove from library
libraryRouter.delete("/:id", (req, res) => {
  const removed = db.removeLibraryItem(req.params.id);
  res.json({ removed });
});

// Get watch progress for a video
libraryRouter.get("/progress/:videoId", (req, res) => {
  const progress = db.getProgress(req.params.videoId);
  res.json(progress || { timeOffset: 0, duration: 0 });
});

// Get all progress for a meta item (all episodes)
libraryRouter.get("/progress/meta/:metaId", (req, res) => {
  res.json(db.getProgressForMeta(req.params.metaId));
});

// Save watch progress
libraryRouter.post("/progress", (req, res) => {
  const p: WatchProgress = {
    videoId: req.body.videoId,
    metaId: req.body.metaId,
    timeOffset: req.body.timeOffset ?? 0,
    duration: req.body.duration ?? 0,
    updatedAt: new Date().toISOString(),
  };
  if (!p.videoId || !p.metaId) {
    res.status(400).json({ error: "videoId and metaId required" });
    return;
  }
  db.saveProgress(p);

  // Also update library item with current state
  const existing = db.getLibrary().find((l) => l.id === p.metaId);
  if (existing) {
    const parts = p.videoId.split(":");
    existing.lastWatched = p.updatedAt;
    existing.state = {
      ...existing.state,
      videoId: p.videoId,
      timeOffset: p.timeOffset,
      duration: p.duration,
      flaggedWatched: p.duration > 0 && p.timeOffset / p.duration > 0.9,
      season: parts.length >= 3 ? Number(parts[1]) : undefined,
      episode: parts.length >= 3 ? Number(parts[2]) : undefined,
    };
    db.upsertLibraryItem(existing);
  }

  res.json({ ok: true });
});
