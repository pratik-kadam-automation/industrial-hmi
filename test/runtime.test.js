// Runtime with the simulator driver and fake drivers; a real store in a temp folder, a fake clock.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SiteModelStore } = require('../src/core/siteModelStore');
const { Runtime, scaled } = require('../src/runtime/runtime');
const { validateManifest } = require('../src/core/pluginManifest');
const sim = require('../plugins/drivers/simulator');

const base = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'site-model.json'), 'utf8'));
async function setup(edit) {
    const store = new SiteModelStore(fs.mkdtempSync(path.join(os.tmpdir(), 'rt-')));
    const m = base(); m.devices[0].protocol = 'mc'; if (edit) edit(m);
    await store.save(m, { by: 't' });
    return store;
}
const fixedNow = () => new Date(Date.UTC(2026, 11, 4, 8, 0, 0));
const simDrivers = { mc: (d) => sim.createDriver(d, { clock: () => 1000000 }) };

test('the simulator plugin has a valid manifest', () => {
    assert.deepStrictEqual(validateManifest(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'plugins', 'drivers', 'simulator', 'manifest.json'), 'utf8'))), []);
});

test('scaling: value = raw * scale + offset; non-numbers pass through', () => {
    assert.strictEqual(scaled(123, { scale: 0.1, offset: 1 }), 13.3);
    assert.strictEqual(scaled(5, {}), 5);
    assert.strictEqual(scaled(true, { scale: 3 }), true);
});

test('one poll fills a value, quality and time for every tag of every machine', async () => {
    const store = await setup();
    const rt = new Runtime(store, simDrivers, { now: fixedNow });
    await rt.pollOnce();
    const live = rt.live();
    assert.strictEqual(live.revision, 1);
    assert.strictEqual(live.devices.plc1.status, 'ok');
    const tags = live.values.MC_CCM_001;
    assert.deepStrictEqual(Object.keys(tags).sort(), ['Billet_Count', 'Casting_Speed', 'Mould_Level', 'Run_State']);
    for (const v of Object.values(tags)) { assert.strictEqual(v.quality, 'good'); assert.strictEqual(v.at, '2026-12-04T08:00:00.000Z'); }
    await rt.stop();
});

test('a tag the driver cannot read is bad with the reason; the others stay good', async () => {
    const store = await setup((m) => { m.machines[0].tags[0].address = 'X999'; });
    const rt = new Runtime(store, simDrivers, { now: fixedNow });
    await rt.pollOnce();
    const t = rt.live().values.MC_CCM_001;
    assert.strictEqual(t.Casting_Speed.quality, 'bad');
    assert.match(t.Casting_Speed.error, /does not exist/);
    assert.strictEqual(t.Mould_Level.quality, 'good');
    await rt.stop();
});

test('a device that cannot connect: error status, tags bad, and it retries on the next cycle', async () => {
    const store = await setup((m) => { m.devices[0].host = 'fail'; });
    const rt = new Runtime(store, simDrivers, { now: fixedNow });
    await rt.pollOnce();
    assert.strictEqual(rt.live().devices.plc1.status, 'error');
    assert.strictEqual(rt.live().values.MC_CCM_001.Run_State.quality, 'bad');
    const m = base(); m.devices[0].protocol = 'mc';       // fixed host
    await store.save(m, { by: 't' });
    await rt.pollOnce();
    assert.strictEqual(rt.live().devices.plc1.status, 'ok');
    assert.strictEqual(rt.live().revision, 2);
    await rt.stop();
});

test('no driver for the protocol is reported in words, not a crash', async () => {
    const store = await setup();
    const rt = new Runtime(store, {}, { now: fixedNow });
    await rt.pollOnce();
    assert.match(rt.live().devices.plc1.error, /no driver plugin for protocol "mc"/);
});

test('a disabled device is not polled and its driver is closed', async () => {
    let closed = 0, reads = 0;
    const drivers = { mc: () => ({ connect: async () => {}, read: async (t) => { reads++; return t.map((x) => ({ name: x.name, raw: 1 })); }, close: async () => { closed++; } }) };
    const store = await setup();
    const rt = new Runtime(store, drivers, { now: fixedNow });
    await rt.pollOnce();
    assert.strictEqual(reads, 1);
    const m = base(); m.devices[0].protocol = 'mc'; m.devices[0].enabled = false;
    await store.save(m, { by: 't' });
    await rt.pollOnce();
    assert.strictEqual(reads, 1);
    assert.strictEqual(closed, 1);
    assert.strictEqual(rt.live().devices.plc1.status, 'disabled');
});

test('two pollOnce calls at once share one cycle (no overlapping reads)', async () => {
    let reads = 0;
    const drivers = { mc: () => ({ connect: async () => {}, read: async (t) => { reads++; await new Promise((r) => setTimeout(r, 20)); return t.map((x) => ({ name: x.name, raw: 1 })); }, close: async () => {} }) };
    const rt = new Runtime(await setup(), drivers, { now: fixedNow });
    await Promise.all([rt.pollOnce(), rt.pollOnce()]);
    assert.strictEqual(reads, 1);
});

test('start polls repeatedly and stop ends it and closes the drivers', async () => {
    let reads = 0, closed = 0;
    const drivers = { mc: () => ({ connect: async () => {}, read: async (t) => { reads++; return t.map((x) => ({ name: x.name, raw: 1 })); }, close: async () => { closed++; } }) };
    const rt = new Runtime(await setup(), drivers, { intervalMs: 10 });
    rt.start();
    await new Promise((r) => setTimeout(r, 120));
    await rt.stop();
    const n = reads;
    assert.ok(n >= 2, `polled ${n} times`);
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(reads, n);
    assert.strictEqual(closed, 1);
});
