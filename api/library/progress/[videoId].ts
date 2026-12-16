import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const videoId = req.query.videoId as string;
  const progress = await db.getProgress(videoId);
  res.json(progress || { timeOffset: 0, duration: 0 });
}
