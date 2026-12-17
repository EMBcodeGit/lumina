import type { VercelRequest, VercelResponse } from "@vercel/node";
import { execFile } from "child_process";
import ffmpegPath from "ffmpeg-static";
import { createReadStream, createWriteStream, statSync, unlinkSync, existsSync } from "fs";
import { Readable } from "stream";
import { randomBytes } from "crypto";
import { tmpdir } from "os";
import { join } from "path";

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

  const id = randomBytes(8).toString("hex");
  const tmpInput = join(tmpdir(), `in-${id}.mkv`);
  const tmpOutput = join(tmpdir(), `out-${id}.mp4`);

  function cleanup() {
    try { if (existsSync(tmpInput)) unlinkSync(tmpInput); } catch {}
    try { if (existsSync(tmpOutput)) unlinkSync(tmpOutput); } catch {}
  }

  try {
    const upstream = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });

    if (!upstream.ok || !upstream.body) {
      return res.status(502).json({ error: `upstream ${upstream.status}` });
    }

    // Download to temp file
    const nodeStream = Readable.fromWeb(upstream.body as any);
    const ws = createWriteStream(tmpInput);
    await new Promise<void>((resolve, reject) => {
      nodeStream.pipe(ws);
      ws.on("finish", resolve);
      ws.on("error", reject);
      nodeStream.on("error", reject);
    });

    // Remux to regular MP4 with moov at beginning (faststart)
    await new Promise<void>((resolve, reject) => {
      execFile(
        ffmpegPath!,
        [
          "-hide_banner",
          "-loglevel", "error",
          "-i", tmpInput,
          "-c", "copy",
          "-movflags", "+faststart",
          "-y",
          tmpOutput,
        ],
        { timeout: 30000 },
        (err, _stdout, stderr) => {
          if (err) reject(new Error(stderr || err.message));
          else resolve();
        }
      );
    });

    // Delete input immediately to free space
    try { unlinkSync(tmpInput); } catch {}

    // Serve the MP4 file with range support
    const stat = statSync(tmpOutput);
    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Type", "video/mp4");

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": chunkSize,
      });

      const readStream = createReadStream(tmpOutput, { start, end });
      readStream.pipe(res);
      readStream.on("end", cleanup);
      readStream.on("error", cleanup);
    } else {
      res.setHeader("Content-Length", fileSize);
      const readStream = createReadStream(tmpOutput);
      readStream.pipe(res);
      readStream.on("end", cleanup);
      readStream.on("error", cleanup);
    }

    req.on("close", cleanup);
  } catch (err: any) {
    cleanup();
    if (!res.headersSent) {
      res.status(502).json({ error: err.message });
    }
  }
}
