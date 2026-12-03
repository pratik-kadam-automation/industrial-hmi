'use strict';
// check.js — before every PR and in CI: key docs exist, no secret-looking text, no media or databases committed, JS parses.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const problems = [];
for (const f of ['README.md', 'CLAUDE.md', 'docs/ARCHITECTURE.md', 'docs/STATE.md', 'docs/CHANGELOG.md', 'docs/REFERENCES.md', 'docs/adr/001-plugin-architecture.md']) {
    if (!fs.existsSync(path.join(ROOT, f))) problems.push(`missing ${f}`);
}
const adr = fs.readFileSync(path.join(ROOT, 'docs/adr/001-plugin-architecture.md'), 'utf8');
if (!/## Consequences[\s\S]*\n- \S/.test(adr)) problems.push('ADR-001 needs a non-empty Consequences "-" list');
const SECRET = new RegExp('(-----BEGIN [A-Z ]*PRIVATE KEY|AK' + 'IA[0-9A-Z]{16})');
const MEDIA = /\.(mp4|mov|mkv|webm|png|jpe?g|gif|sqlite|db)$/i;
(function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['.git', 'node_modules'].includes(e.name)) continue;
        const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
        if (e.isDirectory()) { walk(p); continue; }
        if (MEDIA.test(e.name) || (rel.startsWith('media/') && rel !== 'media/README.md')) {
            let tracked = true;
            try { tracked = execFileSync('git', ['ls-files', '--error-unmatch', rel], { cwd: ROOT, stdio: 'pipe' }).length >= 0; } catch (err) { tracked = false; }
            if (tracked) problems.push(`media or database file is committed: ${rel}`);
        }
        if (/\.(js|json|md|yml)$/.test(e.name)) {
            const t = fs.readFileSync(p, 'utf8');
            if (SECRET.test(t)) problems.push(`secret-looking text in ${rel}`);
            if (e.name.endsWith('.js')) { try { execFileSync(process.execPath, ['--check', p], { stdio: 'pipe' }); } catch (err) { problems.push(`syntax error in ${rel}`); } }
        }
    }
}(ROOT));
if (problems.length) { console.error(problems.map((p) => '  FAIL ' + p).join('\n')); process.exit(1); }
console.log('check passed');
