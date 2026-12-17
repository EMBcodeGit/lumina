import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as db from "../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  if (req.method === "GET") {
    const settings = await db.getAllSettings();
    return res.json(settings);
  }
  res.status(405).json({ error: "Method not allowed" });
}
