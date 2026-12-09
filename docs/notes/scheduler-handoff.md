# Scheduler handoff (2026-12-08 evening)

The Mac interactive scheduler session for wc3dev stops here; the gocdn main scheduler takes over. Human-facing map:
`docs/HANDOFF.md`. Card config: `.claude/cards/` (PROJECT.md, config.json, project/*.md).

## State at handoff

- main = the commit that adds this file; pool empty (0 open, 336 integrated). No open reds, no in-flight cards.
- linux4 claims, runs, merges, gates and pushes every W- card (postgate auto-merge, 5 in parallel). The Mac never
  claimed and never pushed main; it only planned (`pool-add`), confirmed and answered the inbox.
- origin = LAN bare repo on linux4 (`ssh://dev@192.168.1.131/home/dev/lan/wc3dev.git`), mirrored to GitHub main
  only. Do not push other branches to GitHub without asking the user.

## Mechanisms added 12-08

- Changelog: `deploy_auto.after_merge` runs `.claude/cards/scripts/after-merge.sh {cards}` after each auto-merge;
  it prepends one `CHANGELOG.md` line per card from the merge subject (`Merge card/<id>: <title>`, skill 1147d64a).
  Card titles are the changelog, so keep them plain Chinese and player-facing.
- README 「游戏特性」 is not automatic: when a card adds a player-facing system, put the README bullet in its goal.
- The user rule for the cards skill: no project-specific hacks; only generic features or justified special cases.

## Leftovers you may clean up

- LAN branches made by the Mac, all merged or reference-only: `docs/changelog`, `cards/changelog-hook`,
  `spec/ui-1208` (user screenshots 1-8 for W-326..W-334; never merge it).
- Cloud audit: `claude/audit-cloud` on GitHub; findings `A<n>` in its `ledger.md` become cards with
  `src: audit:A<n>`, ids are replied in `replies/<date>.by-mac.md` pushed from linux4. Needs a new owner (suggested
  every 6 h).

## User preferences seen this session

- Replies in short Simplified Chinese; act and report itemized decisions, don't ask.
- "Real physical effects should be there": fire, water, weather, sound, light, trees behave physically.
- WC3-style UI: aligned grid, consistent fonts, nothing clipped. The user plays the live build and reports with
  screenshots; turn each into a card with the screenshot on a reference branch.
- Each batch push should read like a changelog (handled by the hook above).

## Suggested next steps

- Play the live build after the 12-08 UI batch (W-326..W-337) and screenshot lobby, bottom console, hero panel,
  night fire light at 1920x1080 and 1366x768; open fix cards for whatever still looks off.
- Balance check of tree regrowth (W-334) and sawmill output over a full 9-wave run.
- Perf: cards rarely record before/after numbers (bench ms/step, alloc KB, draw calls); ask perf cards to put
  them in their result so a later summary can report them.
- `games/bastion3d/DESIGN.md` causes frequent early-overlap inbox items; cards only touch their own lines, so
  consider adding it to `overlap_ignore` in `.claude/cards/config.json`.
