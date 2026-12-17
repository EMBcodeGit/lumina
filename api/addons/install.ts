import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as db from "../_db";
import { fetchManifest } from "../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { manifestUrl } = req.body;
  if (!manifestUrl) return res.status(400).json({ error: "manifestUrl required" });
  try {
    const manifest = await fetchManifest(manifestUrl);
    const addon = await db.installAddon(manifestUrl, manifest);
    return res.json(addon);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
}
