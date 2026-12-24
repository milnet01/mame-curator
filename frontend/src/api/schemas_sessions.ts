/**
 * Runtime checks for saved sessions.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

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

export const SessionsListingSchema = z
  .object({
    active: z.string().nullable(),
    sessions: z.record(z.string(), SessionSchema),
  })
  .strict();

export const SessionUpsertRequestSchema = z
  .object({ name: z.string(), session: SessionSchema })
  .strict();
