# Deploy card (wc3dev)

- After merge: suite `check` (`npm ci --prefer-offline` then `npm run check` on the main checkout).
- Resource `main-checkout` (the main checkout) belongs to the deploy card only.
- Changelog: before the `check` suite of each batch, prepend one entry to `CHANGELOG.md` for the cards
  merged in this batch, then commit it with the batch so the push carries it.
  - Heading `## YYYY-MM-DD HH:MM` (local time of the merge), newest on top, under the file's intro paragraph.
  - Group under `### 新增` / `### 修复` / `### 性能` / `### 其他`; skip empty groups.
  - One line per player-visible card, in plain Simplified Chinese a player understands, rewritten from the
    card title and goal (what changes in play, not file names), ending with the card id, e.g. `（W-302）`.
  - Gate, test, CI, tooling and docs-only cards go into one `其他` line listing their ids, or are left out.
  - When a batch adds or changes a player-facing system, also update README.md's 「游戏特性」 section.
  - Lines ≤120 chars (scripts/docs.test.ts).
- Push `main` to `origin` (see `project/scheduler.md` for remotes).
