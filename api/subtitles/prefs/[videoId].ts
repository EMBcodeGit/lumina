import type { VercelRequest, VercelResponse } from "@vercel/node";
import * as db from "../../_db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const videoId = req.query.videoId as string;

  if (req.method === "GET") {
    const pref = await db.getSubtitlePref(videoId);
    return res.json(pref || { delayMs: 0 });
  }
  if (req.method === "POST") {
    const { lang, delayMs } = req.body;
    await db.saveSubtitlePref(videoId, lang, delayMs ?? 0);
    return res.json({ saved: true });
  }
  res.status(405).json({ error: "Method not allowed" });
}
