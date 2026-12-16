import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";
import { fetchManifest } from "../../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const id = req.query.id as string;
  const addon = await db.getAddon(id);
  if (!addon) return res.status(404).json({ error: "Not found" });
  try {
    const manifest = await fetchManifest(addon.manifestUrl);
    await db.installAddon(addon.manifestUrl, manifest);
    res.json({ refreshed: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}
