# STATE (2026-12-03)

Last updated: 2026-12-03.

- **Built (v0.2.0 released; v0.3.0 on branch `runtime`, not merged):** skeleton, plugin manifest validator, read-only guard, site model store with revisions/audit/rollback, config API (`configApi.js`, token for writes, not started by anything yet), runtime + simulator driver (`src/runtime/`, not started by anything yet), pinned copies of the site-model/1 and screen/1 validators. Tested with temporary folders only.
- **Next (tomorrow):** `/api/live` in the config API, a `src/main.js` that starts store + runtime + API from env settings, then local buffering and the first real driver.
- **Not built:** config UI, HMI editor/viewer, any real plugin.
- **Release rule:** develop locally, push one branch per release, tags `vX.Y.Z` (docs/RELEASING.md). CI runs on PR and tags only.
- **Owner still has to:** merge the runtime PR, push tag `v0.3.0`; decide the first screen to build.
- **Traps:** do not edit `src/contracts/*` here (a test fails); change in industrial-contracts, re-copy, update PINS.json. A screen saved with the store needs `site_model_revision` <= the store's new revision.
- **Open question (owner, 2026-12-04, decide later): remote access with login.** Where do people log in? A) on-prem HMI with roles (admin / engineer / viewer), planned in `src/core`; B) the central dashboard in `industrial-backend` over the VPN (exists); C) public internet with login (customers, remote staff): needs HTTPS, a login proxy or tunnel in front, audit log, and an ADR; do not touch OpenVPN. Lovable / GitHub Pages are not suitable for live plant data (static or cloud copy of data); fine only for a public page with synthetic content. Not started.
