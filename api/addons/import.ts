import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "../_auth";
import * as db from "../_db";
import { fetchManifest } from "../_addon-client";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { stremioExport } = req.body;
  if (!stremioExport) return res.status(400).json({ error: "stremioExport required" });

  let urls: string[] = [];
  try {
    const parsed = JSON.parse(stremioExport);
    if (Array.isArray(parsed)) {
      urls = parsed.map((a: any) => a.transportUrl || a.manifestUrl || a).filter((u: any) => typeof u === "string");
    }
  } catch {
    urls = stremioExport.split(/[\n\r]+/).map((l: string) => l.trim()).filter((l: string) => l.startsWith("http"));
  }

  let imported = 0;
  for (const url of urls) {
    try {
      const manifest = await fetchManifest(url);
      await db.installAddon(url, manifest);
      imported++;
    } catch {}
  }
  res.json({ imported, total: urls.length });
}
