# mame-curator-1292 importable themes — loop log

## Cold-eyes loop log

| Loop | Date | Trigger | Lanes | Q1 | Q2 | Q3 | Q4 | Outcome |
|------|------|---------|-------|----|----|----|----|---------|
| 1 | 2026-12-22 | New spec, gate before build | 2 neutral lanes (Opus, Sonnet), each holding every question | 3 | 3 | 1 | 0 | 7 findings, 7 verified / 0 dismissed. All 7 fixed; loop 2 dispatched. Both lanes raised the backup that v1.4.x cannot open (run against v1.4.1: it already refuses today's export). Found by one lane: a wrongly encoded name imports, `INV-3`'s "naming the key", the Help link a slice early, the `byCode` rule. Found building the packet: `dark:` styles reached inside the preview bar (seen in Chromium), and the 50-theme refusal had no code. |
