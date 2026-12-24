/**
 * Runtime checks for the setup check, updates and Help.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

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

export const HelpTopicSchema = z
  .object({ slug: z.string(), title: z.string() })
  .strict();

export const HelpIndexSchema = z
  .object({ topics: z.array(HelpTopicSchema) })
  .strict();

export const HelpContentSchema = z
  .object({ slug: z.string(), title: z.string(), html: z.string() })
  .strict();
