# Releasing (versions and how often we push)

Work is done and tested **locally**; GitHub gets one batch per release, so CI (Actions minutes) runs rarely.

- **Version = `MAJOR.MINOR.PATCH` (semver), tag `vMAJOR.MINOR.PATCH`**, e.g. `v0.1.0`, `v0.2.3`. No zero-padded parts (`1.02.12` is not valid semver and sorts wrongly).
- `0.x.y` = built and tested locally, not field-tested. `1.0.0` = first version an engineer can use on site.
- PATCH = fix, MINOR = new feature, MAJOR = a change that breaks a saved file or a plugin (then a new contract/plugin-api version too).
- `package.json` `version` is raised in the same PR as the change; the tag equals `v` + that version; the owner pushes the tag.
- Flow: branch locally, commit as often as you like (nothing is pushed), run `node scripts/check.js` and `npm test` locally, push ONE branch per release, open ONE PR, merge, owner tags.
- CI runs on pull requests and `v*` tags only, not on every push.
- Every release gets a `docs/CHANGELOG.md` entry headed with its version.
