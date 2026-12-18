const BASE = window.location.origin;

async function request(path, opts = {}) {
  const url = `${BASE}/api${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...opts.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

// Add-ons
export const addons = {
  list: () => request("/addons"),
  install: (manifestUrl) => request("/addons/install", { method: "POST", body: JSON.stringify({ manifestUrl }) }),
  import: (data) => request("/addons/import", { method: "POST", body: JSON.stringify(data) }),
  remove: (id) => request(`/addons/${encodeURIComponent(id)}`, { method: "DELETE" }),
  toggle: (id, enabled) => request(`/addons/${encodeURIComponent(id)}/toggle`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
  refresh: (id) => request(`/addons/${encodeURIComponent(id)}/refresh`, { method: "POST" }),
};

// Catalogs
export const catalog = {
  available: () => request("/catalog/available"),
  get: (type, catalogId, extra = {}) => {
    const params = new URLSearchParams(extra).toString();
    const qs = params ? `?${params}` : "";
    return request(`/catalog/${encodeURIComponent(type)}/${encodeURIComponent(catalogId)}${qs}`);
  },
  search: (type, q) => request(`/catalog/search/${encodeURIComponent(type)}?q=${encodeURIComponent(q)}`),
};

// Meta
export const meta = {
  get: (type, id) => request(`/meta/${encodeURIComponent(type)}/${encodeURIComponent(id)}`),
};

// Streams
export const streams = {
  get: (type, videoId) => request(`/stream/${encodeURIComponent(type)}/${encodeURIComponent(videoId)}`),
};

// Subtitles
export const subtitles = {
  get: (type, videoId) => request(`/subtitles/${encodeURIComponent(type)}/${encodeURIComponent(videoId)}`),
  getPrefs: (videoId) => request(`/subtitles/prefs/${encodeURIComponent(videoId)}`),
  savePrefs: (videoId, lang, delayMs) => request(`/subtitles/prefs/${encodeURIComponent(videoId)}`, { method: "POST", body: JSON.stringify({ lang, delayMs }) }),
};

// Skip
export const skip = {
  get: (imdbId, opts = {}) => {
    const params = new URLSearchParams();
    if (opts.season) params.set("season", opts.season);
    if (opts.episode) params.set("episode", opts.episode);
    if (opts.malId) params.set("malId", opts.malId);
    const qs = params.toString();
    return request(`/skip/${encodeURIComponent(imdbId)}${qs ? "?" + qs : ""}`);
  },
};

// Library
export const library = {
  list: () => request("/library"),
  add: (item) => request("/library", { method: "POST", body: JSON.stringify(item) }),
  remove: (id) => request(`/library/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getProgress: (videoId) => request(`/library/progress/${encodeURIComponent(videoId)}`),
  getMetaProgress: (metaId) => request(`/library/progress/meta/${encodeURIComponent(metaId)}`),
  saveProgress: (data) => request("/library/progress", { method: "POST", body: JSON.stringify(data) }),
  bulkImport: (data) => request("/library/import", { method: "POST", body: JSON.stringify(data) }),
};

// Auth
export const auth = {
  check: () => request("/auth"),
  login: (password) => request("/auth", { method: "POST", body: JSON.stringify({ password }) }),
  logout: () => request("/auth?action=logout", { method: "POST" }),
};

// TMDB
export const tmdb = {
  catalog: (id, page = 1) => request(`/tmdb/catalog?id=${encodeURIComponent(id)}&page=${page}`),
  available: () => request("/tmdb/catalog?id=available"),
  resolve: (tmdbId, type) => request(`/tmdb/resolve?tmdbId=${tmdbId}&type=${encodeURIComponent(type)}`),
  search: (q) => request(`/tmdb/catalog?id=search&q=${encodeURIComponent(q)}`),
};

// Settings
export const settings = {
  getAll: () => request("/settings"),
  get: (key) => request(`/settings/${encodeURIComponent(key)}`),
  set: (key, value) => request(`/settings/${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify({ value }) }),
};
