# Architecture (one page)

    src/core/        site model store (built: siteModelStore.js), audit log, roles, licence check, plugin loader   (rest to build)
    src/runtime/     collects through driver plugins, local storage, live values; works offline     (to build)
    src/config-ui/   the engineer's pages: devices, tags, assets, OEE mapping                      (to build)
    src/hmi-ui/      drag-and-drop editor + viewer; a screen is JSON                               (to build)
    plugins/
      drivers/       opcua, s7, mc-slmp, modbus   (read only)
      importers/     tag-list files (CSV / Excel / text PDF), screen photo suggestions later
      widgets/       gauge, trend, OEE tile, state light
      exporters/     MQTT json, HTTP, Sparkplug B, CSV
      ai/            API-key provider, MCP server (read-only tools); off by default

Data flow: protocol -> driver plugin -> runtime (local store) -> screens and exporters. The site model (devices, tags, assets, screens) is one versioned document; its format comes from `industrial-contracts`.

Delivery modes: **on-prem box** (offline), **central** (send to our server by MQTT/HTTP), **integrator** (the client keeps its own SCADA; we hand over tag lists and standard payloads).

Trust boundaries: PLCs are only read; plugins see the site model, not each other; the AI sees only redacted, approved text; secrets live outside the site model.

## Site model store
`src/core/siteModelStore.js`: folder `current.json`, `revisions/rev-NNNN.json` (never edited), `audit.log` (JSONL). Every save is validated by the vendored `siteModel.js` / `screen.js` (copies from industrial-contracts, pinned in `src/contracts/PINS.json`), checks the given screens still fit, is written atomically, and is a new revision. Rollback = a new revision with old content. See ADR-003.

## Config API
`src/core/configApi.js`: JSON over HTTP on 127.0.0.1. Reads open; writes need `Authorization: Bearer <token>`, and without a configured token the instance is read-only. The token comes from the environment, never from a file in the repo.

## Runtime
`src/runtime/runtime.js` polls the enabled devices of the current site model through driver plugins and keeps live values (value, raw, quality, time, error). Driver shape (plugin-api/1): `createDriver(device)` returning `connect()`, `read(tags)`, `close()`; no write method may exist (read-only guard test). Values are in memory only for now.
