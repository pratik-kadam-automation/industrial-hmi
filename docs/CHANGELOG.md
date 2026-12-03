# Changelog (newest first)

## v0.2.0 — 2026-12-03 — config API over the site model store
- `src/core/configApi.js`: local HTTP API (127.0.0.1 by default): GET site-model, revisions, one revision, audit; PUT site-model and POST rollback need a bearer token; no token configured = read-only (403). Body limit 2 MB, store problems returned as 422. Nothing starts it yet (no runtime). Tested with a real local server and temp folders only. Owner: merge, then `git tag v0.2.0 && git push origin v0.2.0`. Roll back: revert the PR.

## v0.1.0 — 2026-12-03 — site model store, release rules
- `src/core/siteModelStore.js` (revisions, audit log, rollback, screens re-checked on save, atomic writes, damaged files moved aside); vendored contract copies pinned in `src/contracts/PINS.json` (industrial-contracts 91a881d); tests; ADR-002 (batch releases, semver), ADR-003; `docs/RELEASING.md`; CI only on PR and `v*` tags. Tested with fakes/temp folders only. Owner: merge, then `git tag v0.1.0 && git push origin v0.1.0`. Roll back: revert the PR.

## 2026-12-03 — repo created (skeleton)
- Rules, plugin manifest validator, read-only guard, ADR-001, CI. Nothing runs yet. Roll back: delete the repo.
