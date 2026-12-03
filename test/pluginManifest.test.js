const test = require('node:test');
const assert = require('node:assert');
const { validateManifest } = require('../src/core/pluginManifest');

const good = { name: 'modbus-driver', version: '0.1.0', kind: 'driver', api: 'plugin-api/1', readOnly: true, main: 'index.js' };

test('a good manifest has no problems', () => assert.deepStrictEqual(validateManifest(good), []));

test('every rule is enforced', () => {
    const bad = (patch) => validateManifest({ ...good, ...patch }).join(' | ');
    assert.match(bad({ name: 'Bad Name' }), /name must be/);
    assert.match(bad({ version: '1' }), /version must/);
    assert.match(bad({ kind: 'database' }), /kind must be one of/);
    assert.match(bad({ api: 'plugin-api/2' }), /api must be/);
    assert.match(bad({ readOnly: false }), /readOnly must be true/);
    assert.match(bad({ readOnly: undefined }), /readOnly must be true/);
    assert.match(bad({ main: '../evil.js' }), /relative path/);
    assert.match(bad({ kind: 'ai', defaultEnabled: true }), /off by default/);
    assert.deepStrictEqual(validateManifest({ ...good, kind: 'ai' }), []);
    assert.deepStrictEqual(validateManifest(null), ['the manifest must be an object']);
});
