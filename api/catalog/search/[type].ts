import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";
import { fetchCatalog, addonSupportsResource } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const type = req.query.type as string;
  const q = (req.query.q as string) || "";
  if (!q) return res.json({ metas: [] });

  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const allMetas: any[] = [];
  const seen = new Set<string>();

  const promises = enabled.map(async (addon) => {
    const m = addon.manifest;
    const searchCats = (m.catalogs || []).filter(
      (c: any) => c.type === type && c.extraSupported?.includes("search")
    );
    const results: any[] = [];
    for (const cat of searchCats) {
      try {
        const { metas } = await fetchCatalog(addon.manifestUrl, type, cat.id, { search: q });
        results.push(...metas);
      } catch {}
    }
    return results;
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
