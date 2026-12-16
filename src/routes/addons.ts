import { Router } from "express";
import * as db from "../db";
import { fetchManifest } from "../addon-client";

export const addonsRouter = Router();

addonsRouter.get("/", (_req, res) => {
  res.json(db.listAddons());
});

addonsRouter.post("/install", async (req, res) => {
  const { manifestUrl } = req.body;
  if (!manifestUrl || typeof manifestUrl !== "string") {
    res.status(400).json({ error: "manifestUrl is required" });
    return;
  }
  try {
    const url = manifestUrl.endsWith("/manifest.json") ? manifestUrl : `${manifestUrl}/manifest.json`;
    const manifest = await fetchManifest(url);
    if (!manifest.id || !manifest.name) {
      res.status(400).json({ error: "Invalid manifest: missing id or name" });
      return;
    }
    const addon = db.installAddon(url, manifest);
    res.json(addon);
  } catch (err: any) {
    res.status(502).json({ error: `Failed to fetch manifest: ${err.message}` });
  }
});

// Bulk import: accepts array of URLs, or Stremio/Nuvio export string
addonsRouter.post("/import", async (req, res) => {
  const { urls, stremioExport } = req.body;

  let manifestUrls: string[] = [];

  if (stremioExport && typeof stremioExport === "string") {
    try {
      const parsed = JSON.parse(stremioExport);
      if (Array.isArray(parsed)) {
        manifestUrls = parsed
          .map((item: any) => (typeof item === "string" ? item : item.transportUrl || item.manifest))
          .filter(Boolean);
      }
    } catch {
      manifestUrls = stremioExport
        .split(/[\n,]+/)
        .map((s: string) => s.trim())
        .filter((s: string) => s.startsWith("http"));
    }
  } else if (Array.isArray(urls)) {
    manifestUrls = urls.filter((u: any) => typeof u === "string");
  } else {
    res.status(400).json({ error: "Provide urls (array) or stremioExport (string)" });
    return;
  }

  const results: { url: string; status: "ok" | "error"; name?: string; error?: string }[] = [];

  for (const url of manifestUrls) {
    try {
      const cleanUrl = url.endsWith("/manifest.json") ? url : `${url}/manifest.json`;
      const manifest = await fetchManifest(cleanUrl);
      db.installAddon(cleanUrl, manifest);
      results.push({ url: cleanUrl, status: "ok", name: manifest.name });
    } catch (err: any) {
      results.push({ url, status: "error", error: err.message });
    }
  }

  res.json({ imported: results.filter((r) => r.status === "ok").length, total: manifestUrls.length, results });
});

addonsRouter.delete("/:id", (req, res) => {
  const removed = db.removeAddon(req.params.id);
  res.json({ removed });
});

addonsRouter.patch("/:id/toggle", (req, res) => {
  const { enabled } = req.body;
  const updated = db.toggleAddon(req.params.id, !!enabled);
  res.json({ updated });
});

addonsRouter.post("/reorder", (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) {
    res.status(400).json({ error: "ids array required" });
    return;
  }
  db.reorderAddons(ids);
  res.json({ ok: true });
});

addonsRouter.post("/:id/refresh", async (req, res) => {
  const addon = db.getAddon(req.params.id);
  if (!addon) {
    res.status(404).json({ error: "Add-on not found" });
    return;
  }
  try {
    const manifest = await fetchManifest(addon.manifestUrl);
    db.installAddon(addon.manifestUrl, manifest);
    res.json({ ok: true, manifest });
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});
