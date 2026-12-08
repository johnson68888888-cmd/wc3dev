# Scheduler (wc3dev)

## Repo
- `origin` fetch = `https://github.com/johnson68888888-cmd/wc3dev.git`,
  push = `git@github.com:johnson68888888-cmd/wc3dev.git` (account johnson68574088-del, collaborator).
- Humans use PRs (`CONTRIBUTING.md` §2); `docs/HANDOFF.md` is the human-facing map, not card reading.

## Machines
- linux4 claims and runs every W- card, merges, gates, pushes and runs the scheduler's background duties.
- The Mac only hosts the interactive scheduler session (inbox, plans, `pool-add`); it never claims
  (`pool.no_claim_until`) and is never the deploy host (lacks `deploy_lease_caps`).
- Scheduling mode: `cardsctl board pool-sched single --host mac --duty linux4`.
- Mac-side machine steps (grants, key paths, Mac-only setup) go to the gocdn main scheduler.
- Cloud audit (read-only): the Mac scheduler fetches `origin claude/audit-cloud`, cards new `ledger.md` findings
  (src key `audit:A<n>`) and records card ids in `replies/<date>.by-mac.md` on that branch, pushed from linux4
  (the Mac has no GitHub key).

## Unattended
- Left to the user (defer): GitHub releases/deploys, repo settings, anything outside this repo.
