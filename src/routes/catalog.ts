import { Router } from "express";
import * as db from "../db";
import { fetchCatalog } from "../addon-client";
import { MetaPreview, CatalogDescriptor } from "../types";

export const catalogRouter = Router();

catalogRouter.get("/available", (_req, res) => {
  const addons = db.listAddons().filter((a) => a.enabled);
  const catalogs: { addonId: string; addonName: string; catalog: CatalogDescriptor }[] = [];
  for (const addon of addons) {
    for (const cat of addon.manifest.catalogs) {
      catalogs.push({ addonId: addon.id, addonName: addon.manifest.name, catalog: cat });
    }
  }
  res.json(catalogs);
});

catalogRouter.get("/search/:type", async (req, res) => {
  const { type } = req.params;
  const query = String(req.query.q || "");
  if (!query) {
    res.status(400).json({ error: "q parameter required" });
    return;
  }

  const addons = db.listAddons().filter((a) => a.enabled);
  const allMetas: MetaPreview[] = [];
  const seen = new Set<string>();

  const promises = addons.flatMap((addon) =>
    addon.manifest.catalogs
      .filter((c) => c.type === type && c.extra?.some((e) => e.name === "search"))
      .map(async (cat) => {
        try {
          const { metas } = await fetchCatalog(addon.manifestUrl, type, cat.id, { search: query });
          return metas;
        } catch {
          return [];
        }
      })
  );

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const meta of r.value) {
        if (!seen.has(meta.id)) {
          seen.add(meta.id);
          allMetas.push(meta);
        }
      }
    }
  }

  res.json({ metas: allMetas });
});

catalogRouter.get("/:type/:catalogId", async (req, res) => {
  const { type, catalogId } = req.params;
  const { search, genre, skip, addon: addonId } = req.query;
  const extra: Record<string, string> = {};
  if (search) extra.search = String(search);
  if (genre) extra.genre = String(genre);
  if (skip) extra.skip = String(skip);

  const addons = db.listAddons().filter((a) => a.enabled);
  const targets = addonId ? addons.filter((a) => a.id === addonId) : addons;

  const allMetas: MetaPreview[] = [];
  const seen = new Set<string>();

  const promises = targets
    .filter((a) => a.manifest.catalogs.some((c) => c.type === type && c.id === catalogId))
    .map(async (addon) => {
      try {
        const { metas } = await fetchCatalog(addon.manifestUrl, type, catalogId, extra);
        return metas;
      } catch {
        return [];
      }
    });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const meta of r.value) {
        if (!seen.has(meta.id)) {
          seen.add(meta.id);
          allMetas.push(meta);
        }
      }
    }
  }

  res.json({ metas: allMetas });
});
