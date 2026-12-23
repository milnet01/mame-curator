/**
 * mame-curator-1294 — catver names a game's type and its kind together, as
 * "Shooter / Flying Vertical". The guide asks for the type, then the kind.
 * The server takes either as a `genre`; a type alone finds all its kinds.
 */
const SEPARATOR = " / ";

/** Types of machine that are not games to play, listed after those that are. */
const NOT_GAMES = new Set([
  "Calculator",
  "Computer",
  "Electromechanical",
  "Game Console",
  "Game Console/Computer",
  "Music Player",
  "Musical Instrument",
  "Musical Instrument Accessory",
  "Radio",
  "Slot Machine",
  "System",
  "Utilities",
  "Watch",
]);

const mainOf = (genre: string) => genre.split(SEPARATOR)[0]!;

/** Each main type once, in the order given. */
export function mainTypes(genres: readonly string[]): {
  games: string[];
  others: string[];
} {
  const types = [...new Set(genres.map(mainOf))];
  return {
    games: types.filter((type) => !NOT_GAMES.has(type)),
    others: types.filter((type) => NOT_GAMES.has(type)),
  };
}

/** The kinds of one main type, each with the genre that finds only it. */
export function kindsOf(
  type: string,
  genres: readonly string[],
): { genre: string; label: string }[] {
  const prefix = type + SEPARATOR;
  return genres
    .filter((genre) => genre.startsWith(prefix))
    .map((genre) => ({ genre, label: genre.slice(prefix.length) }));
}

/** A session's genres as the user chose them: without the pattern that
 *  `sessionGenres` adds beside a main type. */
export function shownGenres(genres: readonly string[]): string[] {
  const added = new Set(genres.map((genre) => `${genre}${SEPARATOR}*`));
  return genres.filter((genre) => !added.has(genre));
}

/** What a session saves for the Library's genre filter: patterns the server
 *  matches whole, so a main type needs one more for its kinds. */
export function sessionGenres(genre: string | null): string[] {
  if (!genre) return [];
  return genre.includes(SEPARATOR) ? [genre] : [genre, `${genre}${SEPARATOR}*`];
}
