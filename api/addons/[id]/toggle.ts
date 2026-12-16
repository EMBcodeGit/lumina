import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "PATCH") return res.status(405).json({ error: "Method not allowed" });
  const id = req.query.id as string;
  const { enabled } = req.body;
  const toggled = await db.toggleAddon(id, enabled);
  res.json({ toggled });
}
