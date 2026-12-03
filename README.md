# industrial-hmi

An on-prem platform for the plant: an engineer **configures** devices and tags (no coding), then builds **HMI / SCADA screens** by drag and drop. Screens and tags are data, so everything can be versioned, copied and rolled back. Plugins add protocols, tag-list importers, widgets, exporters and AI. Read-only by default; the AI is optional and the product works fully without internet.

Part of a family of repos, each doing one job:

    industrial-contracts   the shared data formats (commissioning pack, PLC catalog, lease, ...)
    protoprobe             (public) finds tags on site, imports tag lists, exports a pack
    industrial-edge-agent  reads PLCs read-only, keeps a local buffer
    industrial-hmi         THIS REPO: configure + HMI/SCADA + plugins, on the plant box
    industrial-backend     the central dashboard (Oracle / AWS side)

Status: **skeleton only** (rules, plugin manifest check, read-only guard, ADR-001). No screens yet. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/STATE.md`](docs/STATE.md). Rules: [`CLAUDE.md`](CLAUDE.md).

    node scripts/check.js && npm test      # Node 22, no packages to install
