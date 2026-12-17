import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAuth } from "./_auth";
import { spawn } from "child_process";
import ffmpegPath from "ffmpeg-static";
import { Readable } from "stream";
import { createReadStream, statSync, unlinkSync, readdirSync, existsSync } from "fs";
import { createHash } from "crypto";
import { join } from "path";

export const config = { maxDuration: 60, memory: 1024 };

const TMP = "/tmp";

function fileKey(url: string, compat: boolean) {
  const suffix = compat ? "-compat" : "";
  return "remux-" + createHash("md5").update(url).digest("hex").slice(0, 12) + suffix + ".mp4";
}

function cleanup() {
  try {
    const now = Date.now();
    for (const f of readdirSync(TMP)) {
      if (!f.startsWith("remux-") || !f.endsWith(".mp4")) continue;
      try {
        const st = statSync(join(TMP, f));
        if (now - st.mtimeMs > 5 * 60_000) unlinkSync(join(TMP, f));
      } catch {}
    }
  } catch {}
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return;
  const url = req.query.url as string;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url query parameter required" });
  }
  if (!ffmpegPath) {
    return res.status(500).json({ error: "ffmpeg not available" });
  }

  cleanup();

  const compat = req.query.compat === "1";
  const outName = fileKey(url, compat);
  const outPath = join(TMP, outName);

  let stderrBuf = "";
  try {
    // If we already remuxed this file (same Lambda instance), serve it
    if (!existsSync(outPath)) {
      const upstream = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!upstream.ok || !upstream.body) {
        return res.status(502).json({ error: `upstream ${upstream.status}` });
      }

      // compat mode: transcode to H.264 for Safari/iOS compatibility
      const videoArgs = compat
        ? ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-profile:v", "high", "-level", "4.1"]
        : ["-c:v", "copy"];

      const proc = spawn(ffmpegPath!, [
        "-hide_banner", "-loglevel", "warning",
        "-probesize", "10M", "-analyzeduration", "10M",
        "-i", "pipe:0",
        "-map", "0:v:0", "-map", "0:a:0?",
        ...videoArgs,
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        "-f", "mp4",
        "-y", outPath,
      ]);

      const nodeStream = Readable.fromWeb(upstream.body as any);
      nodeStream.pipe(proc.stdin);
      nodeStream.on("error", () => { try { proc.stdin.end(); } catch {} });
      proc.stdin.on("error", () => {});

      proc.stderr.on("data", (d: Buffer) => { stderrBuf += d.toString().slice(0, 2000); });

      await new Promise<void>((resolve, reject) => {
        let clientClosed = false;
        proc.on("close", (code) => {
          if (clientClosed) return reject(new Error("client disconnected"));
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exit ${code}: ${stderrBuf.slice(0, 500)}`));
        });
        proc.on("error", reject);
        req.on("close", () => {
          clientClosed = true;
          nodeStream.destroy();
          proc.kill("SIGKILL");
        });
      });
    }

    const stat = statSync(outPath);
    const size = stat.size;

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Expose-Headers", "X-Video-Codec");
    res.setHeader("Cache-Control", "no-store");

    // Parse codec info from ffmpeg stderr if available
    const codecMatch = stderrBuf.match(/Video:\s*(\w+)/);
    if (codecMatch) res.setHeader("X-Video-Codec", codecMatch[1]);

    const range = req.headers.range;
    if (range) {
      const m = range.match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const start = parseInt(m[1]);
        const end = m[2] ? parseInt(m[2]) : size - 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
        res.setHeader("Content-Length", end - start + 1);
        createReadStream(outPath, { start, end }).pipe(res);
        return;
      }
    }

    // Debug mode: return info instead of video
    if (req.query.debug === "1") {
      return res.json({ ok: true, size, file: outName });
    }

    res.setHeader("Content-Length", size);
    createReadStream(outPath).pipe(res);
  } catch (err: any) {
    try { unlinkSync(outPath); } catch {}
    if (!res.headersSent) res.status(502).json({ error: err.message });
  }
}
