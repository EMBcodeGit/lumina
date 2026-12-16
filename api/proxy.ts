import type { VercelRequest, VercelResponse } from "@vercel/node";

export const config = {
  maxDuration: 60,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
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

    const passthroughHeaders = ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"];
    for (const h of passthroughHeaders) {
      const val = response.headers.get(h);
      if (val) res.setHeader(h, val);
    }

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
