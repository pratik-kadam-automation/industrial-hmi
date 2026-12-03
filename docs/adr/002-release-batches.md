# ADR-002: develop locally, push one batch per release, semver tags
Status:   Accepted
Date:     2026-12-03
Deciders: P. Kadam

## Context
GitHub Free gives limited Actions minutes; CI on every push wastes them. The owner wants lightweight, version-by-version deployment.

## Options
A. Push every change, CI on every push: simple, burns minutes.
B. Work locally, push one branch per release, CI on PR and tags only: fewer runs, less remote safety net.

## Decision
B, with semver tags `vX.Y.Z` (not zero-padded).

## Consequences
+ Few CI runs; each pushed version is one tested, named unit.
- Unpushed work exists only on one machine until released: a lost disk loses it. Push a branch when a day of work would hurt to lose.
- No CI feedback between releases: the local checks must be run by hand before every push.

## Revisit when
Actions usage nears the free limit anyway, or a second developer joins.
