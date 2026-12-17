import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as db from "../_db";
import { fetchManifest } from "../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  if (req.method === "GET") {
    const addons = await db.listAddons();
    return res.json(addons);
  }
  res.status(405).json({ error: "Method not allowed" });
}
