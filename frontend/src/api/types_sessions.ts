/**
 * API types for saved sessions.
 * `types.ts` says how they are kept true.
 */

export interface Session {
  include_genres: string[];
  include_publishers: string[];
  include_developers: string[];
  include_year_range: [number | null, number | null] | null;
}

export interface SessionsListing {
  active: string | null;
  sessions: Record<string, Session>;
}

export interface SessionUpsertRequest {
  name: string;
  session: Session;
}
