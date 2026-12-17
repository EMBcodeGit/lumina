import type { VercelRequest, VercelResponse } from "@vercel/node";
import { spawn } from "child_process";
import ffmpegPath from "ffmpeg-static";

export const config = {
  maxDuration: 60,
};

export default function handler(req: VercelRequest, res: VercelResponse) {
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }

  if (!ffmpegPath) {
    return res.status(500).json({ error: "ffmpeg not available" });
  }

  // Remux MKV → fragmented MP4 (no transcoding, just container change)
  const proc = spawn(ffmpegPath, [
    "-hide_banner",
    "-loglevel", "error",
    "-i", url,
    "-c", "copy",
    "-f", "mp4",
    "-movflags", "frag_keyframe+empty_moov+default_base_moof",
    "-y",
    "pipe:1",
  ]);

  res.setHeader("Content-Type", "video/mp4");
  res.setHeader("Access-Control-Allow-Origin", "*");

  proc.stdout.pipe(res);

  proc.stderr.on("data", () => {});

  proc.on("error", (err) => {
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    }
  });

  proc.on("close", (code) => {
    if (code !== 0 && !res.headersSent) {
      res.status(502).json({ error: `ffmpeg exited with code ${code}` });
    }
  });

  req.on("close", () => {
    proc.kill("SIGKILL");
  });
}
