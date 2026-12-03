# ADR-003: site model store as JSON files, one per revision
Status:   Accepted
Date:     2026-12-03
Deciders: P. Kadam

## Context
The site model must be versioned, auditable, roll-back-able, work offline and be easy to inspect or copy by an engineer on site.

## Options
A. JSON file per revision plus an audit log: readable, diffable, trivial backup.
B. SQLite: queries and transactions, but opaque and needs a native module.

## Decision
A. Revisions are never edited; rollback writes a new revision.

## Consequences
+ Human-readable, copy-and-restore backup, no native dependency.
- No indexed queries; history grows as full copies (fine at site-model size, review if a model exceeds a few MB).
- Atomicity relies on temp-file + rename and a single process: two processes on one folder are not supported.

## Revisit when
A model exceeds a few MB or multi-user concurrent editing is needed.
