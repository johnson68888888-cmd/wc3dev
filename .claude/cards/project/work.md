# Work cards (wc3dev)

- Gate also runs as `submit_checks` (`npm run check` in the worktree, ~40 s, 2 min timeout).
- Worktree bootstrap `.claude/cards/scripts/wt-bootstrap.sh`: `npm ci --prefer-offline` from the shared `~/.npm`
  cache; no per-card downloads.
- npm registry is the LAN cache in `~/.npmrc`; Playwright browsers live once in `~/.cache/ms-playwright`.
