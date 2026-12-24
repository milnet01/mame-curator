/**
 * Runtime checks for the folder picker.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

import { zDateTime } from "./schemas_datetime";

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
