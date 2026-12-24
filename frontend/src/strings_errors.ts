/**
 * Words for failures. `byCode` maps the `ApiError.code` values of
 * `mame_curator.api.errors` to friendly messages.
 */
export const errorStrings = {
  /** Friendly headline for a generic toast when no specific copy applies. */
  genericTitle: "Something went wrong",
  networkTitle: "Connection problem",
  networkBody:
    "The backend did not respond. Make sure `mame-curator serve` is running.",
  /** DS02 E1: fallback shown when the alternatives drawer's render tree throws. */
  alternativesFailed: "Alternatives unavailable",
  /** DS02 E2: fallback shown when the copy modal's render tree throws. */
  copyModalFailed: "Copy options unavailable",
  /** A path the server refused, by `FieldError.loc`. */
  rejectedPath: {
    "paths.source_roms": "Your ROM folder could not be found.",
    "paths.source_dat": "Your MAME DAT file could not be found.",
    "paths.dest_roms": "The folder to copy to could not be found.",
    "paths.retroarch_playlist":
      "The folder for your RetroArch playlist could not be found.",
    "paths.retroarch": "RetroArch could not be found, or cannot be run.",
    "paths.retroarch_core": "The RetroArch core could not be found.",
  },
  /** Map of `ApiError.code` → friendly message. Unmapped codes fall back to `detail`.
   *
   * Keys MUST exist as `code = "..."` ClassVar values in
   * `mame_curator.api.errors`, or as an `UpdateError` code the update
   * routes raise (mame-curator-1010), except the `response_*` ones,
   * which `api/client.ts` makes itself. The
   * client's `network` code is not here: `apiErrorToast.ts` words it from
   * `networkTitle` / `networkBody` (FP11 § B1: prior versions carried
   * dead codes that no backend handler issued — `parent_not_found`,
   * `winner_must_be_in_family`, `path_outside_allowed_roots` were
   * spec-aspirational). NOTE (FP33 L3): the `tools/check_error_codes_sync.py`
   * gate this comment once promised was never built — the FP11 follow-up
   * was dropped. `strings.test.ts` only verifies these keys are *reachable*
   * (via the `errors.byCode` dynamic-access allowlist), NOT that they mirror
   * the backend `ApiException.code` set. Keep this map in sync with
   * `api/errors.py` by hand until that gate lands. */
  byCode: {
    game_not_found: "No game with that short name in the loaded DAT.",
    override_not_found: "No override registered for that parent.",
    override_rejected:
      "That version could not be used, so nothing has changed. Reload the page and try again.",
    session_name_invalid:
      "Session names must start with a letter and use only letters, numbers, hyphens, and underscores.",
    session_not_found: "No session by that name.",
    fs_sandboxed:
      "The app may not use that place yet. Choose it with Browse… and allow it when asked.",
    fs_too_wide:
      "That covers the whole disk or the system's own folders, so the app will not use it. Choose the folder that holds your files instead.",
    fs_already_covered: "That path is already inside an allowed root.",
    fs_folder_exists: "Something with that name is already there.",
    fs_path_invalid: "The supplied path is not a valid directory.",
    fs_not_found: "That path does not exist.",
    fs_root_not_found: "That allowed root is no longer registered.",
    fs_config_root_not_revocable:
      "Roots from `config.yaml` cannot be revoked here — edit the config and restart.",
    job_already_running:
      "Another copy job is already running. Wait or cancel it first.",
    job_not_found:
      "No active copy job — it may have finished or never started.",
    copy_report_corrupt:
      "The copy report on disk is unreadable. Check disk integrity.",
    activity_unreadable:
      "Your activity log could not be read. Check that you can open the file activity.jsonl in the app's data folder, then try again.",
    playlist_conflict_cancelled:
      "A playlist already exists at the destination — choose APPEND or OVERWRITE to continue.",
    playlist_unreadable:
      "The existing playlist is in an old format or damaged, so nothing was copied and it was left as it is. Move or rename that file, then copy again.",
    copy_names_unknown:
      "Nothing was copied, because these are no longer in your library:",
    copy_setup_required:
      "Your game list is not loaded yet, so nothing can be copied. Finish setting up first.",
    copy_nothing_selected: "Choose at least one game to copy.",
    snapshot_not_found: "No configuration snapshot with that ID.",
    snapshot_unusable:
      "That saved copy of your settings could not be used, so it was not restored. Your current settings are unchanged. Try a different one.",
    theme_invalid: "That theme file could not be used. Nothing was changed.",
    theme_not_found: "That theme is no longer saved.",
    help_topic_not_found: "That help topic is unavailable.",
    media_kind_invalid: "That media kind is not supported.",
    media_cache_unreadable:
      "The folder that holds downloaded pictures could not be read. Nothing was deleted. Check that its drive is connected and that you are allowed to open it.",
    media_source_unknown:
      "That media source does not accept a configuration key.",
    media_upstream_not_found:
      "The requested media is not in the libretro library.",
    // FP21-J / FP22-D: typed launch_game errors lifted out of bare HTTPException.
    retroarch_not_configured:
      "RetroArch is not configured. Set paths.retroarch and paths.retroarch_core under Settings → Paths.",
    // mame-curator-1010: codes carried by `updates/app.py::UpdateError`,
    // raised by `api/routes/updates.py` and `updates_ini.py`.
    update_in_progress: "An update is already running. Wait for it to finish.",
    update_tool_missing:
      "Updating needs git and uv on this computer's PATH, and one of them is missing.",
    update_dirty_tree:
      "Files in the MAME Curator folder were changed by hand, so it will not update over them. Commit or undo those changes first.",
    update_fetch_failed:
      "Could not reach GitHub to get the update. Check the internet connection and try again.",
    update_not_fast_forward:
      "This copy has its own changes that the release does not contain, so it cannot update automatically.",
    update_merge_refused:
      "git refused the update, usually because a file in the folder is in the way. The details name it.",
    update_git_failed:
      "git could not finish a step of the update. The details show what it said.",
    update_nothing_to_roll_back: "There is no update to roll back.",
    update_head_moved:
      "This copy has changed since the update, so rolling back would throw that away. Nothing was changed.",
    update_record_failed:
      "The update could not save the way back, so it did not start. Check that the data folder can be written to.",
    update_not_available:
      "You already have the latest version, so there is nothing to update.",
    update_no_asset:
      "This release has no download for your system. Open the release page instead.",
    update_unverifiable:
      "This release gives no checksum for its download, so it cannot be verified. Open the release page instead.",
    update_download_failed: "The download failed. Try again later.",
    update_digest_mismatch:
      "The download was damaged or changed (its checksum did not match), so it was deleted.",
    update_not_supported:
      "This install cannot update itself. Open the release page instead.",
    ini_preview_missing: "Preview the INI refresh before applying it.",
    ini_parse_failed:
      "A downloaded INI file could not be read, so nothing was changed.",
    // mame-curator-1083: the cross-site guard refused a browser request.
    cross_site_blocked:
      "Blocked a request that came from another website. Open MAME Curator from its own address (http://127.0.0.1:8080 by default) and try again.",
    rom_file_not_found:
      "The ROM file is missing on disk. Run a curated Copy first so the .zip is in your destination folder.",
    validation_error:
      "The form has invalid values. Check the highlighted fields.",
    config_invalid: "The configuration is not valid.",
    response_shape_invalid:
      "The server returned an unexpected shape. Refresh and try again.",
    response_not_json: "The server response was not JSON.",
    response_unexpected_204:
      "The server sent an empty answer. Refresh and try again.",
    internal: "The backend hit an unexpected error.",
  },
};
