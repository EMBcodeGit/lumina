import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const metaId = req.query.metaId as string;
  const progress = await db.getProgressForMeta(metaId);
  res.json(progress);
}
