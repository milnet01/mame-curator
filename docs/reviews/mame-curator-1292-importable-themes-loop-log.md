# mame-curator-1292 importable themes — loop log

## Cold-eyes loop log

| Loop | Date | Trigger | Lanes | Q1 | Q2 | Q3 | Q4 | Outcome |
|------|------|---------|-------|----|----|----|----|---------|
| 1 | 2026-12-22 | New spec, gate before build | 2 neutral lanes (Opus, Sonnet), each holding every question | 3 | 3 | 1 | 0 | 7 findings, 7 verified / 0 dismissed. All 7 fixed; loop 2 dispatched. Both lanes raised the backup that v1.4.x cannot open (run against v1.4.1: it already refuses today's export). Found by one lane: a wrongly encoded name imports, `INV-3`'s "naming the key", the Help link a slice early, the `byCode` rule. Found building the packet: `dark:` styles reached inside the preview bar (seen in Chromium), and the 50-theme refusal had no code. |
| 2 | 2026-12-22 | Cold re-read, same brief | 2 neutral lanes (Opus, Sonnet), each holding every question | 1 | 4 | 0 | 0 | 5 findings, 5 verified / 0 dismissed. All 5 fixed. Both lanes raised a failed choice save after re-importing the theme in use, and the WARNING for a missing file. The others: same-name themes after a backup import, `INV-5` against §4.2 between 3:1 and 4.5:1, and a refusal message of several lines where `api/spec.md` allows one. Three open questions resolved clean. **Capped at a spec's 2 loops, calm: 0 of 5 landed on text loop 1 wrote. No second share: the armed change is the whole document. These 5 fixes were read by no lane.** |
| amend | 2026-12-22 | User answered §15 and the same-name question | none (no reviewer dispatched) | - | - | - | - | Not a review loop. §3's three recommendations are now the user's decisions: the 3:1 limit, black words on red buttons in Dark, Pac-Man and SF2, and replacing a theme of the same name. §15 closed. The build is the reader. |
