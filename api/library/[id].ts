import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = req.query.id as string;
  if (req.method === "DELETE") {
    const removed = await db.removeLibraryItem(id);
    return res.json({ removed });
  }
  res.status(405).json({ error: "Method not allowed" });
}
