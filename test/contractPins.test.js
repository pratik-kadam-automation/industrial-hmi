// The copies taken from industrial-contracts must be unchanged (src/contracts/PINS.json). Line endings are ignored (Windows checkouts).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const pins = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'contracts', 'PINS.json'), 'utf8'));
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');

test('every copy taken from industrial-contracts matches its pin', () => {
    for (const [file, sha] of Object.entries(pins.files)) assert.strictEqual(hash(file), sha, `${file} was edited here: change it in industrial-contracts, re-copy, update PINS.json`);
});

test('the pins name the source commit', () => assert.match(pins.commit, /^[0-9a-f]{7,}$/));

test('the fixtures are valid with the vendored validators (the copy and the validators agree)', () => {
    const { validateSiteModel } = require('../src/contracts/siteModel');
    const { validateScreen } = require('../src/contracts/screen');
    const model = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'site-model.json'), 'utf8'));
    const screen = JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'screen.json'), 'utf8'));
    assert.deepStrictEqual(validateSiteModel(model), []);
    assert.deepStrictEqual(validateScreen(screen, model), []);
});
