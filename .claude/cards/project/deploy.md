# Deploy card (wc3dev)

- After merge: suite `check` (`npm ci --prefer-offline` then `npm run check` on the main checkout).
- Resource `main-checkout` (the main checkout) belongs to the deploy card only.
- Changelog: automatic, config `deploy_auto.after_merge` runs `.claude/cards/scripts/after-merge.sh`
  (one `CHANGELOG.md` line per card from its merge subject). Sessions do not write it by hand.
- Push `main` to `origin` (see `project/scheduler.md` for remotes).
