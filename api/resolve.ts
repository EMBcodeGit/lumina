import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "./_auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }

  try {
    // Follow redirects and return the final URL
    const response = await fetch(url, { method: "HEAD", redirect: "follow" });
    const finalUrl = response.url;

    // Detect Torrentio "downloading" placeholder
    const isDownloading = finalUrl.includes("downloading") || finalUrl.includes("placeholder");

    res.json({
      url: finalUrl,
      status: response.status,
      downloading: isDownloading,
      contentType: response.headers.get("content-type") || "",
      contentLength: response.headers.get("content-length") || "",
    });
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
}
