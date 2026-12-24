import { z } from "zod";

/** The part of a `job_finished` or `job_aborted` payload that says what the
 *  copy reported: the first warnings, and how many there are in all. Not
 *  strict, because the payload holds other keys. Apart from the `types*.ts` files,
 *  which mirror the server's models: it has none for a payload. */
export const JobEndWarningsSchema = z.object({
  warnings: z.array(z.string()),
  warnings_total: z.number().int(),
});

export type JobEndWarnings = z.infer<typeof JobEndWarningsSchema>;
