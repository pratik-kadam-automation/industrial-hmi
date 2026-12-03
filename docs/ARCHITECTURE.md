# Architecture (one page)

    src/core/        site model store, versioning, audit log, roles, licence check, plugin loader   (to build)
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
