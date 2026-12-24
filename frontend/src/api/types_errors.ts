/**
 * API types for the error envelope.
 * `types.ts` says how they are kept true.
 */

export interface FieldError {
  loc: string;
  msg: string;
  type: string;
}

export interface ApiErrorBody {
  detail: string;
  code: string;
  fields: FieldError[];
}
