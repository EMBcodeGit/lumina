import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";
import { fetchCatalog, addonSupportsResource } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const type = req.query.type as string;
  const catalogId = req.query.catalogId as string;

  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const allMetas: any[] = [];
  const seen = new Set<string>();

  const promises = enabled.map(async (addon) => {
    const m = addon.manifest;
    const hasCatalog = (m.catalogs || []).some((c: any) => c.type === type && c.id === catalogId);
    if (!hasCatalog) return [];
    try {
      const { metas } = await fetchCatalog(addon.manifestUrl, type, catalogId);
      return metas;
    } catch { return []; }
  });

  const results = await Promise.allSettled(promises);
  for (const r of results) {
    if (r.status === "fulfilled") {
      for (const m of r.value) {
        if (!seen.has(m.id)) { seen.add(m.id); allMetas.push(m); }
      }
    }
  }
  res.json({ metas: allMetas });
}
