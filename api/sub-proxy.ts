import type { VercelRequest, VercelResponse } from "@vercel/node";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }

  try {
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok) {
      return res.status(response.status).json({ error: `Upstream returned ${response.status}` });
    }

    let text = await response.text();

    // Convert SRT to WebVTT
    if (!text.trimStart().startsWith("WEBVTT")) {
      text = srtToVtt(text);
    }

    res.setHeader("content-type", "text/vtt; charset=utf-8");
    res.setHeader("access-control-allow-origin", "*");
    res.send(text);
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    }
  }
}

function srtToVtt(srt: string): string {
  let vtt = "WEBVTT\n\n";
  // Normalize line endings
  const normalized = srt.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Replace SRT time format (commas) with VTT format (dots)
  const converted = normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    "$1.$2"
  );
  vtt += converted;
  return vtt;
}
