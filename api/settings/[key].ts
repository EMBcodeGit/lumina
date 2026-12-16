import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const key = req.query.key as string;

  if (req.method === "GET") {
    const value = await db.getSetting(key);
    return res.json({ key, value: value ?? null });
  }
  if (req.method === "PUT") {
    const { value } = req.body;
    await db.setSetting(key, String(value));
    return res.json({ saved: true });
  }
  res.status(405).json({ error: "Method not allowed" });
}
