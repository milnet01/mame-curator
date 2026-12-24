import type { AppConfigResponse } from "@/api/types";
import { playlistAfterMove, playlistIn } from "./playlistPath";

type Paths = AppConfigResponse["paths"];

/** What the setup questions ask for, by the setting each one fills in. */
export type SetupAnswers = Pick<
  Paths,
  "source_roms" | "source_dat" | "dest_roms"
>;

/** mame-curator-1145 §4.3: a new user's save, holding all four settings. */
export function firstSetupPaths(
  paths: Paths,
  answers: SetupAnswers,
): Partial<Paths> {
  return {
    ...answers,
    // A user repairing a working setup keeps a playlist they placed.
    retroarch_playlist:
      answers.dest_roms === paths.dest_roms
        ? paths.retroarch_playlist
        : playlistIn(answers.dest_roms),
  };
}

/**
 * mame-curator-1145 §4.6: a later run's save, holding only what the user
 * changed. A playlist kept somewhere else stays there.
 */
export function changedSetupPaths(
  paths: Paths,
  answers: SetupAnswers,
): Partial<Paths> {
  const wanted: Partial<Paths> = {
    ...answers,
    retroarch_playlist: playlistAfterMove(
      paths.retroarch_playlist,
      paths.dest_roms,
      answers.dest_roms,
    ),
  };
  return Object.fromEntries(
    Object.entries(wanted).filter(
      ([key, v]) => v !== paths[key as keyof Paths],
    ),
  );
}
