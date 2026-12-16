// Stremio add-on protocol types

export interface AddonManifest {
  id: string;
  version: string;
  name: string;
  description: string;
  resources: (string | ResourceDescriptor)[];
  types: string[];
  catalogs: CatalogDescriptor[];
  idPrefixes?: string[];
  behaviorHints?: Record<string, unknown>;
  config?: ManifestConfig[];
  background?: string;
  logo?: string;
  contactEmail?: string;
}

export interface ResourceDescriptor {
  name: string;
  types?: string[];
  idPrefixes?: string[];
}

export interface CatalogDescriptor {
  type: string;
  id: string;
  name?: string;
  extra?: CatalogExtra[];
}

export interface CatalogExtra {
  name: string;
  isRequired?: boolean;
  options?: string[];
  optionsLimit?: number;
}

export interface ManifestConfig {
  key: string;
  type: string;
  title?: string;
  required?: boolean;
  options?: string[];
}

export interface MetaPreview {
  id: string;
  type: string;
  name: string;
  poster?: string;
  posterShape?: string;
  genres?: string[];
  imdbRating?: string;
  releaseInfo?: string;
  description?: string;
  links?: MetaLink[];
}

export interface MetaLink {
  name: string;
  category: string;
  url: string;
}

export interface MetaDetail extends MetaPreview {
  background?: string;
  logo?: string;
  runtime?: string;
  director?: string[];
  cast?: string[];
  trailers?: { source: string; type: string }[];
  videos?: Video[];
  behaviorHints?: Record<string, unknown>;
}

export interface Video {
  id: string;
  title: string;
  season?: number;
  episode?: number;
  released?: string;
  overview?: string;
  thumbnail?: string;
}

export interface Stream {
  name?: string;
  description?: string;
  url?: string;
  ytId?: string;
  infoHash?: string;
  fileIdx?: number;
  nzbUrl?: string;
  externalUrl?: string;
  sources?: string[];
  subtitles?: SubtitleTrack[];
  behaviorHints?: StreamBehaviorHints;
}

export interface StreamBehaviorHints {
  bingeGroup?: string;
  countryWhitelist?: string[];
  notWebReady?: boolean;
  proxyHeaders?: { request?: Record<string, string>; response?: Record<string, string> };
  filename?: string;
  videoHash?: string;
  videoSize?: number;
}

export interface SubtitleTrack {
  id: string;
  url: string;
  lang: string;
  label?: string;
}

export interface SkipSegment {
  type: "intro" | "outro" | "recap" | "preview" | "credits";
  startMs: number;
  endMs: number;
}

export interface InstalledAddon {
  id: string;
  manifestUrl: string;
  manifest: AddonManifest;
  installedAt: string;
  enabled: boolean;
  sortOrder: number;
}

export interface LibraryItem {
  id: string;
  type: string;
  name: string;
  poster?: string;
  lastWatched?: string;
  state?: {
    videoId?: string;
    timeOffset?: number;
    duration?: number;
    flaggedWatched?: boolean;
    season?: number;
    episode?: number;
  };
}

export interface WatchProgress {
  videoId: string;
  metaId: string;
  timeOffset: number;
  duration: number;
  updatedAt: string;
}
