import { AddonManifest, MetaPreview, MetaDetail, Stream, SubtitleTrack } from "./_types";

const FETCH_TIMEOUT = 15_000;

async function fetchJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function baseUrl(manifestUrl: string): string {
  return manifestUrl.replace(/\/manifest\.json$/, "");
}

export async function fetchManifest(manifestUrl: string): Promise<AddonManifest> {
  const url = manifestUrl.endsWith("/manifest.json") ? manifestUrl : `${manifestUrl}/manifest.json`;
  return fetchJson<AddonManifest>(url);
}

export async function fetchCatalog(
  manifestUrl: string,
  type: string,
  catalogId: string,
  extra?: Record<string, string>
): Promise<{ metas: MetaPreview[] }> {
  let path = `/catalog/${encodeURIComponent(type)}/${encodeURIComponent(catalogId)}`;
  if (extra && Object.keys(extra).length) {
    const parts = Object.entries(extra)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    path += `/${parts}`;
  }
  path += ".json";
  try {
    return await fetchJson<{ metas: MetaPreview[] }>(`${baseUrl(manifestUrl)}${path}`);
  } catch {
    return { metas: [] };
  }
}

export async function fetchMeta(
  manifestUrl: string,
  type: string,
  id: string
): Promise<MetaDetail | null> {
  try {
    const data = await fetchJson<{ meta: MetaDetail }>(
      `${baseUrl(manifestUrl)}/meta/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`
    );
    return data.meta ?? null;
  } catch {
    return null;
  }
}

export async function fetchStreams(
  manifestUrl: string,
  type: string,
  videoId: string
): Promise<Stream[]> {
  try {
    const data = await fetchJson<{ streams: Stream[] }>(
      `${baseUrl(manifestUrl)}/stream/${encodeURIComponent(type)}/${encodeURIComponent(videoId)}.json`
    );
    return data.streams ?? [];
  } catch {
    return [];
  }
}

export async function fetchSubtitles(
  manifestUrl: string,
  type: string,
  videoId: string,
  extra?: Record<string, string>
): Promise<SubtitleTrack[]> {
  let path = `/subtitles/${encodeURIComponent(type)}/${encodeURIComponent(videoId)}`;
  if (extra && Object.keys(extra).length) {
    const parts = Object.entries(extra)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    path += `/${parts}`;
  }
  path += ".json";
  try {
    const data = await fetchJson<{ subtitles: SubtitleTrack[] }>(`${baseUrl(manifestUrl)}${path}`);
    return data.subtitles ?? [];
  } catch {
    return [];
  }
}

export function addonSupportsResource(manifest: AddonManifest, resource: string, type: string, id?: string): boolean {
  const hasResource = manifest.resources.some((r) => {
    if (typeof r === "string") return r === resource;
    if (r.name !== resource) return false;
    if (r.types && !r.types.includes(type)) return false;
    if (id && r.idPrefixes && !r.idPrefixes.some((p) => id.startsWith(p))) return false;
    return true;
  });
  if (!hasResource) return false;

  if (id && manifest.idPrefixes) {
    return manifest.idPrefixes.some((p) => id.startsWith(p));
  }
  return true;
}
