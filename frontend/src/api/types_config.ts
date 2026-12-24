/**
 * API types for the settings, their snapshots and the backup file.
 * `types.ts` says how they are kept true.
 */
import type { ThemeName } from "./types_themes";

export interface PathsConfig {
  source_roms: string;
  source_dat: string;
  dest_roms: string;
  retroarch_playlist: string;
  catver: string | null;
  languages: string | null;
  bestgames: string | null;
  mature: string | null;
  series: string | null;
  listxml: string | null;
  retroarch: string | null;
  retroarch_core: string | null;
}

export interface ServerConfig {
  host: string;
  port: number;
  open_browser_on_start: boolean;
}

export interface FsConfig {
  granted_roots: string[];
}

export interface MediaConfig {
  fetch_videos: boolean;
  cache_dir: string;
  // mame-curator-1081 — progettoSnaps pack root; the source reads snaps_dir/snap
  snaps_dir: string;
  // mame-curator-1126 — folders another tool already filled with artwork
  esde_media_dir: string | null;
  retroarch_thumbnails_dir: string | null;
  arcadedb_rate_limit_per_min: number;
  mobygames_rate_limit_per_min: number;
  // P10 chunk 7 — fallback source order (see api/schemas.py MediaConfig.sources)
  sources: string[];
}

export type LayoutName = "masonry" | "list" | "covers";

export type SortKey = "name" | "year" | "manufacturer" | "rating";

export type CardsPerRowHint = "auto" | 4 | 5 | 6 | 8;

export type CartClearOnCopy = "always" | "on_success" | "never";

export interface UiConfig {
  theme: ThemeName;
  /** The id of the imported theme in use; `theme` is then its base. */
  custom_theme: string | null;
  layout: LayoutName;
  default_sort: SortKey;
  show_alternatives_indicator: boolean;
  cards_per_row_hint: CardsPerRowHint;
  cart_clear_on_copy: CartClearOnCopy;
}

export interface UpdatesConfig {
  channel: "stable" | "dev";
  check_on_startup: boolean;
  ini_check_on_startup: boolean;
}

export interface FilterConfig {
  drop_bios_devices_mechanical: boolean;
  drop_categories: string[];
  drop_genres: string[];
  drop_publishers: string[];
  drop_developers: string[];
  drop_year_before: number | null;
  drop_year_after: number | null;
  drop_japanese_only_text: boolean;
  drop_preliminary_emulation: boolean;
  drop_chd_required: boolean;
  drop_mature: boolean;
  drop_multigame: boolean;
  keep_languages: string[];
  region_priority: string[];
  preferred_genres: string[];
  preferred_publishers: string[];
  preferred_developers: string[];
  prefer_parent_over_clone: boolean;
  prefer_good_driver: boolean;
}

export interface AppConfigResponse {
  paths: PathsConfig;
  server: ServerConfig;
  filters: FilterConfig;
  media: MediaConfig;
  ui: UiConfig;
  updates: UpdatesConfig;
  fs: FsConfig;
  restart_required: boolean;
  setup_ended: boolean;
}

export interface Snapshot {
  id: string;
  ts: Date;
  files: string[];
}

export interface SnapshotsListing {
  items: Snapshot[];
}

export interface ConfigExportBundle {
  config: Record<string, unknown>;
  overrides: Record<string, unknown>;
  sessions: Record<string, unknown>;
  notes: Record<string, string>;
  pictures?: Record<string, unknown> | null;
  themes?: Record<string, unknown> | null;
}
