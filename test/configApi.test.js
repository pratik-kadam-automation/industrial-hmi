// The config API over a real store in a temp folder and a real local HTTP server.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SiteModelStore } = require('../src/core/siteModelStore');
const { startConfigApi } = require('../src/core/configApi');

const model = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'site-model.json'), 'utf8'));
async function setup(token) {
    const store = new SiteModelStore(fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-api-')));
    const server = await startConfigApi(store, { token });
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (method, p, body, tok) => {
        const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
        return { status: r.status, body: await r.json() };
    };
    return { store, server, call };
}

test('read-only when no token is configured: reads work, writes are 403', async () => {
    const { server, call } = await setup('');
    try {
        assert.strictEqual((await call('GET', '/api/site-model')).status, 404);
        assert.strictEqual((await call('PUT', '/api/site-model', { model: model(), by: 'a' }, 'x')).status, 403);
    } finally { server.close(); }
});

test('a write needs the right token; a good write is a new revision and shows in history and audit', async () => {
    const { server, call } = await setup('s3cret-test-token');
    try {
        assert.strictEqual((await call('PUT', '/api/site-model', { model: model(), by: 'a' })).status, 401);
        assert.strictEqual((await call('PUT', '/api/site-model', { model: model(), by: 'a' }, 'wrong')).status, 401);
        const ok = await call('PUT', '/api/site-model', { model: model(), by: 'eng-1', note: 'first' }, 's3cret-test-token');
        assert.strictEqual(ok.status, 200);
        assert.strictEqual(ok.body.revision, 1);
        assert.strictEqual((await call('GET', '/api/site-model')).body.updated_by, 'eng-1');
        assert.strictEqual((await call('GET', '/api/site-model/revisions')).body.length, 1);
        assert.strictEqual((await call('GET', '/api/site-model/revisions/1')).status, 200);
        assert.strictEqual((await call('GET', '/api/site-model/revisions/7')).status, 404);
        assert.strictEqual((await call('GET', '/api/audit')).body[0].by, 'eng-1');
    } finally { server.close(); }
});

test('an invalid model is 422 with the problems listed; rollback works over the API', async () => {
    const { server, call } = await setup('tok');
    try {
        const bad = model(); bad.machines[0].device = 'nope';
        const r = await call('PUT', '/api/site-model', { model: bad, by: 'a' }, 'tok');
        assert.strictEqual(r.status, 422);
        assert.match(r.body.problems.join(), /device nope/);
        await call('PUT', '/api/site-model', { model: model(), by: 'a' }, 'tok');
        const m2 = model(); m2.machines[0].name = 'renamed';
        await call('PUT', '/api/site-model', { model: m2, by: 'a' }, 'tok');
        const back = await call('POST', '/api/site-model/rollback', { to: 1, by: 'a' }, 'tok');
        assert.strictEqual(back.body.revision, 3);
        assert.strictEqual(back.body.machines[0].name, 'CCM strand 1');
        assert.strictEqual((await call('POST', '/api/site-model/rollback', { to: 99, by: 'a' }, 'tok')).status, 422);
    } finally { server.close(); }
});

test('broken JSON is 400, an oversized body is refused, unknown paths and methods are 404', async () => {
    const { server, call } = await setup('tok');
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        const r = await fetch(base + '/api/site-model', { method: 'PUT', headers: { authorization: 'Bearer tok' }, body: '{ nope' });
        assert.strictEqual(r.status, 400);
        assert.strictEqual((await call('GET', '/api/nothing')).status, 404);
        assert.strictEqual((await call('DELETE', '/api/site-model', undefined, 'tok')).status, 404);
        const big = await fetch(base + '/api/site-model', { method: 'PUT', headers: { authorization: 'Bearer tok' }, body: JSON.stringify({ x: 'a'.repeat(3 * 1024 * 1024) }) }).then((x) => x.status, () => 'closed');
        assert.ok(big === 413 || big === 'closed');
    } finally { server.close(); }
});

test('the server listens on 127.0.0.1 only by default', async () => {
    const { server } = await setup('tok');
    try { assert.strictEqual(server.address().address, '127.0.0.1'); } finally { server.close(); }
});
