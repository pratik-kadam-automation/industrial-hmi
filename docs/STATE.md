# STATE (2026-12-03)

Last updated: 2026-12-03.

- **Built (v0.1.0 released; v0.2.0 on branch `config-api`, not merged):** skeleton, plugin manifest validator, read-only guard, site model store with revisions/audit/rollback, config API (`configApi.js`, token for writes, not started by anything yet), pinned copies of the site-model/1 and screen/1 validators. Tested with temporary folders only.
- **Not built:** runtime, config UI, HMI editor/viewer, any real plugin.
- **Release rule:** develop locally, push one branch per release, tags `vX.Y.Z` (docs/RELEASING.md). CI runs on PR and tags only.
- **Owner still has to:** merge the config-api PR, push tag `v0.2.0`; decide the first screen to build.
- **Traps:** do not edit `src/contracts/*` here (a test fails); change in industrial-contracts, re-copy, update PINS.json. A screen saved with the store needs `site_model_revision` <= the store's new revision.
