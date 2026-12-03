// The site-model store: validation, revisions, rollback, screens that must not break, atomic writes, damaged files. Real temporary folders, no network.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SiteModelStore, StoreError } = require('../src/core/siteModelStore');

const model = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'site-model.json'), 'utf8'));
const screen = () => { const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'screen.json'), 'utf8')); s.site_model_revision = 1; return s; };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sm-store-'));
let tick = 0;
const clock = () => new Date(Date.UTC(2026, 11, 3, 8, 0, tick++));

test('a new folder is empty; the first save is revision 1 and the store sets revision, time and author itself', async () => {
    const s = new SiteModelStore(tmp(), { now: clock });
    assert.strictEqual(s.current(), null);
    const m = model(); m.revision = 99; m.updated_by = 'someone-else';
    const saved = await s.save(m, { by: 'engineer-1' });
    assert.strictEqual(saved.revision, 1);
    assert.strictEqual(saved.updated_by, 'engineer-1');
    assert.match(saved.updated_at, /^2026-12-03T08:00:\d\dZ$/);
    assert.deepStrictEqual(s.revisions().map((r) => r.revision), [1]);
});

test('an invalid model is refused with every problem listed, and nothing is written', async () => {
    const d = tmp(); const s = new SiteModelStore(d, { now: clock });
    const bad = model(); bad.machines[0].device = 'nope'; bad.read_only = false;
    await assert.rejects(s.save(bad, { by: 'e' }), (e) => e instanceof StoreError && e.problems.length === 2 && /device nope/.test(e.problems.join()));
    assert.strictEqual(fs.readdirSync(path.join(d, 'revisions')).length, 0);
    assert.strictEqual(s.current(), null);
    await assert.rejects(s.save(model(), {}), /"by" is required/);
});

test('revisions count up, are kept as files, and survive a restart (a new store on the same folder)', async () => {
    const d = tmp(); const s = new SiteModelStore(d, { now: clock });
    await s.save(model(), { by: 'a' });
    const m2 = model(); m2.machines[0].name = 'CCM strand 1 (renamed)';
    await s.save(m2, { by: 'b' });
    const again = new SiteModelStore(d, { now: clock });
    assert.strictEqual(again.current().revision, 2);
    assert.strictEqual(again.current().machines[0].name, 'CCM strand 1 (renamed)');
    assert.deepStrictEqual(again.revisions().map((r) => [r.revision, r.updated_by]), [[1, 'a'], [2, 'b']]);
    assert.strictEqual(again.get(1).machines[0].name, 'CCM strand 1');
});

test('rollback saves the old content as a NEW revision; history is never rewritten', async () => {
    const s = new SiteModelStore(tmp(), { now: clock });
    await s.save(model(), { by: 'a' });
    const m2 = model(); m2.machines[0].name = 'changed';
    await s.save(m2, { by: 'b' });
    const back = await s.rollback(1, { by: 'c', note: 'the rename was wrong' });
    assert.strictEqual(back.revision, 3);
    assert.strictEqual(back.machines[0].name, 'CCM strand 1');
    assert.strictEqual(s.get(2).machines[0].name, 'changed');
    assert.match(s.auditLog().pop().note, /back to revision 1: the rename was wrong/);
    await assert.rejects(s.rollback(9, { by: 'c' }), /revision 9 does not exist/);
});

test('a change that would break an existing screen is refused, and allowed once the screen no longer uses the tag', async () => {
    const s = new SiteModelStore(tmp(), { now: clock });
    await s.save(model(), { by: 'a' });
    const m2 = model(); m2.machines[0].tags = m2.machines[0].tags.filter((t) => t.name !== 'Casting_Speed');
    m2.oee = [];
    await assert.rejects(s.save(m2, { by: 'b', screens: [screen()] }), (e) => /screen ccm-overview/.test(e.problems.join()) && /Casting_Speed/.test(e.problems.join()));
    assert.strictEqual(s.current().revision, 1);
    const sc = screen(); sc.widgets = sc.widgets.filter((w) => !['speed', 'trend', 'oee'].includes(w.id));
    const ok = await s.save(m2, { by: 'b', screens: [sc] });
    assert.strictEqual(ok.revision, 2);
});

test('the audit log records who did what, in order', async () => {
    const s = new SiteModelStore(tmp(), { now: clock });
    await s.save(model(), { by: 'a', note: 'first import' });
    await s.rollback(1, { by: 'b' });
    assert.deepStrictEqual(s.auditLog().map((e) => [e.by, e.action, e.revision]), [['a', 'save', 1], ['b', 'rollback', 2]]);
});

test('two saves started together are queued: revisions stay 1, 2 with no gap or overwrite', async () => {
    const s = new SiteModelStore(tmp(), { now: clock });
    const [a, b] = await Promise.all([s.save(model(), { by: 'a' }), s.save(model(), { by: 'b' })]);
    assert.deepStrictEqual([a.revision, b.revision], [1, 2]);
});

test('a damaged newest file is moved aside (never deleted) and the revision before it is used', async () => {
    const d = tmp(); const s = new SiteModelStore(d, { now: clock });
    await s.save(model(), { by: 'a' });
    await s.save(model(), { by: 'b' });
    fs.writeFileSync(path.join(d, 'revisions', 'rev-0002.json'), '{ not json');
    const again = new SiteModelStore(d, { now: clock });
    assert.strictEqual(again.current().revision, 1);
    assert.ok(fs.readdirSync(path.join(d, 'revisions')).some((f) => f.startsWith('rev-0002.json.corrupt-')));
    assert.ok(again.auditLog().some((e) => e.action === 'corrupt-file-moved-aside'));
});

test('a file of an unknown schema is refused and left untouched', () => {
    const d = tmp(); fs.mkdirSync(path.join(d, 'revisions'));
    const f = path.join(d, 'revisions', 'rev-0001.json');
    fs.writeFileSync(f, JSON.stringify({ schema: 'site-model/2', revision: 1 }));
    assert.throws(() => new SiteModelStore(d), /unknown schema/);
    assert.strictEqual(JSON.parse(fs.readFileSync(f, 'utf8')).schema, 'site-model/2');
});

test('a failed save leaves current.json and the files exactly as they were', async () => {
    const d = tmp(); const s = new SiteModelStore(d, { now: clock });
    await s.save(model(), { by: 'a' });
    const before = fs.readFileSync(path.join(d, 'current.json'), 'utf8');
    const bad = model(); bad.devices[0].password = 'x';
    await assert.rejects(s.save(bad, { by: 'b' }));
    assert.strictEqual(fs.readFileSync(path.join(d, 'current.json'), 'utf8'), before);
    assert.deepStrictEqual(fs.readdirSync(path.join(d, 'revisions')), ['rev-0001.json']);
});
