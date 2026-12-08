# wc3dev card project rules (index; role details in `project/*.md`)

**Reply to the user in Simplified Chinese.** Code rules: repo `CLAUDE.md`.

## Repo
- `~/project/wc3dev`, base `main`, worktrees `../wc3dev-wt/<card>`; cards merge locally, no PR (`CONTRIBUTING.md` §2).
- This layer is tracked; per-machine `local.json*` and runtime `/cards/` are gitignored.

## Gate
- Work card: `npm run check` rc=0, last line `check ok:`; `npm run e2e` only for rendering/UI flow changes.
- Never `npm cache clean` or `rm -rf ~/.npm`: shared cache, traffic is monitored.

## By role
- Work: `project/work.md`. Deploy: `project/deploy.md`. Scheduler: `project/scheduler.md`.

## Known pitfalls
