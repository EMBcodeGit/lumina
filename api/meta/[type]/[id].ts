import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";
import { fetchMeta, addonSupportsResource } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const type = req.query.type as string;
  const id = req.query.id as string;

  const addons = await db.listAddons();
  const enabled = addons.filter((a) => a.enabled);
  const candidates = enabled.filter((a) => addonSupportsResource(a.manifest, "meta", type, id));

  for (const addon of candidates) {
    try {
      const meta = await fetchMeta(addon.manifestUrl, type, id);
      if (meta) return res.json({ meta });
    } catch {}
  }
  res.status(404).json({ error: "Not found" });
}
