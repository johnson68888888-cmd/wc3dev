# Housekeeping rules

For every contributor (cloud Claude, local Codex, Neon, people). Clean up in the same PR or push that makes the thing
obsolete; nobody comes back later. Checked parts run in `npm run check` (`scripts/docs.test.ts`).

## Docs

- **One to-do list**: `docs/bastion3d_review_and_roadmap.md`. It holds only open items; delete an item when it is
  done (the change goes into `CHANGELOG.md`). Design, research and audit docs keep their reasoning but point there
  for what is still open, never a second list.
- **Plans** (`design/*.md` titled 「规划」): when a part ships, rewrite that part as the current state in the system doc
  it belongs to (`base.md`, `heroes.md`, `ui.md`, …) or in `docs/rules/`. When nothing is left to build, merge what
  is still true into those docs and delete the plan, or drop 「规划」 from the title if it now reads as the current
  state. Every `design/*.md` is linked from `DESIGN.md` (checked).
- **Handoffs and work-in-progress notes**: delete them in the PR that finishes the work. `docs/HANDOFF.md` is the
  only standing handoff (the system map); a task-specific one (`docs/HANDOFF_*.md`) is never committed (checked).
- **Audits and measurements**: move each finding into the roadmap or fix it, then delete the report; measured
  numbers that stay true belong in `docs/STATUS.md`. Old numbers stay in `git log`.
- **Current state only**: when a change makes a doc line wrong (a package, a file, a count, a feature), fix the line
  in the same change; `docs name only source files that exist` catches renamed and deleted files.

## Code and assets

- **Replaced code goes in the same change**: when a Tripo asset replaces procedural art, delete the procedural model,
  its recipes, its tests and any package export only they used. Node tests use a minimal stand-in (a box), not the
  old art.
- **After each large batch**, look for dead code beyond what `knip` reports:
  `npx knip --include-entry-exports` lists package exports that only their own tests use; delete them with their
  tests, or keep them on purpose and say why in the package README.
- **Assets**: a file in `src/assets/` that no code loads is deleted with its `art/` source and manifest entry.
  Preview-only characters stay out of the game bundle (`CLAUDE.md`).
- **No build output or scratch in git**: `dist/`, test reports, temporary probes (`docs/collab/probes/` copies are
  deleted before commit), local notes such as `docs/HANDOFF_<task>.md`.

## Branches

- Delete a branch once its PR is merged (turn on GitHub's "Automatically delete head branches"). Temporary branches
  (screenshots for a PR, work in progress) are deleted within a week. Codex pushes to `main` and leaves no branches.
- Cloud sessions cannot delete branches: they list them, with the check that each is in `main`, for the user to
  delete locally.

## Mailbox (decided by the user, 2026-12-19)

- **Monthly archive**: once a month Claude moves finished instructions, and the reports that only concern finished
  ones, verbatim from `docs/collab/to-codex.md` and `from-codex.md` to `docs/collab/archive/<yyyy-mm>-to-codex.md` and
  `-from-codex.md`. Open, paused and undecided ones stay. Rules in `docs/collab/README.md` (「归档」).
- **Screenshots**: once the user accepts an instruction, only its 后-* shots stay in `docs/collab/shots/C-xxx/`;
  Claude deletes the 前-* ones when archiving. No Git LFS.
