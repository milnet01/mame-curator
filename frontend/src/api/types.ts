/**
 * Hand-mirrored API types from `mame_curator.api.schemas`.
 *
 * The `interface` declarations live in the `types_*.ts` files, one for each
 * part of the API. `tools/check_api_types_sync.py` (the CI gate) reads this
 * file and every one of those, and compares their fields with the Pydantic
 * side. A name two of them declare fails `tsc`. The zod runtime validators are
 * in `./schemas.ts`; this file re-exports them too, so call sites import
 * `{ FooType, FooSchema }` from `@/api/types`. See
 * `docs/specs/P06-frontend-mvp.md` § "API contract surface".
 */
export * from "./types_errors";
export * from "./types_games";
export * from "./types_sessions";
export * from "./types_copy";
export * from "./types_config";
export * from "./types_pictures";
export * from "./types_themes";
export * from "./types_fs";
export * from "./types_setup";
export * from "./schemas";
