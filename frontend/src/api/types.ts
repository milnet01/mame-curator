/**
 * Hand-mirrored API types from `mame_curator.api.schemas`.
 *
 * The `interface` declarations stay here because `tools/check_api_types_sync.py`
 * (the CI gate) parses this file for field parity against the Pydantic side.
 * The zod runtime validators were lifted to `./schemas.ts` in DS02 A1 to keep
 * both files under the 500-line cap; this file re-exports them at the bottom
 * so call-sites can keep importing `{ FooType, FooSchema }` from `@/api/types`
 * unchanged. See `docs/specs/P06-frontend-mvp.md` § "API contract surface".
 */

// === Error envelope (api/errors.py) ========================================
export interface FieldError {
  loc: string;
  msg: string;
  type: string;
}

export interface ApiErrorBody {
  detail: string;
  code: string;
  fields: FieldError[];
}

// === Parser models (re-exported from schemas via Machine) ==================
export type DriverStatus = "good" | "imperfect" | "preliminary";

export interface Rom {
  name: string;
  size: number | null;
  crc: string | null;
  sha1: string | null;
}

export interface BiosSet {
  name: string;
  description: string | null;
  default: boolean;
}

export interface Machine {
  name: string;
  description: string;
  year: number | null;
  manufacturer_raw: string | null;
  publisher: string | null;
  developer: string | null;
  cloneof: string | null;
  romof: string | null;
  is_bios: boolean;
  is_device: boolean;
  is_mechanical: boolean;
  runnable: boolean;
  roms: Rom[];
  biossets: BiosSet[];
  driver_status: DriverStatus | null;
  sample_of: string | null;
}

// === Filter types (TiebreakerHit, Session) =================================
export interface TiebreakerHit {
  name: string;
  detail: string;
}

export interface Session {
  include_genres: string[];
  include_publishers: string[];
  include_developers: string[];
  include_year_range: [number | null, number | null] | null;
}

// === Copy types (re-exported) ==============================================
export type ConflictStrategy = "APPEND" | "OVERWRITE" | "CANCEL";

export type AppendDecisionKind =
  "KEEP_EXISTING" | "REPLACE" | "REPLACE_AND_RECYCLE";

export interface AppendDecision {
  kind: AppendDecisionKind;
  replaces: string | null;
}

export type CopyReportStatus =
  | "OK"
  | "CANCELLED"
  | "CANCELLED_PLAYLIST_CONFLICT"
  | "PARTIAL_FAILURE"
  | "ERROR";

// === Config (api/schemas.py) ===============================================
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

export type ThemeName =
  "dark" | "light" | "double_dragon" | "pacman" | "sf2" | "neogeo";

export type ThemeBase = "dark" | "light";

/** Every colour of a theme, named as in `index.css`. */
export type ThemeColor =
  | "background"
  | "foreground"
  | "card"
  | "card-foreground"
  | "popover"
  | "popover-foreground"
  | "primary"
  | "primary-foreground"
  | "secondary"
  | "secondary-foreground"
  | "muted"
  | "muted-foreground"
  | "accent"
  | "accent-foreground"
  | "destructive"
  | "destructive-foreground"
  | "border"
  | "input"
  | "ring";

export interface ThemeFile {
  format: 1;
  name: string;
  base: ThemeBase;
  corner_radius: number;
  colors: Record<ThemeColor, string>;
}

export interface ThemeImport {
  text: string;
}

export interface ThemeWarning {
  text: ThemeColor;
  on: ThemeColor;
  ratio: number;
}

export interface ThemeCheck {
  theme: ThemeFile;
  warnings: ThemeWarning[];
  replaces: boolean;
}

export interface SavedTheme {
  id: string;
  theme: ThemeFile;
  warnings: ThemeWarning[];
}

export interface ThemesListing {
  themes: SavedTheme[];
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

// === Games + metadata ======================================================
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

export interface PictureChoiceView {
  short_name: string;
  chosen: PictureChoice | null;
}

export type Badge =
  "contested" | "overridden" | "chd_missing" | "bios_missing" | "has_notes";

export interface GameCard {
  short_name: string;
  description: string;
  year: number | null;
  manufacturer: string | null;
  publisher: string | null;
  developer: string | null;
  badges: Badge[];
  picture: PictureChoice | null;
}

export interface GamesPage {
  items: GameCard[];
  page: number;
  page_size: number;
  total: number;
  total_bytes: number;
}

export interface ValidateRequest {
  short_names: string[];
}

export interface ValidateResponse {
  existing: string[];
  missing: string[];
  total_bytes: number;
}

export interface GameDetail {
  short_name: string;
  machine: Machine;
  category: string | null;
  languages: string[];
  bestgames_tier: string | null;
  mature: boolean;
  chd_required: boolean;
  badges: Badge[];
  override: string | null;
  parent: string;
}

export interface Alternatives {
  /** The family's real parent: an override's key, whichever version is on show. */
  parent: string;
  items: GameCard[];
  /** The family's current pick, a saved choice included; null when none shows. */
  in_use: string | null;
}

/** FP17: facets for FiltersSidebar dropdowns. ``letters`` uses ``'#'`` for digit-prefixed games. */
export interface LibraryFacets {
  genres: string[];
  publishers: string[];
  developers: string[];
  letters: string[];
}

/** mame-curator-1217: one language languages.ini names, and its game count. */
export interface LanguageChoice {
  name: string;
  games: number;
}

/** mame-curator-1217: GET /api/languages, most games first. */
export interface LanguageChoices {
  languages: LanguageChoice[];
}

/** FP19: outcome of POST /api/games/{name}/launch. */
export interface LaunchResponse {
  pid: number;
  rom_path: string;
  argv: string[];
}

export interface Explanation {
  short_name: string;
  parent: string;
  candidates: string[];
  hits: TiebreakerHit[];
}

export interface Notes {
  notes: string;
}

export interface NotesPutRequest {
  notes: string;
}

export interface Stats {
  by_genre: Record<string, number>;
  by_decade: Record<string, number>;
  by_publisher: Record<string, number>;
  by_driver_status: Record<string, number>;
  total_bytes: number;
}

// === Overrides + sessions ==================================================
export interface OverridesView {
  entries: Record<string, string>;
  warnings: string[];
  /** mame-curator-1189: the saved choices the warnings are about, by key. */
  unusable: string[];
}

export interface OverridePostRequest {
  parent: string;
  winner: string;
}

export interface SessionsListing {
  active: string | null;
  sessions: Record<string, Session>;
}

export interface SessionUpsertRequest {
  name: string;
  session: Session;
}

// === P14 — per-game review state ===========================================
export type ReviewStateValue = "reviewed" | "skipped" | "needs-decision";

/** Query-param values for ?review_state=; adds two sentinels. */
export type ReviewStateFilter =
  "all" | "pending" | "reviewed" | "skipped" | "needs-decision";

export interface StateView {
  entries: Record<string, ReviewStateValue>;
}

export interface StatePostRequest {
  short_name: string;
  state: ReviewStateValue;
}

/**
 * Frontend-only badge kind for the review-state badges (mirror of the
 * three storage values). Distinct from `Badge`, whose values the backend
 * emits; review-state badges are rendered from the locally cached
 * `StateView`. The type-sync gate (`tools/check_api_types_sync.py`) checks
 * interface field NAMES only, so the value lists in `type` unions and
 * `z.enum`s are not checked against the server: keep `Badge` and its
 * schema in step with `api/schemas_games.py` by hand (mame-curator-1251
 * RR-07-1). `schemaParity.ts` checks each union against its schema.
 */
export type ReviewBadgeKind = "reviewed" | "skipped" | "needs-decision";

// === Snapshots / export-import =============================================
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

// === Copy job ==============================================================
export interface CopyJobRequest {
  selected_names: string[];
  conflict_strategy: ConflictStrategy;
  append_decisions: Record<string, AppendDecision>;
}

export interface DryRunReport {
  counts: Record<string, number>;
  summary: Record<string, unknown>;
}

export interface JobAccepted {
  job_id: string;
}

export type JobState =
  "running" | "paused" | "terminating" | "finished" | "aborted";

export interface JobStatus {
  job_id: string;
  state: JobState;
  started_at: Date;
  files_done: number;
  files_total: number;
  bytes_done: number;
  bytes_total: number;
}

export type JobEventName =
  | "job_started"
  | "file_started"
  | "file_progress"
  | "file_finished"
  | "paused"
  | "resumed"
  | "bios_warning"
  | "job_finished"
  | "job_aborted";

export interface JobEvent {
  event: JobEventName;
  payload: Record<string, unknown>;
  ts: Date;
}

export interface CopyAbortRequest {
  recycle_partial: boolean;
}

export interface HistoryItem {
  job_id: string;
  started_at: Date;
  finished_at: Date;
  status: CopyReportStatus;
  succeeded: number;
  failed: number;
  bytes_copied: number;
}

export interface HistoryListing {
  items: HistoryItem[];
  page: number;
  page_size: number;
  total: number;
}

// === Activity ==============================================================
export type CopyOutcomeStatus =
  | "SUCCEEDED"
  | "SKIPPED_IDEMPOTENT"
  | "SKIPPED_MISSING_SOURCE"
  | "SKIPPED_EXISTING_VERSION"
  | "FAILED";

/** mame-curator-1199: one name behind a copy's skipped or failed count. */
export interface CopyName {
  short_name: string;
  role: "winner" | "bios";
  status: CopyOutcomeStatus;
  error: string | null;
}

export interface CopyNames {
  skipped: CopyName[];
  failed: CopyName[];
}

export interface ActivityPage {
  items: Record<string, unknown>[];
  page: number;
  page_size: number;
  total: number;
}

// === Filesystem ============================================================
export interface FsEntry {
  name: string;
  path: string;
  is_dir: boolean;
  hidden: boolean;
  size: number | null;
  mtime: Date;
}

export interface FsListing {
  path: string;
  entries: FsEntry[];
  parent: string | null;
  /** Sent only when the folder held more than the server lists. */
  truncated?: boolean;
}

export interface FsPath {
  path: string;
}

export interface FsAllowedRoot {
  id: string;
  path: string;
  source: "config" | "granted";
}

export interface FsAllowedRoots {
  roots: FsAllowedRoot[];
  /** mame-curator-1175: granted roots whose folder is gone; never allowed. */
  missing: FsAllowedRoot[];
}

export interface FsDriveRoots {
  roots: string[];
}

export interface FsGrantRootRequest {
  path: string;
}

export interface FsMakeFolderRequest {
  parent: string;
  name: string;
}

// === Setup / updates stubs =================================================
export interface SetupPathStatus {
  path: string;
  exists: boolean;
  readable: boolean;
  writable: boolean;
  dat_parses: boolean | null;
}

export interface SetupPaths {
  source_roms: SetupPathStatus;
  source_dat: SetupPathStatus;
  dest_roms: SetupPathStatus;
}

export interface SetupReferenceStatus {
  path: string;
  exists: boolean;
  /** The app holds the file's data, though the file may have moved since. */
  loaded: boolean;
}

export interface SetupReferenceFiles {
  catver: SetupReferenceStatus;
  languages: SetupReferenceStatus;
  bestgames: SetupReferenceStatus;
  mature: SetupReferenceStatus;
  series: SetupReferenceStatus;
  listxml: SetupReferenceStatus;
}

/** mame-curator-1208: does a file start as a game list? */
export interface DatCheck {
  path: string;
  parses: boolean;
}

export interface SetupCheck {
  config_present: boolean;
  paths: SetupPaths;
  reference_files: SetupReferenceFiles;
  cloneof_map_size: number;
  listxml_build: string | null;
  retroarch_configured: boolean;
  /** mame-curator-1095: the DAT could not be read at startup. */
  setup_required: boolean;
  /** The running backend's version, shown on Settings → About. */
  app_version: string;
}

/** mame-curator-1010 §4.2 — the version check's answer. */
export interface AppUpdateInfo {
  current_version: string;
  latest_version: string | null;
  update_available: boolean;
  install_kind: "git" | "bundle" | "package";
  can_apply: boolean;
  notes_html: string | null;
  release_url: string | null;
  check_error: string | null;
  restart_pending: boolean;
  rollback_available: boolean;
}

/** mame-curator-1010 §4.6 — what a staged INI refresh would change. */
export interface IniPreview {
  changed_files: string[];
  /** [INI name, manual-download URL] for each file that failed. */
  failed: [string, string][];
  winners_added: string[];
  winners_removed: string[];
}

/** mame-curator-1010 §4.3 — what apply and rollback did. */
export interface UpdateApplyResult {
  install_kind: "git" | "bundle";
  from_version: string;
  to_version: string;
  rolled_back: boolean;
  sync_failed: boolean;
  restart_required: boolean;
  snapshot_id: string | null;
  downloaded_path: string | null;
  output: string | null;
}

export interface UpdatesCheck {
  app: AppUpdateInfo;
  ini: unknown[];
}

// === Help ==================================================================
export interface HelpTopic {
  slug: string;
  title: string;
}

export interface HelpIndex {
  topics: HelpTopic[];
}

export interface HelpContent {
  slug: string;
  title: string;
  html: string;
}

// === Re-export zod schemas (DS02 A3: split to keep both files ≤ caps) ======
export * from "./schemas";
