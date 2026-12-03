# STATE (2026-12-03)

Last updated: 2026-12-03.

- **Built (v0.1.0, on branch `site-model-store`, not merged):** skeleton, plugin manifest validator, read-only guard, site model store with revisions/audit/rollback, pinned copies of the site-model/1 and screen/1 validators. Tested with temporary folders only.
- **Not built:** runtime, config UI, HMI editor/viewer, any real plugin.
- **Release rule:** develop locally, push one branch per release, tags `vX.Y.Z` (docs/RELEASING.md). CI runs on PR and tags only.
- **Owner still has to:** merge the PR, push tag `v0.1.0`; decide the first screen to build.
- **Traps:** do not edit `src/contracts/*` here (a test fails); change in industrial-contracts, re-copy, update PINS.json. A screen saved with the store needs `site_model_revision` <= the store's new revision.
