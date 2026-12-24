/**
 * Runtime checks for the settings, their snapshots and the backup file.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

import { ThemeNameSchema } from "./schemas_themes";
import { zDateTime } from "./schemas_datetime";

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
