# ADR-001: A small core with plugins for protocols, importers, widgets, exporters and AI
Status:   Accepted
Date:     2026-12-03
Deciders: P. Kadam

## Context
The product must run on a plant box, be configured by an engineer on site without coding, and cover different PLC protocols, tag-list formats, screen widgets and delivery targets per customer. Some customers want their own SCADA and only our tag lists and payloads. The AI must be optional because plants may have no internet. Everything we build today talks to PLCs read-only.

## Options
A. One program with everything built in — simplest to start, every customer gets every feature and every risk.
B. A small core plus plugins, each with a manifest and a versioned interface (`plugin-api/1`) — more structure up front, features can be switched on per site.
C. Separate programs talking over the network — strongest isolation, much heavier to install and operate on a plant box.

## Decision
B. It keeps the on-prem install one program while letting a site switch features on or off and letting us add a protocol or an exporter without touching the core.

## Consequences
+ A site can run with only the plugins it needs; the AI plugin can simply be absent.
+ A plugin's kind and permissions are visible in its manifest and checked at load time.
+ The read-only rule is enforceable: plugins declare `readOnly: true` and a test scans them for write methods.
- A stable plugin interface must be designed and kept compatible; changing it costs every plugin.
- A plugin runs inside the core's process, so a bad plugin can still crash or stall it; real isolation (option C) is not provided.
- More files and a manifest per plugin, which is overhead for the first few plugins.

## Revisit when
A third-party (outside) developer wants to write a plugin, or a plugin crashing the core happens in the field.
