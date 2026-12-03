# CLAUDE.md: read this first (industrial-hmi)

Rules and state for anyone working in this repo, by hand or with an assistant. Owner: P. Kadam. Keep it current in the same pull request as any change.

## What this is
The on-prem configuration + HMI/SCADA platform (Node). It reads data through plugins, stores it locally, lets an engineer configure tags and build screens, and can send data to a server. See `docs/ARCHITECTURE.md`.

## Standing rules
1. **Private repo, synthetic data only.** Clients `acme`, gateways `GW_ACME_001_000001`, addresses 127.0.0.1. No real client, site, machine or tag names, IPs, passwords, tokens or keys. Screenshots and videos live in `media/` on a PC and are never committed.
2. **Read-only toward PLCs.** No plugin may write to a PLC. `test/readOnlyGuard.test.js` fails when a write method appears in `plugins/`. Writing from an HMI is a separate decision that needs the owner and an ADR (safety, liability).
3. **Own code only.** Reference products (Next HMI, others) are for ideas. Do not copy code from AGPL or other licensed projects into this repo. Record what you looked at in `docs/REFERENCES.md`.
4. **The data formats come from `industrial-contracts`.** A format is changed there first, never here. Keep your fixture copy identical (`node scripts/check-consumer.js` in that repo).
5. **Works without internet.** AI plugins are optional, off by default, and receive only redacted data that a person approved (the evidence pattern in ProtoProbe). No key, no AI call.
6. **Separate identities.** Its own MQTT credentials and client ID in every environment, never production's. Never run it on the production VM, never touch OpenVPN.
7. Everything goes through a pull request from a branch. No force-push. The owner merges and pushes version tags himself.
8. **Report honestly** what was tested: say "tested with fakes only" when it was.
9. Keep the record current in the same PR: `docs/STATE.md`, `docs/CHANGELOG.md`, and an ADR for a decision with a trade-off (non-empty Consequences).

## Checks before a PR
    node scripts/check.js
    npm test

## State
See `docs/STATE.md`.
