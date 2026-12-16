import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const catalogs: any[] = [];
  for (const addon of enabled) {
    const m = addon.manifest;
    if (!m.catalogs) continue;
    for (const cat of m.catalogs) {
      catalogs.push({ addonId: addon.id, addonName: m.name, catalog: cat });
    }
  }
  res.json(catalogs);
}
