/**
 * Runtime checks for games, their versions, notes and review state, and the Library's totals.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

import { PictureChoiceSchema } from "./schemas_pictures";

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

export const TiebreakerHitSchema = z
  .object({ name: z.string(), detail: z.string() })
  .strict();

export const BadgeSchema = z.enum([
  "contested",
  "overridden",
  "chd_missing",
  "bios_missing",
  "has_notes",
]);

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

/** The server's NOTE_MAX_CHARS, counted in characters (code points). */
export const NOTE_MAX_CHARS = 4096;

export const NotesSchema = z
  .object({ notes: z.string().max(NOTE_MAX_CHARS) })
  .strict();

export const NotesPutRequestSchema = z
  .object({ notes: z.string().max(NOTE_MAX_CHARS) })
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
