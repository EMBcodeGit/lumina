import express from "express";
import cors from "cors";
import path from "path";
import { addonsRouter } from "./routes/addons";
import { catalogRouter } from "./routes/catalog";
import { metaRouter } from "./routes/meta";
import { streamRouter } from "./routes/stream";
import { subtitlesRouter } from "./routes/subtitles";
import { skipRouter } from "./routes/skip";
import { libraryRouter } from "./routes/library";
import { settingsRouter } from "./routes/settings";
import { proxyRouter } from "./routes/proxy";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Serve the PWA frontend
app.use(express.static(path.join(__dirname, "..", "public")));

// API routes
app.use("/api/addons", addonsRouter);
app.use("/api/catalog", catalogRouter);
app.use("/api/meta", metaRouter);
app.use("/api/stream", streamRouter);
app.use("/api/subtitles", subtitlesRouter);
app.use("/api/skip", skipRouter);
app.use("/api/library", libraryRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/proxy", proxyRouter);

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "streaming" }));

// SPA fallback
app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

const PORT = Number(process.env.PORT) || 5050;
app.listen(PORT, () => {
  console.log(`Streaming server listening on http://localhost:${PORT}`);
});
