/**
 * Zod runtime validators for the API contract surface.
 *
 * `client.ts` validates every response at runtime via these schemas,
 * mirroring Pydantic's `extra="forbid"` (we use `.strict()`). They live in
 * the `schemas_*.ts` files, one for each part of the API; the matching
 * `types_*.ts` files hold the TypeScript types.
 *
 * Call sites should keep importing from `@/api/types`, which re-exports
 * everything here.
 */
export * from "./schemas_errors";
export * from "./schemas_games";
export * from "./schemas_sessions";
export * from "./schemas_copy";
export * from "./schemas_config";
export * from "./schemas_pictures";
export * from "./schemas_themes";
export * from "./schemas_fs";
export * from "./schemas_setup";
