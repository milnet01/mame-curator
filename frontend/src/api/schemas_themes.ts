/**
 * Runtime checks for the built-in and the imported themes.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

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
