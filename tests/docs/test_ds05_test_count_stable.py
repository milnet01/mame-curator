"""DS05 — test-declaration count regression-lock for the seam splits.

State-pin test: counts top-level test declarations (`def test_…` in
pytest, `it(` in vitest) across the project's test trees and pins
the totals. DS05's seam splits move tests across files but never
delete them. Only files the test runners collect are counted, so a test
lost to a filename the runner skips fires this test.

The count is by **declaration**, not by collection (parametrize
expansions count once). Cluster A/B/C splits should leave both
counts unchanged: moving an `it(...)` from `SettingsPage.test.tsx`
to `SettingsPage_render.test.tsx` is +0 net.

Bump the pinned values explicitly in the same commit as any
intentional test addition or removal. The pin is the audit trail.
"""

from __future__ import annotations

import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

# Pinned counts at DS05 Step 3 (pre-impl). Step 4's seam splits MUST
# preserve both numbers. Step 4 commits that touch test counts MUST
# bump these pins in the same commit, with a journal-cited reason.
#
# Bumped 2026-05-16 (DS03 Cluster D): +3 pytest declarations for the
# two new docs-tests landing in this commit (test_dep_pin_coupling +
# test_no_pre_release_pins). 504 → 507.
# Bumped 2026-05-17 (P14 chunk 1): +8 pytest declarations for the new
# tests/filter/test_review_state.py (6 spec-listed tests + 2
# coverage-gate tests to hit the filter/ ≥ 95% bar). 507 → 515.
# Bumped 2026-05-17 (P14 chunk 2): +1 pytest declaration for
# test_review_state_event_round_trip (ActivityEvent tagged-union
# extension). 515 → 516.
# Bumped 2026-05-17 (P14 chunk 3): +2 pytest declarations for the new
# tests/api/test_state.py (replace_world passive-swap + omit-default
# pass-through; INV-4). 516 → 518.
# Bumped 2026-05-17 (P14 chunk 4): +11 pytest declarations for the new
# tests/api/test_state_routes.py (POST happy + write effects,
# POST/DELETE error paths, GET, INV-5/8/13). 518 → 529.
# Bumped 2026-05-17 (P14 chunk 5): +5 pytest declarations for the
# per-request review_state filter on GET /api/games (INV-10 + stage
# composition). 529 → 534.
# Bumped 2026-05-17 (P14 chunk 6): +1 pytest declaration for the
# INV-12 frontend/backend pending-predicate parity contract test.
# 534 → 535.
# Bumped 2026-05-17 (P10 chunk 1 foundations): +5 pytest declarations
# split across `tests/media/test_rate_limit.py` (4 — burst-cap, refill,
# capacity-cap, error-hierarchy) and `tests/media/test_cache_text.py`
# (extra 1 not counted by the count regex since most are async and
# import-side; the net +5 reflects the 4 rate-limit `def test_*`
# declarations + 1 cache-text `def test_default_text_max_bytes_*`).
# 535 → 540.
# Bumped 2026-05-17 (P10 chunk 2 LibretroSource refactor): +4 pytest
# declarations in `tests/media/test_sources.py` — 4 sync (`url_for`
# three kinds / `disabled_reason` default / Protocol compliance via
# isinstance / ClassVars pin); the 5th test (`test_libretro_source_prepare_is_noop`)
# is async (`async def`) and so doesn't match the `^def test_` regex.
# 540 → 544.
# Bumped 2026-05-18 (test-audit fold-in): regex now also matches
# `async def test_…` declarations so silently-dropped async tests
# trigger the guard (37 async tests previously uncounted). One
# regression-pin test (`test_b6_no_op_patch_preserves_filter_result`
# in test_fp09_fixes.py) was deleted as a byte-for-byte duplicate of
# `test_filter_recompute_idempotent_under_no_op_patch` in
# test_routes_config.py — see commit body for the rationale.
# Net: 544 - 1 (delete) + 37 (newly counted async tests) = 580.
# Bumped 2026-05-18 (P10 chunk 3a): +9 declarations in
# tests/updates/test_snaps.py covering discovery, download, extraction,
# disk-space gate, force/no-force overwrite, url override, non-PNG skip,
# and the PACK_URL_PATTERN regression-lock. 580 → 589.
# Bumped 2026-05-18 (P10 chunk 3b): +10 declarations in
# tests/media/test_sources.py covering ProgettoSnapsSource — name/kinds/
# protocol-conformance, file:// URL on hit, None on miss, non-snap kinds
# rejected, disabled_reason on empty-dir + absent-dir, per-instance
# existence cache, no-op prepare. 589 → 599.
# Bumped 2026-05-18 (P10 chunks 4 + 5 bundle): +15 declarations in
# tests/media/test_sources.py — ArcadeDBSource (7: classvars, url-before-
# prepare, happy-path populate, empty-release negative-cache, rate-limit
# raises, parse-before-trust unlinks cache slot, protocol conformance),
# WikipediaImageSource (7: classvars, boxart-only, url-before-prepare,
# parens canonicalisation, happy-path thumbnail, rate-limit raises,
# protocol conformance), and one _build_user_agent helper test. 599 → 614.
# Bumped 2026-05-18 (FP31 test-audit fold-in): net -3 declarations.
#   • -1 `test_parse_command_unknown_path_returns_nonzero` (duplicate of
#     test_runtime_error_returns_exit_code_1_not_2 — chunk c-008 MED).
#   • -1 `test_package_imports` (tautology — chunk c-009 LOW).
#   • -2 `test_missing_file_raises` + `test_malformed_xml_raises` standalones
#     in test_listxml_cloneof.py (now covered by parametrized parent — chunk
#     c-009 MED). Note: test_listxml.py also lost 2 standalones but gained
#     2 parametrized siblings, so net is 0 in that file.
#   • +1 `test_year_none_survives_year_range_filter` (FP31 year=None coverage
#     gap — chunk c-006 LOW).
# 614 → 611.
# Bumped 2026-06-10 (test-audit 2026-05-20 fold-in, mame-curator-1065/1066):
# net -3 declarations from two refactor-only consolidations (no coverage lost,
# both SUT paths still exercised via parametrize):
#   • -1 `test_refresh_snaps_refuses_overwrite_without_force` +
#     `test_refresh_snaps_force_overwrites_existing_files` merged into the
#     parametrized `test_refresh_snaps_overwrite_honours_force` (1066 b / 1065 g).
#   • -2 `test_route_r22/r23/r24_shape_*` merged into the parametrized
#     `test_route_r22_r24_action_job_not_found` (1066 a).
# 611 → 608.
# Bumped 2026-06-10 (test-audit 2026-05-20 coverage fold-in,
# mame-curator-1067): +2 declarations (each counts once; parametrize
# expansions don't add to the regex count):
#   • +1 `test_togglable_drop_flags_false_keeps_them` in test_drops.py —
#     flag-disabled `=False` "keeps them" locks for the four remaining
#     togglable predicates (drop_mature / drop_preliminary_emulation /
#     drop_chd_required / drop_japanese_only_text). 1067 a.
#   • +1 `test_refresh_snaps_rejects_zip_path_traversal` in test_snaps.py —
#     explicit zip-slip assertion (`../evil.png` skipped, nothing escapes). 1067 b.
# 608 → 610.
# Bumped 2026-06-30 (FP31 follow-up bundle, mame-curator-1053): +3
# declarations from new coverage:
#   • +2 in tests/copy/test_activity.py — `test_details_map_covers_every_event_type`
#     (guard) + `test_every_event_type_round_trips` (parametrized breadth over
#     all 10 ActivityEventType variants; parametrize counts once).
#   • +1 in tests/api/test_routes_media.py —
#     `test_proxy_route_transport_error_maps_to_502` (httpx transport-error
#     branch, previously uncovered).
# (test_routes_copy.py's vacuous L10 test was rewritten in place — +0.)
# 610 → 613.
# Bumped 2026-07-01 (P10 chunk 6 — MobyGames key-handling): +15
# declarations in the new tests/media/test_sources_mobygames.py
# (classvars, key resolution via env/0600-dotfile, wrong-mode rejection,
# one-time WARNING, 401/403 disable, 429/404 auth branches, key redaction,
# rate-limit short-circuit, boxart-only + deferred-cover contract,
# already-disabled-flag construction, Protocol conformance). 613 → 628.
# Bumped 2026-07-02 (FP32 — P10 closing-review fold-in): +6 declarations
# for the closing-review regressions:
#   • +1 arcadeDB non-object-JSON parse-before-trust (test_sources_arcadedb.py, H1)
#   • +1 wikipediaImage non-object-JSON parse-before-trust (test_sources_wikipedia.py, H1)
#   • +1 wikipedia-extract non-object-JSON → None + unlink (test_wikipedia.py, H1)
#   • +1 progettoSnaps FILE snap_dir self-disables (test_sources_progettosnaps.py, M1)
#   • +1 TokenBucket advances _last on backward clock step (test_rate_limit.py, LOW)
#   • +1 resolve_image file:// short-circuit ignores a directory (test_resolve.py, LOW)
# 671 → 677.
# Bumped 2026-07-02 (FP33 — P10 second closing-review fold-in): +8 declarations:
#   • +1 resolve_image drops a file:// URL from a non-local source (test_resolve.py, H1 LFI)
#   • +2 arcadeDB survives nested shape drift + ignores non-string URL fields
#     (test_sources_arcadedb.py, H2)
#   • +1 wikipediaImage survives a non-dict thumbnail (test_sources_wikipedia.py, H2)
#   • +1 wikipedia-extract survives a non-dict content_urls.desktop (test_wikipedia.py, H2)
#   • +1 progettoSnaps self-disables on an unreadable dir (test_sources_progettosnaps.py, M1)
#   • +2 secret route strips surrounding whitespace + rejects whitespace-only
#     (test_routes_media_sources.py, L4)
# 677 → 685.
# Bumped 2026-07-02 (FP34 — P10 third closing-review fold-in): +1 declaration —
# MobyGamesSource self-disables on a non-UTF-8 / unreadable key file rather than
# crashing build_registry (test_sources_mobygames.py, M1). 685 → 686.
# Bumped 2026-07-03 (mame-curator-1081 — media.snaps_dir binding): +5 declarations:
#   • +4 tests/cli/test_cli_refresh_snaps.py — refresh-snaps --dest resolution
#     (config default / explicit override / missing-config fallback / broken-config).
#   • +1 tests/api/test_routes_media_sources.py — progettoSnaps reads the
#     configured snaps_dir/snap, not the fixed default.
# 686 → 691.
# Bumped 2026-08-03 (mame-curator-1088 — $PORT contract): +15 declarations:
#   • +9 tests/cli/test_serve_port_env.py — the four contract cases at the
#     Python layer, flag precedence, and the bypass path reaching uvicorn.
#   • +6 tests/tools/test_run_sh_port.py — the same four cases at the shell
#     layer, run against a stub `uv` that records the exec'd argv.
# 691 → 706.
# Bumped 2026-08-03 (mame-curator-1088 follow-up — cold-eyes + CI fixes):
# +3 declarations:
#   • +1 tests/cli/test_serve_port_env.py — a `$PORT` containing rich markup
#     is still named verbatim in the error.
#   • +2 tests/docs/test_posix_only_tests_skip_on_win32.py — shell-driving
#     test modules must carry a win32 skip, plus the self-check that the
#     scan still matches something.
# 706 → 709.
# Bumped 2026-08-04 (mame-curator-1090 + 1091 — serve host/port/browser
# resolution): +33 declarations:
#   • +22 tests/cli/test_serve_config_layer.py — the `config.yaml` layer:
#     precedence (including the two 8080-vs-9000 inversion regressions),
#     host resolution, the four ways reading `server:` can fail, the
#     `OverflowError` bind catch, and the rich-markup escape sweep.
#   • +11 tests/cli/test_serve_browser.py — `_is_wildcard`, the four
#     non-open outcomes and their log lines, and the poller opening once
#     the port accepts.
#   • +0 tests/tools/test_run_sh_port.py — net zero: the two absent/empty
#     exec cases merged into one parametrised declaration, and the freed
#     slot went to "`$PORT` absent announces no URL".
# 709 → 742.
# Bumped 2026-08-04 (mame-curator-1095 step 1 — per-user config location):
# +10 declarations, all tests/cli/test_config_location.py — the three
# resolution layers, the starter config and its data directories, the
# never-overwrite rule, and the three `_cmd_serve` first-run cases
# (creates-and-starts, explicit-typo-still-exits-1, $PORT-before-any-
# config-I/O).
# 742 → 752.
# Bumped 2026-08-04 (mame-curator-1095 step 3 — frozen-bundle resource
# paths): +2 declarations, both tests/test_resources.py — `bundle_root()`
# under a monkeypatched `sys._MEIPASS`, and its source-tree branch.
# 752 → 754.
# Bumped 2026-08-04 (mame-curator-1095 step 4 — degraded start on an
# unreadable DAT): +3 declarations, all tests/api/test_setup_mode.py —
# the missing-DAT and malformed-DAT degrades (INV-7 / INV-8) plus the
# `replace_world` pass-through that keeps setup mode across a world swap.
# 754 → 757.
# Bumped 2026-08-04 (mame-curator-1095 step 5 — the setup-mode save path):
# +2 declarations in tests/api/test_setup_mode.py — a PATCH persists while
# only `source_dat` is missing (INV-9), and correcting the DAT path asks
# for a restart (INV-10).
# 757 → 759.
# Bumped 2026-09-26 (mame-curator-1098 — catver [VerAdded] overwrote
# categories): +1 declaration in tests/parser/test_ini.py —
# test_parse_catver_ignores_veradded_section.
# 759 → 760.
# Bumped 2026-09-26 (mame-curator-1103 — copy progress counter regression
# tests, B1+B2, defects still live): +2 declarations:
#   • +1 tests/api/test_mame_curator_1103_files_done.py —
#     test_file_finished_payload_carries_running_files_done_count
#     (ProgressSynthesizer's file_finished payload must carry a running
#     files_done count).
#   • +1 tests/copy/test_runner.py —
#     test_copy_missing_source_still_invokes_on_progress (a
#     SKIPPED_MISSING_SOURCE winner must still drive on_progress once,
#     done == total).
# 760 → 762.
# Bumped 2026-09-26 (mame-curator-1109 — BIOS resolver copied biossets/clone
# parents as BIOS romsets, defect still live): +8 declarations:
#   • +4 tests/copy/test_bios.py —
#     test_parse_listxml_bios_chain_records_is_bios (is_bios parsed from
#     isbios="yes"), test_resolve_bios_chain_clone_reaches_bios_through_non_bios_parent
#     (kof94a → {neogeo} through a non-BIOS parent),
#     test_resolve_bios_chain_clone_with_non_bios_parent_and_no_bios_is_empty
#     (a clone whose chain never reaches a BIOS resolves to ∅),
#     test_resolve_bios_chain_biossets_never_in_returned_set (biosset option
#     names never appear in the resolved set).
#   • +4 tests/api/test_bios_badge_polarity.py — BIOS_MISSING badge true
#     positive / absent-when-no-dependency / false-positive regression, and
#     only_bios_missing keeps exactly the badged games (polarity).
# 762 → 770.
# Bumped 2026-09-26 (mame-curator-1105 — data-dir path anchoring): +3
# pytest declarations in tests/api/test_data_dir_path_anchoring.py
# (activity log, recycle bin and MobyGames key under world.data_dir, not
# the process cwd). 770 → 773.
# Bumped 2026-09-26 (mame-curator-1111 — late status subscriber): +1
# pytest declaration in tests/api/test_mame_curator_1111_status_after_finish.py.
# 773 → 774.
# Bumped 2026-09-26 (mame-curator-1089 — run.bat PORT forwarding): +3
# pytest declarations in tests/tools/test_run_bat_port.py (Windows-only;
# skipped elsewhere but counted by declaration). 774 → 777.
# Bumped 2026-09-26 (mame-curator-1063 — shipped help pages): +1 pytest
# declaration in tests/api/test_routes_help.py. 777 → 778.
# Bumped 2026-09-26 (no-telemetry gate): +2 pytest declarations in
# tests/docs/test_no_telemetry.py. 778 → 780.
# Bumped 2026-09-26 (mame-curator-1112 — setup closed stdin): +1 pytest
# declaration in tests/cli/test_cli_setup.py. 780 → 781.
# Bumped 2026-09-27 (mame-curator-1104 — playlist path honoured): +5 pytest
# declarations in tests/{copy,api}/test_mame_curator_1104_playlist_path.py.
# 781 → 786.
# Bumped 2026-09-27 (mame-curator-1099 — driver status from listxml): +4
# pytest declarations in tests/{parser,api,filter}/test_mame_curator_1099_*.py.
# 786 → 790.
# Bumped 2026-09-28 (mame-curator-1106 — dev dependency group): +1 pytest
# declaration in tests/docs/test_dev_dependency_group.py. 790 → 791.
# Bumped 2026-09-28 (mame-curator-1118 — one listxml pass): +2 pytest
# declarations in tests/parser/test_mame_curator_1118_single_pass.py and +1
# in tests/api/test_mame_curator_1118_listxml_once.py. 791 → 794.
# Bumped 2026-09-28 (review-code lane 03 — launchers' `uv run` installed
# dev tools): +1 pytest in tests/docs/test_dev_dependency_group.py. 794 → 795.
# Bumped 2026-09-28 (review-code lane 01 — filter read listxml before the DAT):
# +1 pytest in tests/filter/test_cli_filter.py. 795 → 796.
# Bumped 2026-09-28 (mame-curator-1120 — size-limit gate): +2 pytest in
# tests/docs/test_mame_curator_1120_size_limit.py. 796 → 798.
# Bumped 2026-09-28 (mame-curator-1083 — cross-site guard): +13 pytest in
# tests/api/test_mame_curator_1083_origin_guard.py. 798 → 811.
# Bumped 2026-09-28 (1.3.0 pre-flight — recipe missed three version
# spots): +3 pytest in tests/docs/test_version_lockstep.py. 811 → 814.
# Bumped 2026-09-28 (mame-curator-1095 step 6 — setup_required on SetupCheck):
# +2 pytest in tests/api/test_setup_mode.py. 814 → 816.
# Bumped 2026-09-28 (mame-curator-1095 step 7 — frozen stderr tee): +5 pytest
# in tests/cli/test_frozen_stderr_tee.py. 816 → 821.
# Bumped 2026-09-28 (mame-curator-1126 — ES-DE / RetroArch local art): +11
# pytest in tests/media/test_sources_local_folders.py. 821 → 832.
# Bumped 2026-09-28 (mame-curator-1095 steps 8b-8d — help dir, self-test,
# bundle default): +1 tests/api/test_routes_help.py, +4
# tests/cli/test_self_test.py, +3 tests/cli/test_bundle_default_command.py.
# 832 → 840.
# Bumped 2026-09-28 (mame-curator-1095 step 9 — datas allowlist): +2 pytest in
# tests/tools/test_release_scripts.py. 840 → 842.
# Bumped 2026-09-28 (mame-curator-1095 steps 13-14 — stage parity, bookworm
# image, size ceilings): +3 pytest in tests/tools/test_release_scripts.py.
# 842 → 845.
# Bumped 2026-09-28 (mame-curator-1129 — local mirror parity): +1 pytest in
# tests/docs/test_local_ci_mirrors_ci_yml.py. 845 → 846.
# Bumped 2026-09-28 (snapshot restore deleted uncovered files): +4 pytest in
# tests/api/test_snapshot_restore_keeps_other_files.py. 846 → 850.
# Bumped 2026-09-28 (mame-curator-1079 — MobyGames covers): +5 pytest in
# tests/media/test_sources_mobygames_covers.py, -1 retired deferred test in
# tests/media/test_sources_mobygames.py. 850 → 854.
# Bumped 2026-09-28 (mame-curator-1010 — self-update): +5 test_app_update,
# +12 test_git_update, +3 test_bundle_update, +7 test_routes_updates, +1 restore
# reloads review state; -1 retired P04 R36 stub test. 854 → 881.
# Bumped 2026-09-28 (mame-curator-1010 — INI refresh preview): +4 pytest in
# tests/api/test_routes_updates_ini.py. 881 → 885.
# Bumped 2026-09-28 (mame-curator-1010 — one-line error detail): +1 pytest in
# tests/api/test_routes_updates.py. 885 → 886.
# Bumped 2026-09-28 (mame-curator-1010 review fixes, group A): +4 in
# tests/updates/test_git_update.py, +4 in tests/api/test_routes_updates.py. 886 → 894.
# Bumped 2026-09-28 (mame-curator-1010 review fixes, group B): +4 in
# tests/api/test_routes_updates_ini.py, +1 in
# tests/api/test_snapshot_restore_keeps_other_files.py. 894 → 899.
# Bumped 2026-10-19 (mame-curator-1131 / 1135 — unknown config keys): +5 in
# tests/api/test_mame_curator_1131_unknown_config_keys.py. 899 → 904.
# Bumped 2026-10-28 (code-review fixes): +1 each in
# tests/parser/test_dat_validation.py, tests/copy/test_fp01_fixes.py,
# tests/api/test_routes_activity.py, tests/copy/test_playlist.py. 904 → 908.
# Bumped 2026-10-30 (review-code 2026-10-30 fixes): +1 in
# tests/parser/test_dat_validation.py; +3 in
# tests/copy/test_runner_recycle_guards.py; +2 in
# tests/api/test_mame_curator_1131_unknown_config_keys.py; +1 in
# tests/cli/test_serve_config_layer.py. 908 → 915.
# Bumped 2026-10-30 (mame-curator-1142): +2 in
# tests/cli/test_serve_browser.py. 915 → 917.
# Bumped 2026-10-30 (mame-curator-1152): +5 in
# tests/copy/test_mame_curator_1152_unreadable_playlist.py; +1 in
# tests/api/test_mame_curator_1152_unreadable_playlist.py. 917 → 923.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 1): +4 in
# tests/api/test_mame_curator_1144_pause_events.py. 923 → 927.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 3): +5 in
# tests/api/test_mame_curator_1144_bios_report.py. 927 → 932.
# Bumped 2026-10-30 (mame-curator-1145): +4 in tests/api/test_setup_mode.py,
# +2 in tests/tools/test_run_sh_port.py. 932 → 938.
# Bumped 2026-11-02 (mame-curator-1145 review fixes): the new
# tests/api/test_setup_save.py. 938 → 966.
# Bumped 2026-11-02 (mame-curator-1145 review, the folder picker): one odd file,
# and FsEntry.hidden. 966 → 970.
# Bumped 2026-11-02 (mame-curator-1145 review, launchers and command line;
# mame-curator-1139): tests/cli/test_cli_config_default.py,
# test_serve_startup_failure.py, tests/tools/test_launcher_text.py, and additions
# to test_run_bat_port.py, test_run_sh_port.py, test_serve_browser.py and
# test_config_location.py. 970 → 1027.
# Bumped 2026-11-02 (mame-curator-1145 review, copy and snapshot safety, with
# mame-curator-1132, 1159, 1177): test_copy_request_safety.py,
# test_snapshot_safety.py, test_jobs_replay_and_replies.py,
# test_short_name_containment.py and additions; the import-marker test goes with
# the marker. 1027 → 1068.
# Bumped 2026-11-02 (mame-curator-1145 review, library and leftovers): a config
# holding the retired video switch still loads. 1068 → 1069.
# Bumped 2026-11-02 (mame-curator-1186): test_mame_curator_1186_user_data.py
# proves tests stay out of the repo's data/ folder. 1069 → 1074.
# Bumped 2026-11-02 (mame-curator-1149): choosing a version, and old saved
# choices. 1074 → 1091.
# Bumped 2026-11-02 (CI fix): Windows refusing the recycle lock. 1091 → 1095.
# Bumped 2026-11-05 (mame-curator-1174): test_mame_curator_1174_rzip_playlist.py
# reads RetroArch's compressed playlists. 1095 → 1097.
# Bumped 2026-11-05 (mame-curator-1182): an empty copy selection is refused
# by the API and the CLI. 1097 → 1099.
# Bumped 2026-11-05 (mame-curator-1192): a refused recycle lock on the
# REPLACE_AND_RECYCLE path is a warning. 1099 → 1100.
# Bumped 2026-11-05 (mame-curator-1193): a stale lock that cannot be removed,
# and a lock held past the stale age. 1100 → 1102.
# Bumped 2026-11-05 (mame-curator-1164): job_finished counts the games it
# skipped. 1102 → 1103.
# Bumped 2026-11-05 (mame-curator-1157): a crashed copy writes its Activity
# entry and its report. 1103 → 1106.
# Bumped 2026-11-05 (mame-curator-1158): GET /api/copy/current, idle and
# paused. 1106 → 1108.
# Bumped 2026-11-05 (mame-curator-1154): the dry run counts games on the drive
# but not in the playlist. 1108 → 1115.
# Bumped 2026-11-05 (mame-curator-1197): the alternatives reply names the
# version in use. 1115 → 1117.
# Bumped 2026-11-05 (mame-curator-1153): the dry run really tests that the
# folder can be written. 1117 → 1119.
# Bumped 2026-11-05 (mame-curator-1168): a bad listxml is skipped at
# startup. 1119 → 1121.
# Bumped 2026-11-05 (mame-curator-1172): the setup check does not re-read
# an unchanged game list. 1121 → 1125.
# Bumped 2026-11-10 (mame-curator-1208): check_dat_start and
# GET /api/setup/dat-check. 1125 → 1136.
# Bumped 2026-11-10 (mame-curator-1155): a saved Grouped layout loads as
# Masonry. 1136 → 1139.
# Bumped 2026-11-10 (mame-curator-1170): the picker lists mounted drives,
# never /. 1139 → 1143.
# Bumped 2026-11-10 (mame-curator-1146): the picture listing and one
# source's picture. 1143 → 1153.
# Bumped 2026-11-10 (mame-curator-1146): the stored picture choice, its
# address and its routes. 1153 → 1175.
# Bumped 2026-11-10 (mame-curator-1146): picture choices in Backup export,
# import and restore; export/import tests move to test_routes_backup.py (+0).
# 1175 → 1182.
# Bumped 2026-11-10 (mame-curator-1191): an override for a family Phase A
# emptied, and a clone key there still warns. 1182 → 1184.
# Bumped 2026-11-10 (mame-curator-1214): check_dat_start reads a zip as a
# stream, keeping the zip rules. 1184 → 1188.
# Bumped 2026-11-10 (mame-curator-1200): a bad reference INI is skipped at
# startup. 1188 → 1191.
# Bumped 2026-11-10 (mame-curator-1201): the recycle lock's five cold-read
# findings. 1191 → 1201.
# Bumped 2026-11-10 (mame-curator-1189): the filter names each ignored
# override; a reply names unusable choices and forgetting one ends the
# warning. 1201 → 1205.
# Bumped 2026-11-10 (mame-curator-1199): a copy's skipped and failed
# names, from its report or said to be unavailable. 1205 → 1208.
# Bumped 2026-11-10 (mame-curator-1216): the multi-game drop, its switch
# off, a version choice over it, and Backup carrying it. 1208 → 1212.
# Bumped 2026-11-10 (mame-curator-1220): the four sectioned INI parsers
# read the real progettoSnaps format. 1212 → 1220.
# Bumped 2026-11-11 (mame-curator-1217): the languages to keep, their
# list route, a version choice over the drop, and Backup carrying it.
# 1220 → 1227.
# Bumped 2026-11-11 (mame-curator-1221): the picker ranks the ten real
# bestgames bands. 1227 → 1228.
# Bumped 2026-11-11 (mame-curator-1225): the picture and text fetch
# safety fixes from the 2026-11-11 code review. 1228 → 1248.
# Bumped 2026-11-11 (mame-curator-1225): the web service's trust edges
# from the same review. 1248 → 1259.
# Bumped 2026-11-11 (mame-curator-1225): the review's other safety fixes
# (licence split, capped reads, RZIP, Windows names, snap pack). 1259 → 1271.
# Bumped 2026-11-11 (mame-curator-1169): New folder, POST /api/fs/folders.
# 1271 → 1280.
# Bumped 2026-11-12 (mame-curator-1175): missing grants listed and revocable.
# 1280 → 1284.
# Bumped 2026-11-12 (mame-curator-1180): parse, filter and copy keep a
# path's brackets. 1284 → 1289. Then a backslash prints once. 1289 → 1290.
# Bumped 2026-11-12 (mame-curator-1179, 1181): the launchers pin and check
# uv, and run.bat puts it on PATH. 1290 → 1294.
# Bumped 2026-11-12 (mame-curator-1140): the Wikipedia lookups find the
# game's page. 1294 → 1298.
# Bumped 2026-11-15 (mame-curator-1143): a missing picture is remembered
# for 7 days, and the retry route forgets it. 1298 → 1319.
# Bumped 2026-11-16 (mame-curator-1226): the web-server core fixes and the
# one-copy-per-data-folder launch. 1319 → 1338.
# Bumped 2026-11-16 (mame-curator-1227): the command-line error fixes.
# 1338 → 1347.
# Bumped 2026-11-16 (mame-curator-1228): root options and starter server
# block pinned. 1347 → 1349.
# Bumped 2026-11-16 (mame-curator-1229): snapshots, backups and notes.
# 1349 → 1358.
# Bumped 2026-11-16 (mame-curator-1230): the copy-run fixes. 1358 → 1376.
# Bumped 2026-11-17 (mame-curator-1235): the picture cache fixes. 1376 → 1383.
# Bumped 2026-11-18 (mame-curator-1236): DAT errors name the user's file. 1383 → 1385.
# Bumped 2026-11-18 (mame-curator-1236): the filter loader and runner fixes.
# 1385 → 1394.
# Bumped 2026-11-18 (mame-curator-1237): INI and listxml reading fixes.
# 1394 → 1399.
# Bumped 2026-11-26 (mame-curator-1239): serve reads a non-UTF-8 config.yaml
# cleanly. 1399 → 1400.
# Bumped 2026-11-30 (mame-curator-1250): update, snap-pack and download
# faults. 1400 → 1416.
# Bumped 2026-11-30 (mame-curator-1251): the value lists match. 1416 → 1418.
# Bumped 2026-11-30 (mame-curator-1249 CR-08-4): the cart's size. 1418 → 1420.
# Bumped 2026-11-30 (mame-curator-1249 CR-07-2): Default sort. 1420 → 1422.
# Bumped 2026-11-30 (mame-curator-1137): a case-blind drive. 1422 → 1424.
# Bumped 2026-11-30 (mame-curator-1271): the P14 round trip. 1424 → 1425.
# Bumped 2026-11-30 (mame-curator-1270): repeated names. 1425 → 1428.
# Bumped 2026-11-30 (mame-curator-1262): the listxml's MAME version. 1428 → 1430.
# Bumped 2026-11-30 (mame-curator-1273): the explanation leaves out dropped versions. 1430 → 1431.
# Bumped 2026-11-30 (mame-curator-1273): two RZIP chunk-size refusals. 1431 → 1433.
# Bumped 2026-11-30 (mame-curator-1274): the copy run's ending. 1433 → 1440.
# Bumped 2026-11-30 (mame-curator-1275): copy edge cases. 1440 → 1448.
# Bumped 2026-12-03 (mame-curator-1276): file-saving helpers. 1448 → 1455.
# Bumped 2026-12-03 (mame-curator-1277): update and rollback safety. 1455 → 1469.
# Bumped 2026-12-03 (mame-curator-1278): picture-lookup review fixes. 1469 → 1477.
# Bumped 2026-12-03 (mame-curator-1279): the setup probe cache's reset hook. 1477 → 1478.
# Bumped 2026-12-04 (mame-curator-1283): a session year range open at one end. 1478 → 1481.
# Bumped 2026-12-05 (mame-curator-1285): a cancel's undo keeps a replacing copy. 1481 → 1482.
# Bumped 2026-12-07 (mame-curator-1287): the streaming writers retry a locked file. 1482 → 1487.
# Bumped 2026-12-07 (mame-curator-1257): a save re-reads a new reference file. 1487 → 1491.
# Bumped 2026-12-07 (review-code security fixes): a network path is checked first. 1491 → 1492.
# Bumped 2026-12-22 (mame-curator-1291): activity-log failures after the work is done. 1492 → 1496.
# Bumped 2026-12-23 (mame-curator-1292 slice 2): theme files, routes, backup. 1496 → 1527.
# Bumped 2026-12-23 (mame-curator-1292 slices 3 and 4): unsendable text, theme help. 1527 → 1531.
# Bumped 2026-12-23 (mame-curator-1293): a free port when the usual one is taken. 1531 → 1540.
# Bumped 2026-12-23 (mame-curator-1291, 1295): launchers and release builds. 1540 → 1552.
# Bumped 2026-12-23 (mame-curator-1291): the rest of the 2026-12-07 review. 1552 → 1662.
# Bumped 2026-12-23 (mame-curator-1294): the setup and guide rough edges. 1662 → 1667.
# Bumped 2026-12-24 (mame-curator-1292): a save keeps the themes it cannot read. 1667 → 1668.
# Bumped 2026-12-24 (mame-curator-1299): the bundle gives the library path back. 1668 → 1669.
# Bumped 2026-12-24 (mame-curator-1296): the AppImage build counts its stages. 1669 → 1670.
# Bumped 2026-12-23 (mame-curator-1260): the picture cache's size and clear. 1670 → 1684.
# Bumped 2026-12-23 (mame-curator-1261): the setup questions again. 1684 → 1689.
# Bumped 2026-12-24 (mame-curator-1297): an import keeps the RetroArch paths. 1689 → 1692.
# Bumped 2026-12-24 (mame-curator-1300): a note save keeps a snapshot. 1692 → 1693.
# Bumped 2026-12-24 (mame-curator-1300): a restore refuses damaged themes or pictures. 1693 → 1695.
# Bumped 2026-12-24 (mame-curator-1300): copy refuses one folder as both. 1695 → 1696.
# Bumped 2026-12-24 (mame-curator-1300): looking again asks past the cached replies. 1696 → 1699.
# Bumped 2026-12-24 (mame-curator-1300): Ctrl-C cancels a command-line copy. 1699 → 1700.
# Bumped 2026-12-24 (mame-curator-1298): an OVERWRITE copy with no game. 1700 → 1704.
# Bumped 2026-12-24 (mame-curator-1303: the notes limit matches the server). 1704 → 1705.
# Bumped 2026-12-24 (mame-curator-1304: a mark no longer makes a page pass over games). 1705 → 1706.
EXPECTED_PYTEST_DECLARATIONS = 1706
# Bumped 2026-05-17 (P14 chunk 7): +3 vitest declarations for the new
# frontend/src/hooks/__tests__/useReviewState.test.tsx (optimistic
# update + rollback + clear). 289 → 292.
# Bumped 2026-05-17 (P14 chunk 9): +7 vitest declarations for the new
# frontend/src/hooks/__tests__/useGameGridFocus.test.tsx (FP21-T
# preservation + focusNextPending). 292 → 299.
# Bumped 2026-05-17 (P14 chunk 10): +1 vitest declaration for the new
# review-state badge tests in GameCard.test.tsx (an `it()` for the
# undefined-prop case; the `it.each` covering 3 states isn't counted
# by the `^\s*it\s*\(` regex). 299 → 300.
# Bumped 2026-05-17 (FP29): +4 vitest declarations in
# SettingsPage_render.test.tsx pinning the new RetroArch executable
# and core PathRows (banner pointed users to a UI that didn't render
# the two fields). 300 → 304.
# Bumped 2026-05-18 (FP31 test-audit fold-in): +1 declaration in
# useValidateCart.test.tsx — server-error coverage gap (`isError flips
# true when the server returns 500`). chunk fc-002 MED. 304 → 305.
# Bumped 2026-06-10 (test-audit 2026-05-20 fold-in, mame-curator-1066 c):
# net -2 declarations — the `handles all-existing` + `handles all-missing`
# `it()` pair in useValidateCart.test.tsx merged into one `it.each([...])`
# (not matched by the `^\s*it\s*\(` regex, per the P14-chunk-10 note above).
# Same SUT path; no coverage lost. 305 → 303.
# Bumped 2026-06-30 (FP31 follow-up bundle, mame-curator-1053): +1
# declaration in frontend/src/hooks/__tests__/useFs.test.tsx — the
# `useFsGrantRoot` onSuccess→cache test (success path was untested; only
# the onError→toast path was covered). 303 → 304.
# Bumped 2026-06-30 (cleanup-debt bundle, mame-curator-1078): +2
# declarations in SnapshotsTab.test.tsx — the review-state
# snapshot-exclusion caveat is asserted in both the empty and populated
# tab states. 304 → 306.
# Bumped 2026-07-02 (FP32 — P10 closing-review fold-in): +5 declarations
# for the closing-review regressions:
#   • +2 DownloadPackModal.test.tsx — clipboard undefined guard + no false
#     "Copied!" on a rejected writeText (H2).
#   • +1 AboutSection.test.tsx — non-https Wikipedia url drops the link (M2).
#   • +2 ConfigureSourceKeyModal.test.tsx — surfaces the ApiError detail on
#     422 + defensive clear of the key on close (LOW).
# 319 → 324.
# Bumped 2026-07-02 (FP33 — P10 second closing-review fold-in): +1 declaration
# in DownloadPackModal.test.tsx — "Copied!" resets on close so a reopen shows no
# stale success (L1). 324 → 325.
# Bumped 2026-07-03 (mame-curator-1081 — media.snaps_dir binding): +2 declarations
# in SettingsPage.test.tsx — the media.snaps_dir input renders + patches on blur.
# 325 → 327.
# Bumped 2026-07-04 (mame-curator-1084 — enable/disable art sources): +9 declarations
# — 5 in MediaSourceRow.test.tsx (toggle reflects in_chain / onToggle fires up +
# down / libretro locked) and 4 in MediaTab.sources.test.tsx (unconfigured render,
# add, remove, libretro-locked). 327 → 336.
# Bumped 2026-09-26 (mame-curator-1100/1102 — pending-query empty states):
# +2 vitest declarations in the new
# frontend/src/pages/__tests__/LibraryPage_loading_state.test.tsx (the grid's
# empty-state copy must not render while /api/games is pending; the drawer's
# "0 versions" copy must not render while a game's alternatives query is
# pending). 336 → 338.
# Bumped 2026-09-26 (mame-curator-1103 — copy progress counter regression
# tests, F1+F2, defects still live): +2 declarations:
#   • +1 useCopySession.test.tsx — file_finished event with files_done sets
#     state.filesDone (the hook currently drops file_finished entirely).
#   • +1 CopyModal.test.tsx — "0 / 0" must not render while running with
#     no job_started yet.
# 338 → 340.
# Bumped 2026-09-26 (mame-curator-1110 — BIOS warning text): +1 vitest
# declaration in frontend/src/hooks/__tests__/useCopySession.test.tsx
# (bios_warning names the machine and the reason). 340 → 341.
# Bumped 2026-09-26 (mame-curator-1062 — Esc regression lock restored): +3
# vitest declarations in frontend/src/components/__tests__/
# EscOverlayBehavior.test.tsx (AlertDialog, Dialog, drawer Sheet). 341 → 344.
# Bumped 2026-09-28 (mame-curator-1107 — alternatives drawer error state): +1
# vitest declaration in frontend/src/pages/__tests__/
# LibraryPage_loading_state.test.tsx (failed request shows Retry). 344 → 345.
# Bumped 2026-09-28 (mame-curator-1114 — update banner wording): +1 vitest
# declaration in frontend/src/pages/__tests__/SettingsPage_render.test.tsx.
# 345 → 346.
# Bumped 2026-09-28 (review-code lane 02 — banner claimed "latest version"
# when nothing was checked): +1 vitest in SettingsPage_render.test.tsx. 346 → 347.
# Bumped 2026-09-28 (review-code lane 02 — alternatives drawer error state):
# +3 vitest in AlternativesDrawer.test.tsx. 347 → 350.
# Bumped 2026-09-28 (mame-curator-1038 — settings saved indicator): +1 vitest
# in hooks/__tests__/useConfig.test.tsx. 350 → 351.
# Bumped 2026-09-28 (mame-curator-1126): +3 vitest in
# frontend/src/components/settings/__tests__/MediaTab.localFolders.test.tsx. 351 → 354.
# Bumped 2026-09-28 (mame-curator-1010): +8 vitest in
# components/settings/__tests__/UpdatesTab.test.tsx, +3 in
# components/__tests__/UpdateStartupToast.test.tsx. 354 → 365.
# Bumped 2026-09-28 (mame-curator-1010 review fixes, group C): +6 vitest in
# UpdatesTab.test.tsx, +1 in UpdateStartupToast.test.tsx. 365 → 372.
# Bumped 2026-10-19 (mame-curator-1133 — About tab): +2 vitest in
# components/settings/__tests__/AboutTab.test.tsx. 372 → 374.
# Bumped 2026-10-30 (review-code 2026-10-30 #4): +2 vitest in
# components/settings/__tests__/AboutTab.test.tsx. 374 → 376.
# Bumped 2026-10-30 (mame-curator-1144): +48, for the guide, the text size
# and the simple Library. 376 → 424.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 1): +54 for copy
# honesty, -1 for CopyModal's conflict banner, which could never show.
# 424 → 477.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 2): +19 for the
# Library by keyboard and the group's small fixes. 477 → 496.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 3): +25 for an
# honest and audible guide. 496 → 521.
# Bumped 2026-10-30 (mame-curator-1144 close-findings, Group 4): +6 in
# src/__tests__/App_route_failures.test.tsx. 521 → 527.
# Bumped 2026-10-30 (mame-curator-1145): the setup wizard, its picker and the
# hook's refresh. 527 → 552.
# Bumped 2026-11-02 (mame-curator-1145 review fixes): the save hook, the wizard,
# the Where step and the Settings banner. 552 → 566.
# Bumped 2026-11-02 (mame-curator-1145 review, the folder picker, with
# mame-curator-1165 and 1171). 566 → 594.
# Bumped 2026-11-02 (mame-curator-1145 review, copy and snapshot safety): a
# refused start, a stale variant, and the names in the message. 594 → 597.
# Bumped 2026-11-02 (mame-curator-1145 review, library and leftovers, with
# mame-curator-1151, 1183): Add all's filter, setup mode's cart, the restore and
# import words, and the video switch. 597 → 611.
# Bumped 2026-11-02 (mame-curator-1149): the choice's real parent, messages,
# cart and focus. 611 → 617.
# Bumped 2026-11-05 (mame-curator-1148): the Library adds to an existing
# playlist. 617 → 618.
# Bumped 2026-11-05 (mame-curator-1146, version half): the version guide, its
# entry in the game's panel and its address. 618 → 630.
# Bumped 2026-11-05 (mame-curator-1147): the Settings guide, its topics, and
# its entry at the top of the Settings page. 630 → 641.
# Bumped 2026-11-05 (mame-curator-1163): the dry run's BIOS count and its
# missing-BIOS line. 641 → 643.
# Bumped 2026-11-05 (mame-curator-1164): a copy that skipped games or BIOS
# files, or warned, is told as such in the guide and the Library. 643 → 648.
# Bumped 2026-11-05 (mame-curator-1196): the version guide's way back focuses
# the game's card. 648 → 651.
# Bumped 2026-11-05 (mame-curator-1158): the Library and the guide reconnect
# to a copy left running or paused. 651 → 656.
# Bumped 2026-11-05 (mame-curator-1154): the guide offers Start for games on
# the drive but not in the playlist. 656 → 657.
# Bumped 2026-11-05 (mame-curator-1197): the version guide marks the version
# the server says is in use. 657 → 658.
# Bumped 2026-11-05 (mame-curator-1190): error toasts stay until closed, and
# can be closed from the keyboard. 658 → 660.
# Bumped 2026-11-05 (mame-curator-1160): focus returns when the palette
# closes, and follows a focused card that leaves or moves. 660 → 667.
# Bumped 2026-11-05 (mame-curator-1161): the versions panel has one cursor;
# the arrows move focus and the highlight follows it. 667 → 672.
# Bumped 2026-11-05 (mame-curator-1176): Settings folder pickers give focus
# back to Browse, and do not open with focus on Cancel. 672 → 678.
# Bumped 2026-11-10 (mame-curator-1205): one strong focus ring for every
# control. 678 → 681.
# Bumped 2026-11-10 (mame-curator-1206): the folder picker keeps your place.
# 681 → 688.
# Bumped 2026-11-10 (mame-curator-1207): the step is read out with its
# heading. 688 → 690.
# Bumped 2026-11-10 (mame-curator-1208): the wizard's list step checks the
# file and opens in the games folder. 690 → 692.
# Bumped 2026-11-10 (mame-curator-1209): Look through focuses the Library
# heading. 692 → 693.
# Bumped 2026-11-10 (mame-curator-1210): at high zoom the page scrolls as a
# whole and the search button shrinks. 693 → 697.
# Bumped 2026-11-10 (mame-curator-1155): the layout menu does not offer
# Grouped. 697 → 698.
# Bumped 2026-11-10 (mame-curator-1156): simple view's walkthrough, view
# button focus and search; a session saves what is on screen; text size keeps
# the place. 698 → 705.
# Bumped 2026-11-10 (mame-curator-1170): the grant prompt says how wide and
# that it is kept. 705 → 707.
# Bumped 2026-11-10 (mame-curator-1146): a backup holding picture choices
# imports. 707 → 708.
# Bumped 2026-11-10 (mame-curator-1146): a card's image address names its
# chosen picture. 708 → 713.
# Bumped 2026-11-10 (mame-curator-1146): the picture guide's screens (+15);
# a one-version game now opens at the picture question, so the version
# guide's "only one version" test goes (-1). 713 → 727.
# Bumped 2026-11-10 (mame-curator-1200): the listxml banner's title when a
# file is set but gave no clone data. 727 → 728.
# Bumped 2026-11-10 (mame-curator-1188): the cart knows a chosen version's
# name. 728 → 731.
# Bumped 2026-11-10 (mame-curator-1202): a repeated error replaces its
# toast. 731 → 734.
# Bumped 2026-11-10 (mame-curator-1203): an emptied grid hands focus to
# its message. 734 → 737.
# Bumped 2026-11-10 (mame-curator-1189): forgetting a choice that cannot
# be used, from the version guide and the Library. 737 → 740.
# Bumped 2026-11-10 (mame-curator-1199): Activity's "Show which" for a
# copy's skipped and failed games. 740 → 743.
# Bumped 2026-11-10 (mame-curator-1216): the guide's "Hide compilations?"
# step and the Filters tab switch. 743 → 748.
# Bumped 2026-11-11 (mame-curator-1217): the guide's "Which languages can
# you read?" step, the Filters tab toggles and the Settings guide's
# compilations and languages. 748 → 756.
# Bumped 2026-11-11 (mame-curator-1219): a second Forget press after one
# failed partway. 756 → 757.
# Bumped 2026-11-11 (mame-curator-1150): the Library sends no year bounds
# until a range is chosen. 757 → 758.
# Bumped 2026-11-11 (mame-curator-1166): the palette's button and box name
# only pages and help topics. 758 → 759.
# Bumped 2026-11-11 (mame-curator-1225): the release notes drop every tag
# that would fetch. 759 → 760.
# Bumped 2026-11-11 (mame-curator-1169): the picker's New folder button.
# 760 → 766.
# Bumped 2026-11-12 (mame-curator-1175): Settings' list of granted folders.
# 766 → 770.
# Bumped 2026-11-12 (mame-curator-1138): ExternalLink, and its scan.
# 770 → 772.
# Bumped 2026-11-15 (mame-curator-1143): "Look for a picture again", and a
# card that shows a picture a fresh look found. 772 → 779.
# Bumped 2026-11-15 (mame-curator-1254): Settings' listxml row. 779 → 781.
# Bumped 2026-11-17 (mame-curator-1232): the small screen fixes. 781 → 796.
# Bumped 2026-11-18 (mame-curator-1233): the Library page fixes. 796 → 815.
# Bumped 2026-11-18 (mame-curator-1234 CR-09-9): a full cart says so. 815 → 818.
# Bumped 2026-11-18 (mame-curator-1234 RR-09-3): the old-choices count. 818 → 820.
# Bumped 2026-11-18 (mame-curator-1234 CR-09-6): the dry-run lock. 820 → 821.
# Bumped 2026-11-18 (mame-curator-1234 CR-09-7): Add all ignores a 2nd press. 821 → 822.
# Bumped 2026-11-21 (mame-curator-1234 CR-09-5): the Library loads more as it scrolls. 822 → 828.
# Bumped 2026-11-26 (mame-curator-1241): the copy screens share one reading,
# the type step says the server's reason, and the Where picker is the simple
# one. 828 → 833.
# Bumped 2026-11-30 (mame-curator-1243 RR-09-2): a featured tile's count
# sends the tile's filters. 833 → 834.
# Bumped 2026-11-30 (mame-curator-1244 RR-08-2/RR-08-6): ErrorBoundary's
# title, and LoadingStatus rendered. 834 → 835.
# Bumped 2026-11-30 (mame-curator-1248): Settings saves and the year range.
# 835 → 844.
# Bumped 2026-11-30 (mame-curator-1251): schema parity, the page table. 844 → 846.
# Bumped 2026-11-30 (mame-curator-1249 CR-09-1): notes and why-picked. 846 → 849.
# Bumped 2026-11-30 (mame-curator-1249 CR-08-4): the cart's size. 849 → 851.
# Bumped 2026-11-30 (mame-curator-1249 CR-07-2): the Library's Settings. 851 → 854.
# Bumped 2026-11-30 (mame-curator-1262): the listxml's MAME version. 854 → 856.
# Bumped 2026-11-30 (mame-curator-1273): source readiness after a media save. 856 → 858.
# Bumped 2026-11-30 (mame-curator-1275): free space not measured. 858 → 859.
# Bumped 2026-12-03 (mame-curator-1277): rollback confirmation, Releases link. 859 → 861.
# Bumped 2026-12-03 (mame-curator-1280): reload offer, toast boundary and theme. 861 → 865.
# Bumped 2026-12-04 (mame-curator-1281): saves in order, shared cart, notes limit. 865 → 869.
# Bumped 2026-12-04 (mame-curator-1282): Library copy flow. 869 → 876.
# Bumped 2026-12-04 (mame-curator-1283): Library browsing. 876 → 882.
# Bumped 2026-12-04 (mame-curator-1283): a session year range open at one end. 882 → 884.
# Bumped 2026-12-04 (mame-curator-1284): setup wizard Back while busy. 884 → 886.
# Bumped 2026-12-05 (mame-curator-1288): the playlist moves with the copy folder. 886 → 890.
# Bumped 2026-12-07 (mame-curator-1257): a reference-file save refreshes the page. 890 → 891.
# Bumped 2026-12-22 (mame-curator-1144): the guide names missing files. 891 → 897.
# Bumped 2026-12-22 (mame-curator-1292 slice 1): colours follow the theme. 897 → 901.
# Bumped 2026-12-23 (mame-curator-1292 slice 3): importing and trying on themes. 901 → 929.
# Bumped 2026-12-23 (offline requests): the app works without internet. 929 → 930.
# Bumped 2026-12-23 (mame-curator-1291): the rest of the 2026-12-07 review. 930 → 992.
# Bumped 2026-12-23 (mame-curator-1294): the setup and guide rough edges. 992 → 1008.
# Bumped 2026-12-23 (mame-curator-1291): `it.each` counts too, less one test. 1008 → 1047.
# Bumped 2026-12-23 (mame-curator-1260): the picture cache's size and clear. 1047 → 1052.
# Bumped 2026-12-23 (mame-curator-1261): the setup questions again. 1052 → 1059.
# Bumped 2026-12-24 (mame-curator-1303: notes open fresh, with their limit). 1064 → 1069.
# Bumped 2026-12-24 (mame-curator-1303: the cart follows a version choice). 1069 → 1074.
# Bumped 2026-12-24 (mame-curator-1303: a version changed during a copy stays). 1074 → 1075.
# Bumped 2026-12-24 (mame-curator-1303: an emptied required path is refused). 1075 → 1076.
# Bumped 2026-12-24 (mame-curator-1305: words under the pointer). 1076 → 1078.
# Bumped 2026-12-24 (mame-curator-1302: games wait for the setup check). 1078 → 1081.
# Bumped 2026-12-24 (mame-curator-1304: a mark no longer makes a page pass over games). 1081 → 1082.
# Bumped 2026-12-24 (mame-curator-1304: a failed next page is asked for once). 1082 → 1083.
# Bumped 2026-12-24 (mame-curator-1304: refresh, Add all and the drawer). 1083 → 1086.
# Bumped 2026-12-24 (mame-curator-1304: a copy is followed by its job). 1086 → 1090.
# Bumped 2026-12-24 (mame-curator-1304: the guide begins again). 1090 → 1092.
# Bumped 2026-12-24 (mame-curator-1304: the two left from 1303). 1092 → 1094.
# Bumped 2026-12-24 (mame-curator-1305): controls in reach and read out. 1094 → 1110.
EXPECTED_VITEST_DECLARATIONS = 1110

# Match both ``def test_…`` and ``async def test_…`` so async tests can't
# be silently dropped without firing this guard.
_PYTEST_DEF_RE = re.compile(r"^(?:async\s+)?def test_", re.MULTILINE)
_VITEST_IT_RE = re.compile(r"^\s*it(?:\.each|\.only)?\s*[(<`]", re.MULTILINE)

# The file names each runner collects (pytest's default ``python_files``, and
# ``include`` in frontend/vitest.config.ts).
_PYTEST_FILE_RE = re.compile(r"^test_.*\.py$|_test\.py$")
_VITEST_FILE_RE = re.compile(r"\.(?:test|spec)\.[cm]?[jt]sx?$")


def _count_in_tree(root: Path, pattern: re.Pattern[str], collected: re.Pattern[str]) -> int:
    total = 0
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if not collected.search(path.name):
            continue
        # Skip __pycache__ + node_modules + build artifacts.
        if any(
            part in {"__pycache__", "node_modules", "dist", "coverage"}
            for part in path.relative_to(root).parts
        ):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        total += len(pattern.findall(text))
    return total


def test_pytest_declaration_count_stable() -> None:
    """Top-level `def test_…` count across `tests/` matches the pin.

    DS05 splits MUST preserve this count. If Step 4 changes it,
    bump `EXPECTED_PYTEST_DECLARATIONS` in the same commit with a
    one-line reason in the commit body.
    """
    tests_root = REPO_ROOT / "tests"
    actual = _count_in_tree(tests_root, _PYTEST_DEF_RE, _PYTEST_FILE_RE)
    assert actual == EXPECTED_PYTEST_DECLARATIONS, (
        f"pytest test-declaration count drifted: expected "
        f"{EXPECTED_PYTEST_DECLARATIONS}, found {actual}. If this is "
        "intentional (test added or removed), bump the pin in the "
        "same commit and reference the journal entry. If unintentional, "
        "a test was likely deleted, or its file renamed out of collection."
    )


def test_vitest_declaration_count_stable() -> None:
    """Top-level `it(` count across `frontend/src` matches the pin.

    DS05 splits MUST preserve this count. Same pin-bump-with-reason
    discipline as the pytest counterpart.
    """
    frontend_root = REPO_ROOT / "frontend" / "src"
    actual = _count_in_tree(frontend_root, _VITEST_IT_RE, _VITEST_FILE_RE)
    assert actual == EXPECTED_VITEST_DECLARATIONS, (
        f"vitest test-declaration count drifted: expected "
        f"{EXPECTED_VITEST_DECLARATIONS}, found {actual}. Same "
        "discipline as the pytest counterpart applies."
    )
