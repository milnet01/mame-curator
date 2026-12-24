/**
 * Runtime checks for the error envelope.
 * `schemas.ts` says how they are used.
 */
import { z } from "zod";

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
