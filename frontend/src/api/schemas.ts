/**
 * Zod runtime validators for the API contract surface.
 *
 * The TypeScript `interface` declarations stay in `types.ts`, which the CI
 * gate (`tools/check_api_types_sync.py`) parses for `^export interface Foo {`
 * blocks; the validators live here.
 *
 * `client.ts` validates every response at runtime via these schemas,
 * mirroring Pydantic's `extra="forbid"` (we use `.strict()`).
 *
 * Call sites should keep importing from `@/api/types` — `types.ts`
 * re-exports everything from this module at the bottom of the file.
 */

import { z } from "zod";

// === Common ================================================================
/**
 * Shared zod helper: an ISO-8601 datetime string parsed to a Date.
 *
 * `offset: true` accepts `+HH:MM` / `-HH:MM` suffixes (Pydantic emits
 * these for tz-aware datetimes when the deployer configures a non-UTC
 * timezone); `local: true` accepts naive datetimes (no offset, no Z)
 * so a single missed `tz=UTC` on the backend doesn't blow up the
 * whole frontend. The server's times are UTC, so a naive one is read as
 * UTC, where `Date` alone would read it as the browser's local time. The
 * default `z.iso.datetime()` rejects both forms — too strict for a
 * contract that aims to be drift-tolerant (FP11 § G2).
 */
const zDateTime = z.iso
  .datetime({ offset: true, local: true })
  .transform((text) => (/(Z|[+-]\d{2}:\d{2})$/.test(text) ? text : `${text}Z`))
  .pipe(z.coerce.date());

// === Error envelope (api/errors.py) ========================================
export const FieldErrorSchema = z
  .object({
    loc: z.string(),
    msg: z.string(),
    type: z.string(),
  })
  .strict();

export const ApiErrorBodySchema = z
  .object({
    detail: z.string(),
    code: z.string(),
    fields: z.array(FieldErrorSchema),
  })
  .strict();

// === Parser models (re-exported from schemas via Machine) ==================
export const DriverStatusSchema = z.enum(["good", "imperfect", "preliminary"]);

export const RomSchema = z
  .object({
    name: z.string().min(1),
    // FP11 § G1: mirror Pydantic `Field(ge=0)` constraint.
    size: z.number().int().nonnegative().nullable(),
    crc: z.string().nullable(),
    sha1: z.string().nullable(),
  })
  .strict();

export const BiosSetSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().nullable(),
    default: z.boolean(),
  })
  .strict();

export const MachineSchema = z
  .object({
    name: z.string(),
    description: z.string(),
    year: z.number().int().nullable(),
    manufacturer_raw: z.string().nullable(),
    publisher: z.string().nullable(),
    developer: z.string().nullable(),
    cloneof: z.string().nullable(),
    romof: z.string().nullable(),
    is_bios: z.boolean(),
    is_device: z.boolean(),
    is_mechanical: z.boolean(),
    runnable: z.boolean(),
    roms: z.array(RomSchema),
    biossets: z.array(BiosSetSchema),
    driver_status: DriverStatusSchema.nullable(),
    sample_of: z.string().nullable(),
  })
  .strict();

// === Filter types (TiebreakerHit, Session) =================================
export const TiebreakerHitSchema = z
  .object({ name: z.string(), detail: z.string() })
  .strict();

export const SessionSchema = z
  .object({
    include_genres: z.array(z.string()),
    include_publishers: z.array(z.string()),
    include_developers: z.array(z.string()),
    // A null end sets no limit on that side (mame-curator-1283).
    include_year_range: z
      .tuple([z.number().int().nullable(), z.number().int().nullable()])
      .nullable(),
  })
  .strict();

// === Copy types (re-exported) ==============================================
export const ConflictStrategySchema = z.enum(["APPEND", "OVERWRITE", "CANCEL"]);

export const AppendDecisionKindSchema = z.enum([
  "KEEP_EXISTING",
  "REPLACE",
  "REPLACE_AND_RECYCLE",
]);

export const AppendDecisionSchema = z
  .object({
    kind: AppendDecisionKindSchema,
    replaces: z.string().nullable(),
  })
  .strict();

export const CopyReportStatusSchema = z.enum([
  "OK",
  "CANCELLED",
  "CANCELLED_PLAYLIST_CONFLICT",
  "PARTIAL_FAILURE",
  "ERROR",
]);

// === Config (api/schemas.py) ===============================================
export const PathsConfigSchema = z
  .object({
    source_roms: z.string(),
    source_dat: z.string(),
    dest_roms: z.string(),
    retroarch_playlist: z.string(),
    catver: z.string().nullable(),
    languages: z.string().nullable(),
    bestgames: z.string().nullable(),
    mature: z.string().nullable(),
    series: z.string().nullable(),
    listxml: z.string().nullable(),
    retroarch: z.string().nullable(),
    retroarch_core: z.string().nullable(),
  })
  .strict();

export const ServerConfigSchema = z
  .object({
    host: z.string(),
    port: z.number().int(),
    open_browser_on_start: z.boolean(),
  })
  .strict();

export const FsConfigSchema = z
  .object({ granted_roots: z.array(z.string()) })
  .strict();

export const MediaConfigSchema = z
  .object({
    fetch_videos: z.boolean(),
    cache_dir: z.string(),
    snaps_dir: z.string(),
    esde_media_dir: z.string().nullable(),
    retroarch_thumbnails_dir: z.string().nullable(),
    arcadedb_rate_limit_per_min: z.number(),
    mobygames_rate_limit_per_min: z.number(),
    sources: z.array(z.string()),
  })
  .strict();

// P10 chunk 8 — GET /media/{name}/wiki returns this or null. Mirrors
// media/wikipedia.py WikipediaExtract; used by chunk 11's useWikipediaExtract.
export const WikipediaExtractSchema = z
  .object({
    title: z.string(),
    extract: z.string(),
    url: z.string(),
    license: z.string(),
  })
  .strict();

// P10 chunk 9 — media source readiness + secret write. Mirrors api/schemas.py
// SourceReadinessRow / SourceReadiness / SourceSecret; used by chunk 10's
// Settings → Media tab (useMediaSources).
export const MediaKindSchema = z.enum(["boxart", "title", "snap"]);

export const SourceReadinessRowSchema = z
  .object({
    name: z.string(),
    enabled: z.boolean(),
    in_chain: z.boolean(),
    kinds: z.array(MediaKindSchema),
    license_compatible: z.boolean(),
    disabled_reason: z.string().nullable(),
    needs_config: z.boolean(),
  })
  .strict();

export const SourceReadinessSchema = z
  .object({
    sources: z.array(SourceReadinessRowSchema),
  })
  .strict();

export const SourceSecretSchema = z
  .object({
    secret: z.string().min(1),
  })
  .strict();

export const ThemeNameSchema = z.enum([
  "dark",
  "light",
  "double_dragon",
  "pacman",
  "sf2",
  "neogeo",
]);

export const ThemeBaseSchema = z.enum(["dark", "light"]);

export const ThemeColorSchema = z.enum([
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
]);

export const ThemeFileSchema = z
  .object({
    format: z.literal(1),
    name: z.string(),
    base: ThemeBaseSchema,
    corner_radius: z.number().int(),
    colors: z.record(ThemeColorSchema, z.string()),
  })
  .strict();

export const ThemeImportSchema = z.object({ text: z.string() }).strict();

export const ThemeWarningSchema = z
  .object({ text: ThemeColorSchema, on: ThemeColorSchema, ratio: z.number() })
  .strict();

export const ThemeCheckSchema = z
  .object({
    theme: ThemeFileSchema,
    warnings: z.array(ThemeWarningSchema),
    replaces: z.boolean(),
  })
  .strict();

export const SavedThemeSchema = z
  .object({
    id: z.string(),
    theme: ThemeFileSchema,
    warnings: z.array(ThemeWarningSchema),
  })
  .strict();

export const ThemesListingSchema = z
  .object({ themes: z.array(SavedThemeSchema) })
  .strict();

export const LayoutNameSchema = z.enum(["masonry", "list", "covers"]);

export const SortKeySchema = z.enum(["name", "year", "manufacturer", "rating"]);

export const CardsPerRowHintSchema = z.union([
  z.literal("auto"),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(8),
]);

export const CartClearOnCopySchema = z.enum(["always", "on_success", "never"]);

export const UiConfigSchema = z
  .object({
    theme: ThemeNameSchema,
    custom_theme: z.string().nullable().default(null),
    layout: LayoutNameSchema,
    default_sort: SortKeySchema,
    show_alternatives_indicator: z.boolean(),
    cards_per_row_hint: CardsPerRowHintSchema,
    cart_clear_on_copy: CartClearOnCopySchema.default("on_success"),
  })
  .strict();

export const UpdatesConfigSchema = z
  .object({
    channel: z.enum(["stable", "dev"]),
    check_on_startup: z.boolean(),
    ini_check_on_startup: z.boolean(),
  })
  .strict();

export const FilterConfigSchema = z
  .object({
    drop_bios_devices_mechanical: z.boolean(),
    drop_categories: z.array(z.string()),
    drop_genres: z.array(z.string()),
    drop_publishers: z.array(z.string()),
    drop_developers: z.array(z.string()),
    drop_year_before: z.number().int().nullable(),
    drop_year_after: z.number().int().nullable(),
    drop_japanese_only_text: z.boolean(),
    drop_preliminary_emulation: z.boolean(),
    drop_chd_required: z.boolean(),
    drop_mature: z.boolean(),
    drop_multigame: z.boolean(),
    keep_languages: z.array(z.string()),
    region_priority: z.array(z.string()),
    preferred_genres: z.array(z.string()),
    preferred_publishers: z.array(z.string()),
    preferred_developers: z.array(z.string()),
    prefer_parent_over_clone: z.boolean(),
    prefer_good_driver: z.boolean(),
  })
  .strict();

export const AppConfigResponseSchema = z
  .object({
    paths: PathsConfigSchema,
    server: ServerConfigSchema,
    filters: FilterConfigSchema,
    media: MediaConfigSchema,
    ui: UiConfigSchema,
    updates: UpdatesConfigSchema,
    fs: FsConfigSchema,
    restart_required: z.boolean(),
    setup_ended: z.boolean(),
  })
  .strict();

// === Games + metadata ======================================================
export const BadgeSchema = z.enum([
  "contested",
  "overridden",
  "chd_missing",
  "bios_missing",
  "has_notes",
]);

// mame-curator-1146: the stored picture choice and the picture guide's list.
export const PictureChoiceSchema = z
  .object({
    source: z.string(),
    kind: MediaKindSchema,
  })
  .strict();

export const PictureCandidateSchema = z
  .object({
    source: z.string(),
    kind: MediaKindSchema,
    in_use: z.boolean(),
  })
  .strict();

export const PictureCandidatesSchema = z
  .object({
    short_name: z.string(),
    chosen: PictureChoiceSchema.nullable(),
    chosen_found: z.boolean(),
    candidates: z.array(PictureCandidateSchema),
    not_asked: z.array(z.string()),
    not_answered: z.array(z.string()),
  })
  .strict();

export const PictureRetrySchema = z
  .object({
    short_name: z.string(),
    found: z.boolean(),
  })
  .strict();

export const MediaCacheUsageSchema = z
  .object({
    folder: z.string(),
    files: z.number().int().nonnegative(),
    bytes: z.number().int().nonnegative(),
  })
  .strict();

export const MediaCacheClearedSchema = z
  .object({
    files: z.number().int().nonnegative(),
    bytes: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  })
  .strict();

export const PictureChoiceViewSchema = z
  .object({
    short_name: z.string(),
    chosen: PictureChoiceSchema.nullable(),
  })
  .strict();

export const GameCardSchema = z
  .object({
    short_name: z.string(),
    description: z.string(),
    year: z.number().int().nullable(),
    manufacturer: z.string().nullable(),
    publisher: z.string().nullable(),
    developer: z.string().nullable(),
    badges: z.array(BadgeSchema),
    picture: PictureChoiceSchema.nullable(),
  })
  .strict();

export const GamesPageSchema = z
  .object({
    items: z.array(GameCardSchema),
    page: z.number().int(),
    page_size: z.number().int(),
    total: z.number().int(),
    total_bytes: z.number().int().nonnegative(),
  })
  .strict();

export const ValidateRequestSchema = z
  .object({
    short_names: z.array(z.string()),
  })
  .strict();

export const ValidateResponseSchema = z
  .object({
    existing: z.array(z.string()),
    missing: z.array(z.string()),
    total_bytes: z.number().int(),
  })
  .strict();

export const GameDetailSchema = z
  .object({
    short_name: z.string(),
    machine: MachineSchema,
    category: z.string().nullable(),
    languages: z.array(z.string()),
    bestgames_tier: z.string().nullable(),
    mature: z.boolean(),
    chd_required: z.boolean(),
    badges: z.array(BadgeSchema),
    override: z.string().nullable(),
    parent: z.string(),
  })
  .strict();

export const AlternativesSchema = z
  .object({
    parent: z.string(),
    items: z.array(GameCardSchema),
    in_use: z.string().nullable(),
  })
  .strict();

export const LibraryFacetsSchema = z
  .object({
    genres: z.array(z.string()),
    publishers: z.array(z.string()),
    developers: z.array(z.string()),
    letters: z.array(z.string()),
  })
  .strict();

export const LanguageChoicesSchema = z
  .object({
    languages: z.array(
      z.object({ name: z.string(), games: z.number().int() }).strict(),
    ),
  })
  .strict();

export const LaunchResponseSchema = z
  .object({
    pid: z.number().int(),
    rom_path: z.string(),
    argv: z.array(z.string()),
  })
  .strict();

export const ExplanationSchema = z
  .object({
    short_name: z.string(),
    parent: z.string(),
    candidates: z.array(z.string()),
    hits: z.array(TiebreakerHitSchema),
  })
  .strict();

export const NotesSchema = z.object({ notes: z.string().max(4096) }).strict();

export const NotesPutRequestSchema = z
  .object({ notes: z.string().max(4096) })
  .strict();

export const StatsSchema = z
  .object({
    by_genre: z.record(z.string(), z.number().int()),
    by_decade: z.record(z.string(), z.number().int()),
    by_publisher: z.record(z.string(), z.number().int()),
    by_driver_status: z.record(z.string(), z.number().int()),
    total_bytes: z.number().int(),
  })
  .strict();

// === Overrides + sessions ==================================================
export const OverridesViewSchema = z
  .object({
    entries: z.record(z.string(), z.string()),
    warnings: z.array(z.string()),
    unusable: z.array(z.string()),
  })
  .strict();

export const OverridePostRequestSchema = z
  .object({ parent: z.string(), winner: z.string() })
  .strict();

export const SessionsListingSchema = z
  .object({
    active: z.string().nullable(),
    sessions: z.record(z.string(), SessionSchema),
  })
  .strict();

export const SessionUpsertRequestSchema = z
  .object({ name: z.string(), session: SessionSchema })
  .strict();

// === P14 — per-game review state ===========================================
export const ReviewStateValueSchema = z.enum([
  "reviewed",
  "skipped",
  "needs-decision",
]);

export const StateViewSchema = z
  .object({ entries: z.record(z.string(), ReviewStateValueSchema) })
  .strict();

export const StatePostRequestSchema = z
  .object({ short_name: z.string(), state: ReviewStateValueSchema })
  .strict();

// === Snapshots / export-import =============================================
export const SnapshotSchema = z
  .object({
    id: z.string(),
    ts: zDateTime,
    files: z.array(z.string()),
  })
  .strict();

export const SnapshotsListingSchema = z
  .object({ items: z.array(SnapshotSchema) })
  .strict();

export const ConfigExportBundleSchema = z
  .object({
    config: z.record(z.string(), z.unknown()),
    overrides: z.record(z.string(), z.unknown()),
    sessions: z.record(z.string(), z.unknown()),
    notes: z.record(z.string(), z.string()),
    // mame-curator-1146: absent when the user has chosen no picture. The server
    // takes null for either too, so a file holding it is not refused here.
    pictures: z.record(z.string(), z.unknown()).nullish(),
    // mame-curator-1292: absent when the user has imported no theme.
    themes: z.record(z.string(), z.unknown()).nullish(),
  })
  .strict();

// === Copy job ==============================================================
export const CopyJobRequestSchema = z
  .object({
    selected_names: z.array(z.string()),
    conflict_strategy: ConflictStrategySchema,
    append_decisions: z.record(z.string(), AppendDecisionSchema),
  })
  .strict();

export const DryRunReportSchema = z
  .object({
    counts: z.record(z.string(), z.number().int()),
    summary: z.record(z.string(), z.unknown()),
  })
  .strict();

export const JobAcceptedSchema = z.object({ job_id: z.string() }).strict();

export const JobStateSchema = z.enum([
  "running",
  "paused",
  "terminating",
  "finished",
  "aborted",
]);

export const JobStatusSchema = z
  .object({
    job_id: z.string(),
    state: JobStateSchema,
    started_at: zDateTime,
    files_done: z.number().int(),
    files_total: z.number().int(),
    bytes_done: z.number().int(),
    bytes_total: z.number().int(),
  })
  .strict();

export const JobEventNameSchema = z.enum([
  "job_started",
  "file_started",
  "file_progress",
  "file_finished",
  "paused",
  "resumed",
  "bios_warning",
  "job_finished",
  "job_aborted",
]);

export const JobEventSchema = z
  .object({
    event: JobEventNameSchema,
    payload: z.record(z.string(), z.unknown()),
    ts: zDateTime,
  })
  .strict();

export const CopyAbortRequestSchema = z
  .object({ recycle_partial: z.boolean() })
  .strict();

export const HistoryItemSchema = z
  .object({
    job_id: z.string(),
    started_at: zDateTime,
    finished_at: zDateTime,
    status: CopyReportStatusSchema,
    succeeded: z.number().int(),
    failed: z.number().int(),
    bytes_copied: z.number().int(),
  })
  .strict();

export const HistoryListingSchema = z
  .object({
    items: z.array(HistoryItemSchema),
    page: z.number().int(),
    page_size: z.number().int(),
    total: z.number().int(),
  })
  .strict();

// === Activity ==============================================================
export const CopyNameSchema = z
  .object({
    short_name: z.string(),
    role: z.enum(["winner", "bios"]),
    status: z.enum([
      "SUCCEEDED",
      "SKIPPED_IDEMPOTENT",
      "SKIPPED_MISSING_SOURCE",
      "SKIPPED_EXISTING_VERSION",
      "FAILED",
    ]),
    error: z.string().nullable(),
  })
  .strict();

export const CopyNamesSchema = z
  .object({
    skipped: z.array(CopyNameSchema),
    failed: z.array(CopyNameSchema),
  })
  .strict();

export const ActivityPageSchema = z
  .object({
    items: z.array(z.record(z.string(), z.unknown())),
    page: z.number().int(),
    page_size: z.number().int(),
    total: z.number().int(),
  })
  .strict();

// === Filesystem ============================================================
export const FsEntrySchema = z
  .object({
    name: z.string(),
    path: z.string(),
    is_dir: z.boolean(),
    hidden: z.boolean(),
    size: z.number().int().nullable(),
    mtime: zDateTime,
  })
  .strict();

export const FsListingSchema = z
  .object({
    path: z.string(),
    entries: z.array(FsEntrySchema),
    parent: z.string().nullable(),
    truncated: z.boolean().optional(),
  })
  .strict();

export const FsPathSchema = z.object({ path: z.string() }).strict();

export const FsAllowedRootSchema = z
  .object({
    id: z.string(),
    path: z.string(),
    source: z.enum(["config", "granted"]),
  })
  .strict();

export const FsAllowedRootsSchema = z
  .object({
    roots: z.array(FsAllowedRootSchema),
    // mame-curator-1175: the server always sends it; older test doubles do not.
    missing: z.array(FsAllowedRootSchema).default([]),
  })
  .strict();

export const FsDriveRootsSchema = z
  .object({ roots: z.array(z.string()) })
  .strict();

export const FsGrantRootRequestSchema = z.object({ path: z.string() }).strict();

export const FsMakeFolderRequestSchema = z
  .object({ parent: z.string(), name: z.string() })
  .strict();

// === Setup / updates stubs =================================================
export const SetupPathStatusSchema = z
  .object({
    path: z.string(),
    exists: z.boolean(),
    readable: z.boolean(),
    writable: z.boolean(),
    dat_parses: z.boolean().nullable(),
  })
  .strict();

export const SetupPathsSchema = z
  .object({
    source_roms: SetupPathStatusSchema,
    source_dat: SetupPathStatusSchema,
    dest_roms: SetupPathStatusSchema,
  })
  .strict();

export const SetupReferenceStatusSchema = z
  .object({ path: z.string(), exists: z.boolean(), loaded: z.boolean() })
  .strict();

export const SetupReferenceFilesSchema = z
  .object({
    catver: SetupReferenceStatusSchema,
    languages: SetupReferenceStatusSchema,
    bestgames: SetupReferenceStatusSchema,
    mature: SetupReferenceStatusSchema,
    series: SetupReferenceStatusSchema,
    listxml: SetupReferenceStatusSchema,
  })
  .strict();

export const DatCheckSchema = z
  .object({ path: z.string(), parses: z.boolean() })
  .strict();

export const SetupCheckSchema = z
  .object({
    config_present: z.boolean(),
    paths: SetupPathsSchema,
    reference_files: SetupReferenceFilesSchema,
    cloneof_map_size: z.number().int().nonnegative(),
    listxml_build: z.string().nullable().default(null),
    retroarch_configured: z.boolean(),
    setup_required: z.boolean(),
    app_version: z.string(),
  })
  .strict();

export const AppUpdateInfoSchema = z
  .object({
    current_version: z.string(),
    latest_version: z.string().nullable(),
    update_available: z.boolean(),
    install_kind: z.enum(["git", "bundle", "package"]),
    can_apply: z.boolean(),
    notes_html: z.string().nullable(),
    release_url: z.string().nullable(),
    check_error: z.string().nullable(),
    restart_pending: z.boolean(),
    rollback_available: z.boolean(),
  })
  .strict();

export const IniPreviewSchema = z
  .object({
    changed_files: z.array(z.string()),
    failed: z.array(z.tuple([z.string(), z.string()])),
    winners_added: z.array(z.string()),
    winners_removed: z.array(z.string()),
  })
  .strict();

export const UpdateApplyResultSchema = z
  .object({
    install_kind: z.enum(["git", "bundle"]),
    from_version: z.string(),
    to_version: z.string(),
    rolled_back: z.boolean(),
    sync_failed: z.boolean(),
    restart_required: z.boolean(),
    snapshot_id: z.string().nullable(),
    downloaded_path: z.string().nullable(),
    output: z.string().nullable(),
  })
  .strict();

export const UpdatesCheckSchema = z
  .object({ app: AppUpdateInfoSchema, ini: z.array(z.unknown()) })
  .strict();

// === Help ==================================================================
export const HelpTopicSchema = z
  .object({ slug: z.string(), title: z.string() })
  .strict();

export const HelpIndexSchema = z
  .object({ topics: z.array(HelpTopicSchema) })
  .strict();

export const HelpContentSchema = z
  .object({ slug: z.string(), title: z.string(), html: z.string() })
  .strict();
