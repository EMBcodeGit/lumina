import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const p = req.body;
  await db.saveProgress({ ...p, updatedAt: new Date().toISOString() });
  res.json({ saved: true });
}
