// Runtime: reads the tags of the current site model through driver plugins (read only) and keeps the live values with quality and time.
'use strict';

class Runtime {
    // drivers: { protocol: createDriver(device) } ; intervalMs: poll period
    constructor(store, drivers, { intervalMs = 5000, now = () => new Date(), log = () => {} } = {}) {
        this.store = store; this.drivers = drivers; this.intervalMs = intervalMs; this.now = now; this.log = log;
        this.values = {};        // machine_id -> tag name -> {value, raw, quality, at, error?}
        this.devices = {};       // device id -> {status, error?, at}
        this.timer = null; this.running = false; this.cycle = null;
        this.instances = new Map(); // device id -> driver instance
    }

    live() { return { revision: (this.store.current() || {}).revision || 0, devices: this.devices, values: this.values }; }

    // One pass over every enabled device. Never overlaps with itself; a device that fails does not stop the others.
    pollOnce() {
        if (this.cycle) return this.cycle;
        this.cycle = this._poll().finally(() => { this.cycle = null; });
        return this.cycle;
    }

    async _poll() {
        const model = this.store.current();
        if (!model) return;
        const at = this.now().toISOString();
        const byDevice = {};
        for (const m of model.machines) (byDevice[m.device] = byDevice[m.device] || []).push(m);
        const liveIds = new Set(model.devices.map((d) => d.id));
        for (const id of [...this.instances.keys()]) if (!liveIds.has(id)) await this._drop(id);
        for (const device of model.devices) {
            if (device.enabled === false) { this.devices[device.id] = { status: 'disabled', at }; await this._drop(device.id); continue; }
            await this._pollDevice(device, byDevice[device.id] || [], at);
        }
    }

    async _drop(id) {
        const inst = this.instances.get(id);
        this.instances.delete(id);
        if (inst) { try { await inst.close(); } catch (e) { /* closing a broken link: nothing more to do */ } }
    }

    async _pollDevice(device, machines, at) {
        const make = this.drivers[device.protocol];
        if (!make) { this.devices[device.id] = { status: 'no-driver', error: `no driver plugin for protocol "${device.protocol}"`, at }; return this._markBad(machines, 'no driver', at); }
        try {
            let inst = this.instances.get(device.id);
            if (!inst) { inst = make(device); await inst.connect(); this.instances.set(device.id, inst); }
            for (const m of machines) {
                const results = await inst.read(m.tags.map((t) => ({ name: t.name, address: t.address, datatype: t.datatype, byte_order: t.byte_order })));
                const out = this.values[m.machine_id] = this.values[m.machine_id] || {};
                const byName = new Map(results.map((r) => [r.name, r]));
                for (const t of m.tags) {
                    const r = byName.get(t.name);
                    if (!r || r.error !== undefined) out[t.name] = { value: null, raw: null, quality: 'bad', at, error: (r && r.error) || 'no value returned' };
                    else out[t.name] = { value: scaled(r.raw, t), raw: r.raw, quality: 'good', at };
                }
            }
            this.devices[device.id] = { status: 'ok', at };
        } catch (e) {
            this.devices[device.id] = { status: 'error', error: String(e.message || e), at };
            this.log(`device ${device.id}: ${e.message}`);
            await this._drop(device.id);      // reconnect on the next cycle
            this._markBad(machines, String(e.message || e), at);
        }
    }

    _markBad(machines, reason, at) {
        for (const m of machines) {
            const out = this.values[m.machine_id] = this.values[m.machine_id] || {};
            for (const t of m.tags) out[t.name] = { value: null, raw: null, quality: 'bad', at, error: reason };
        }
    }

    start() {
        if (this.running) return;
        this.running = true;
        const loop = async () => {
            if (!this.running) return;
            try { await this.pollOnce(); } catch (e) { this.log(`poll failed: ${e.message}`); }
            if (this.running) this.timer = setTimeout(loop, this.intervalMs);
        };
        loop();
    }

    async stop() {
        this.running = false;
        clearTimeout(this.timer);
        if (this.cycle) await this.cycle;
        for (const id of [...this.instances.keys()]) await this._drop(id);
    }
}

function scaled(raw, tag) {
    if (typeof raw !== 'number') return raw;
    const v = raw * (tag.scale === undefined ? 1 : tag.scale) + (tag.offset || 0);
    return Math.round(v * 1e6) / 1e6;
}

module.exports = { Runtime, scaled };
