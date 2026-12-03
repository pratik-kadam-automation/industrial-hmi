// Rule 2: no plugin may write to a PLC. Scans plugins/**/*.js (and plugin manifests) for write-style methods and the MC batch-write command.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const PLUGINS = path.join(__dirname, '..', 'plugins');
const FORBIDDEN = [
    /\bwrite_?(single|multiple)?_?(coil|register|registers|holding)s?\b/i,
    /\bwriteTag\b|\bwrite_tag\b|\bsetTagValue\b/,
    /\bwriteNodeValue\b|\bwriteValue\b|\bwrite_value\b/,
    /\bdb_write\b|\bwrite_area\b|\bwriteArea\b/,
    /\bbatch_?write\b/i,
    /0x1401\b|0x1402\b/,             // MC/SLMP batch write commands
    /\bFC\s*(5|6|15|16)\b|function_?code\s*[:=]\s*(5|6|15|16)\b/i,   // Modbus write function codes
];

function files(dir) {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) out.push(...files(p)); else if (/\.js$/.test(e.name)) out.push(p);
    }
    return out;
}

test('no write method or write command appears in any plugin', () => {
    const hits = [];
    for (const f of files(PLUGINS)) {
        const text = fs.readFileSync(f, 'utf8');
        for (const re of FORBIDDEN) if (re.test(text)) hits.push(`${path.relative(PLUGINS, f)}: ${re}`);
    }
    assert.deepStrictEqual(hits, []);
});

test('the guard itself catches a write (self-check)', () => {
    const sample = 'client.writeSingleRegister(1, 5)';
    assert.ok(FORBIDDEN.some((re) => re.test(sample)));
    assert.ok(FORBIDDEN.some((re) => re.test('send(0x1401, data)')));
    assert.ok(!FORBIDDEN.some((re) => re.test('readHoldingRegisters(1, 2)')));
});
