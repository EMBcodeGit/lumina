import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "./_auth";

export const config = {
  maxDuration: 60,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }

  try {
    const headers: Record<string, string> = {};
    if (req.headers.range) headers["Range"] = req.headers.range as string;

    const response = await fetch(url, { headers, redirect: "follow" });

    if (!response.ok && response.status !== 206) {
      return res.status(response.status).json({ error: `Upstream returned ${response.status}` });
    }

    res.status(response.status);

    // Detect video MIME type from URL path or content-disposition filename
    const mimeMap: Record<string, string> = {
      ".mp4": "video/mp4", ".mkv": "video/x-matroska", ".webm": "video/webm",
      ".avi": "video/x-msvideo", ".mov": "video/quicktime", ".ts": "video/mp2t",
      ".m3u8": "application/vnd.apple.mpegurl",
    };
    const urlPath = new URL(url).pathname.toLowerCase();
    const disposition = response.headers.get("content-disposition") || "";
    const filenameMatch = disposition.match(/filename[*]?=(?:UTF-8'')?["']?([^"';\n]+)/i);
    const filename = filenameMatch ? filenameMatch[1].toLowerCase() : "";
    const source = filename || urlPath;
    const ext = Object.keys(mimeMap).find((e) => source.endsWith(e));
    const videoMime = ext ? mimeMap[ext] : null;

    const passthroughHeaders = ["content-length", "content-range", "accept-ranges"];
    for (const h of passthroughHeaders) {
      const val = response.headers.get(h);
      if (val) res.setHeader(h, val);
    }
    // Set correct content-type for video (upstream often sends application/octet-stream)
    res.setHeader("content-type", videoMime || response.headers.get("content-type") || "application/octet-stream");
    // Never send content-disposition: attachment — we want inline playback

    if (!response.body) { res.end(); return; }

    const reader = (response.body as any).getReader();
    req.on("close", () => { reader.cancel().catch(() => {}); });

    while (true) {
      const { done, value } = await reader.read();
      if (done) { res.end(); return; }
      if (!res.write(value)) {
        await new Promise<void>((resolve) => res.once("drain", resolve));
      }
    }
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    }
  }
}
