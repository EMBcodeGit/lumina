const API_KEY = process.env.TMDB_API_KEY || "";
const BASE = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

interface TMDBResult {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string;
  backdrop_path?: string;
  media_type?: string;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  genre_ids?: number[];
}

interface TMDBResponse {
  results: TMDBResult[];
  total_pages?: number;
  page?: number;
}

async function tmdbFetch(path: string, params: Record<string, string> = {}): Promise<TMDBResponse> {
  const qs = new URLSearchParams({ api_key: API_KEY, language: "en-US", ...params });
  const res = await fetch(`${BASE}${path}?${qs}`);
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return res.json();
}

function toMeta(item: TMDBResult, forceType?: string) {
  const type = forceType || (item.media_type === "tv" ? "series" : "movie");
  const title = item.title || item.name || "";
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  return {
    id: `tmdb:${item.id}`,
    imdb_id: null,
    type,
    name: title,
    poster: item.poster_path ? `${IMG}/w342${item.poster_path}` : null,
    posterShape: "poster" as const,
    background: item.backdrop_path ? `${IMG}/w1280${item.backdrop_path}` : null,
    description: item.overview || "",
    year: year || undefined,
    rating: item.vote_average ? String(item.vote_average.toFixed(1)) : undefined,
    tmdbId: item.id,
  };
}

export async function getTrending(mediaType: "all" | "movie" | "tv" = "all", timeWindow: "day" | "week" = "day") {
  const data = await tmdbFetch(`/trending/${mediaType}/${timeWindow}`);
  return data.results.map((r) => toMeta(r));
}

export async function getPopular(type: "movie" | "tv", page = 1) {
  const data = await tmdbFetch(`/${type}/popular`, { page: String(page) });
  return data.results.map((r) => toMeta(r, type === "tv" ? "series" : "movie"));
}

export async function getTopRated(type: "movie" | "tv", page = 1) {
  const data = await tmdbFetch(`/${type}/top_rated`, { page: String(page) });
  return data.results.map((r) => toMeta(r, type === "tv" ? "series" : "movie"));
}

export async function getNowPlaying(page = 1) {
  const data = await tmdbFetch("/movie/now_playing", { page: String(page) });
  return data.results.map((r) => toMeta(r, "movie"));
}

export async function getUpcoming(page = 1) {
  const data = await tmdbFetch("/movie/upcoming", { page: String(page) });
  return data.results.map((r) => toMeta(r, "movie"));
}

export async function getAiringToday(page = 1) {
  const data = await tmdbFetch("/tv/airing_today", { page: String(page) });
  return data.results.map((r) => toMeta(r, "series"));
}

export async function searchTMDB(query: string, page = 1) {
  const data = await tmdbFetch("/search/multi", { query, page: String(page) });
  return data.results.filter((r) => r.media_type === "movie" || r.media_type === "tv").map((r) => toMeta(r));
}

export async function getExternalIds(tmdbId: number, type: "movie" | "tv") {
  const res = await fetch(`${BASE}/${type}/${tmdbId}/external_ids?api_key=${API_KEY}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.imdb_id || null;
}

export function isConfigured() {
  return !!API_KEY;
}
