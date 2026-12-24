import { z } from "zod";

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
export const zDateTime = z.iso
  .datetime({ offset: true, local: true })
  .transform((text) => (/(Z|[+-]\d{2}:\d{2})$/.test(text) ? text : `${text}Z`))
  .pipe(z.coerce.date());
