/**
 * API types for games, their versions, notes and review state, and the Library's totals.
 * `types.ts` says how they are kept true.
 */
import type { PictureChoice } from "./types_pictures";

export type DriverStatus = "good" | "imperfect" | "preliminary";

export interface Rom {
  name: string;
  size: number | null;
  crc: string | null;
  sha1: string | null;
}

export interface BiosSet {
  name: string;
  description: string | null;
  default: boolean;
}

export interface Machine {
  name: string;
  description: string;
  year: number | null;
  manufacturer_raw: string | null;
  publisher: string | null;
  developer: string | null;
  cloneof: string | null;
  romof: string | null;
  is_bios: boolean;
  is_device: boolean;
  is_mechanical: boolean;
  runnable: boolean;
  roms: Rom[];
  biossets: BiosSet[];
  driver_status: DriverStatus | null;
  sample_of: string | null;
}

export interface TiebreakerHit {
  name: string;
  detail: string;
}

export type Badge =
  "contested" | "overridden" | "chd_missing" | "bios_missing" | "has_notes";

export interface GameCard {
  short_name: string;
  description: string;
  year: number | null;
  manufacturer: string | null;
  publisher: string | null;
  developer: string | null;
  badges: Badge[];
  picture: PictureChoice | null;
}

export interface GamesPage {
  items: GameCard[];
  page: number;
  page_size: number;
  total: number;
  total_bytes: number;
}

export interface ValidateRequest {
  short_names: string[];
}

export interface ValidateResponse {
  existing: string[];
  missing: string[];
  total_bytes: number;
}

export interface GameDetail {
  short_name: string;
  machine: Machine;
  category: string | null;
  languages: string[];
  bestgames_tier: string | null;
  mature: boolean;
  chd_required: boolean;
  badges: Badge[];
  override: string | null;
  parent: string;
}

export interface Alternatives {
  /** The family's real parent: an override's key, whichever version is on show. */
  parent: string;
  items: GameCard[];
  /** The family's current pick, a saved choice included; null when none shows. */
  in_use: string | null;
}

/** FP17: facets for FiltersSidebar dropdowns. ``letters`` uses ``'#'`` for digit-prefixed games. */
export interface LibraryFacets {
  genres: string[];
  publishers: string[];
  developers: string[];
  letters: string[];
}

/** mame-curator-1217: one language languages.ini names, and its game count. */
export interface LanguageChoice {
  name: string;
  games: number;
}

/** mame-curator-1217: GET /api/languages, most games first. */
export interface LanguageChoices {
  languages: LanguageChoice[];
}

/** FP19: outcome of POST /api/games/{name}/launch. */
export interface LaunchResponse {
  pid: number;
  rom_path: string;
  argv: string[];
}

export interface Explanation {
  short_name: string;
  parent: string;
  candidates: string[];
  hits: TiebreakerHit[];
}

export interface Notes {
  notes: string;
}

export interface NotesPutRequest {
  notes: string;
}

export interface Stats {
  by_genre: Record<string, number>;
  by_decade: Record<string, number>;
  by_publisher: Record<string, number>;
  by_driver_status: Record<string, number>;
  total_bytes: number;
}

export interface OverridesView {
  entries: Record<string, string>;
  warnings: string[];
  /** mame-curator-1189: the saved choices the warnings are about, by key. */
  unusable: string[];
}

export interface OverridePostRequest {
  parent: string;
  winner: string;
}

export type ReviewStateValue = "reviewed" | "skipped" | "needs-decision";

/** Query-param values for ?review_state=; adds two sentinels. */
export type ReviewStateFilter =
  "all" | "pending" | "reviewed" | "skipped" | "needs-decision";

export interface StateView {
  entries: Record<string, ReviewStateValue>;
}

export interface StatePostRequest {
  short_name: string;
  state: ReviewStateValue;
}

/**
 * Frontend-only badge kind for the review-state badges (mirror of the
 * three storage values). Distinct from `Badge`, whose values the backend
 * emits; review-state badges are rendered from the locally cached
 * `StateView`. The type-sync gate (`tools/check_api_types_sync.py`) checks
 * interface field NAMES only, so the value lists in `type` unions and
 * `z.enum`s are not checked against the server: keep `Badge` and its
 * schema in step with `api/schemas_games.py` by hand (mame-curator-1251
 * RR-07-1). `schemaParity.ts` checks each union against its schema.
 */
export type ReviewBadgeKind = "reviewed" | "skipped" | "needs-decision";
