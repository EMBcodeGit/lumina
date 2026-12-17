import type { VercelRequest, VercelResponse } from "@vercel/node";
import { execFileSync } from "child_process";
import ffmpegPath from "ffmpeg-static";
import { existsSync } from "fs";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const info: Record<string, any> = {
    ffmpegPath,
    exists: ffmpegPath ? existsSync(ffmpegPath) : false,
    platform: process.platform,
    arch: process.arch,
  };

  if (ffmpegPath && info.exists) {
    try {
      const version = execFileSync(ffmpegPath, ["-version"], { timeout: 5000 }).toString().split("\n")[0];
      info.version = version;
    } catch (err: any) {
      info.versionError = err.message?.substring(0, 300);
    }
  }

  res.json(info);
}
