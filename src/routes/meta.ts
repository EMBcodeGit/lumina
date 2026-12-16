import { Router } from "express";
import * as db from "../db";
import { fetchMeta, addonSupportsResource } from "../addon-client";

export const metaRouter = Router();

metaRouter.get("/:type/:id", async (req, res) => {
  const { type, id } = req.params;
  const addons = db.listAddons().filter((a) => a.enabled);

  const candidates = addons.filter((a) =>
    addonSupportsResource(a.manifest, "meta", type, id)
  );

  for (const addon of candidates) {
    const meta = await fetchMeta(addon.manifestUrl, type, id);
    if (meta) {
      res.json({ meta });
      return;
    }
  }

  res.status(404).json({ error: "No metadata found" });
});
