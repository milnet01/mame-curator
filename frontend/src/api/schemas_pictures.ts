/**
 * Runtime checks for pictures, their sources and the Wikipedia text.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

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

export const PictureChoiceViewSchema = z
  .object({
    short_name: z.string(),
    chosen: PictureChoiceSchema.nullable(),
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
