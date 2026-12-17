import type { VercelRequest, VercelResponse } from "@vercel/node";
import { spawn } from "child_process";
import ffmpegPath from "ffmpeg-static";
import { Readable } from "stream";

export const config = {
  maxDuration: 60,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }

  if (!ffmpegPath) {
    return res.status(500).json({ error: "ffmpeg not available" });
  }

  try {
    const upstream = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });

    if (!upstream.ok || !upstream.body) {
      return res.status(502).json({ error: `upstream ${upstream.status}` });
    }

    const proc = spawn(ffmpegPath, [
      "-hide_banner",
      "-loglevel", "error",
      "-f", "matroska",
      "-probesize", "10M",
      "-analyzeduration", "10M",
      "-i", "pipe:0",
      "-c", "copy",
      "-f", "mp4",
      "-movflags", "frag_keyframe+empty_moov+default_base_moof",
      "-y",
      "pipe:1",
    ]);

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Expose-Headers", "Content-Type");

    const nodeStream = Readable.fromWeb(upstream.body as any);
    nodeStream.pipe(proc.stdin);

    nodeStream.on("error", () => { try { proc.stdin.end(); } catch {} });
    proc.stdin.on("error", () => {});

    proc.stdout.pipe(res);

    proc.stderr.on("data", () => {});

    proc.on("error", (err) => {
      if (!res.headersSent) {
        res.status(502).json({ error: err.message });
      }
    });

    proc.on("close", (code) => {
      if (code !== 0 && !res.headersSent) {
        res.status(502).json({ error: `ffmpeg exit ${code}` });
      }
    });

    req.on("close", () => {
      nodeStream.destroy();
      proc.kill("SIGKILL");
    });
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    }
  }
}
