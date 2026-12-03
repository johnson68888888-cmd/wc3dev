# Status

Read at the start of every session; update before finishing.

## Now

- Rules in `CLAUDE.md` + `docs/rules/`. No migration step started yet.
- bastion3d (legacy concatenated build): upgrades, repairs, touch controls done. `node bastion3d/build.js` builds,
  `#test-quick` in-browser tests pass (46/46). Full `#test` perf checks not verified (cloud has no GPU).

## Next

- Migration step 1 (see CLAUDE.md §6).

## Known issues / notes

- Cloud sessions: CDN hosts are blocked; tests route three.js to a local npm copy. Rendering is slow (software GL).
