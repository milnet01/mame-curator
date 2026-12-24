/**
 * API types for pictures, their sources and the Wikipedia text.
 * `types.ts` says how they are kept true.
 */

// P10 chunk 8 — response body of GET /media/{name}/wiki (may be null).
// Mirrors media/wikipedia.py WikipediaExtract; consumed by chunk 11's
// useWikipediaExtract / AboutSection.
export interface WikipediaExtract {
  title: string;
  extract: string;
  url: string;
  license: string;
}

// P10 chunk 9 — media source readiness surface (GET /api/media/sources) +
// secret write (PUT /api/media/sources/{name}/secret). Mirrors api/schemas.py
// SourceReadinessRow / SourceReadiness / SourceSecret; consumed by chunk 10's
// Settings → Media tab.
export type MediaKind = "boxart" | "title" | "snap";

export interface SourceReadinessRow {
  name: string;
  enabled: boolean;
  in_chain: boolean;
  kinds: MediaKind[];
  license_compatible: boolean;
  disabled_reason: string | null;
  needs_config: boolean;
}

export interface SourceReadiness {
  sources: SourceReadinessRow[];
}

export interface SourceSecret {
  secret: string;
}

/** mame-curator-1146: the picture a game shows, as a (source, kind) pair. */
export interface PictureChoice {
  source: string;
  kind: MediaKind;
}

export interface PictureCandidate {
  source: string;
  kind: MediaKind;
  in_use: boolean;
}

export interface PictureCandidates {
  short_name: string;
  chosen: PictureChoice | null;
  chosen_found: boolean;
  candidates: PictureCandidate[];
  not_asked: string[];
  not_answered: string[];
}

export interface PictureRetry {
  short_name: string;
  found: boolean;
}

export interface PictureChoiceView {
  short_name: string;
  chosen: PictureChoice | null;
}

// mame-curator-1260 — the download cache's size, and what a clear deleted.
export interface MediaCacheUsage {
  folder: string;
  files: number;
  bytes: number;
}

export interface MediaCacheCleared {
  files: number;
  bytes: number;
  failed: number;
}
