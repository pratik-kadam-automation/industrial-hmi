'use strict';
// siteModel.js — checks a site-model/1 document: structure, unique ids, every reference resolves, no secrets, read-only. Returns a list of problems.
const LEVELS = ['site', 'area', 'line', 'machine'];                       // ISA-95 style asset levels, top to bottom
const PROTOCOLS = ['mc', 's7', 'modbus_tcp', 'modbus_rtu', 'bacnet', 'opcua']; // the plc-catalog/1 pack protocols; opcua is NOT in plc-catalog/1 yet
const ROLES = ['state', 'counter', 'setpoint', 'measurement', 'alarm', 'text', 'ignore'];   // ProtoProbe's roles; "setpoint" means a setpoint VALUE that is READ
const DATATYPES = ['bool', 'int16', 'uint16', 'int32', 'uint32', 'float32', 'float64', 'string'];
const SECRET_KEY = /pass(word|wd)?|secret|token|api_?key|private/i;
const WRITE_KEY = /^(write|writable|write_value|setpoint_write|writeback)$/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function walkKeys(v, path, fn) {
    if (Array.isArray(v)) v.forEach((x, i) => walkKeys(x, `${path}[${i}]`, fn));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { fn(k, `${path}.${k}`); walkKeys(x, `${path}.${k}`, fn); }
}

function validateSiteModel(m) {
    const p = [];
    if (!m || typeof m !== 'object') return ['the document must be an object'];
    if (m.schema !== 'site-model/1') p.push('schema must be "site-model/1"');
    if (!Number.isInteger(m.revision) || m.revision < 1) p.push('revision must be a whole number from 1');
    if (!ISO.test(m.updated_at || '')) p.push('updated_at must be an ISO time ending in Z');
    if (typeof m.updated_by !== 'string' || !m.updated_by) p.push('updated_by is required');
    if (m.read_only !== true) p.push('read_only must be true (no tag is ever written to a PLC)');
    if (!m.site || !m.site.client || !m.site.deployment_id) p.push('site needs client and deployment_id');
    walkKeys(m, '$', (k, at) => {
        if (SECRET_KEY.test(k) && !/_ref$/.test(k)) p.push(`${at}: a field named like a secret; secrets never go in the model (use a *_ref name)`);
        if (WRITE_KEY.test(k)) p.push(`${at}: write fields do not exist in this model (read only)`);
    });

    const assets = new Map();
    for (const a of m.assets || []) {
        if (!a.id || assets.has(a.id)) { p.push(`asset id missing or duplicated: ${a.id}`); continue; }
        if (!LEVELS.includes(a.level)) p.push(`asset ${a.id}: level must be one of ${LEVELS.join(', ')}`);
        assets.set(a.id, a);
    }
    for (const a of assets.values()) {
        if (a.parent === null || a.parent === undefined) { if (a.level !== 'site') p.push(`asset ${a.id}: only a site may have no parent`); continue; }
        const par = assets.get(a.parent);
        if (!par) p.push(`asset ${a.id}: parent ${a.parent} does not exist`);
        else if (LEVELS.indexOf(par.level) >= LEVELS.indexOf(a.level)) p.push(`asset ${a.id}: a ${a.level} cannot sit under a ${par.level}`);
    }

    const devices = new Map();
    for (const d of m.devices || []) {
        if (!d.id || devices.has(d.id)) { p.push(`device id missing or duplicated: ${d.id}`); continue; }
        if (!PROTOCOLS.includes(d.protocol)) p.push(`device ${d.id}: protocol must be one of ${PROTOCOLS.join(', ')}`);
        if (!d.host) p.push(`device ${d.id}: host is required`);
        devices.set(d.id, d);
    }

    const ids = new Set();
    for (const mc of m.machines || []) {
        if (!mc.machine_id || ids.has(mc.machine_id)) { p.push(`machine_id missing or duplicated: ${mc.machine_id}`); continue; }
        ids.add(mc.machine_id);
        const a = assets.get(mc.asset);
        if (!a) p.push(`machine ${mc.machine_id}: asset ${mc.asset} does not exist`);
        else if (a.level !== 'machine') p.push(`machine ${mc.machine_id}: its asset must be at level machine`);
        if (!devices.has(mc.device)) p.push(`machine ${mc.machine_id}: device ${mc.device} does not exist`);
        const names = new Set();
        for (const t of mc.tags || []) {
            const at = `machine ${mc.machine_id} tag ${t.name}`;
            if (!t.name || names.has(t.name)) { p.push(`${at}: name missing or duplicated`); continue; }
            names.add(t.name);
            if (!t.address) p.push(`${at}: address is required`);
            if (!DATATYPES.includes(t.datatype)) p.push(`${at}: datatype must be one of ${DATATYPES.join(', ')}`);
            if (!ROLES.includes(t.role)) p.push(`${at}: role must be one of ${ROLES.join(', ')}`);
        }
    }
    const mById = new Map((m.machines || []).map((x) => [x.machine_id, x]));
    for (const o of m.oee || []) {
        const mc = mById.get(o.machine_id);
        if (!mc) { p.push(`oee: machine ${o.machine_id} does not exist`); continue; }
        const have = new Map((mc.tags || []).map((t) => [t.name, t]));
        for (const f of ['run_state_tag', 'good_count_tag', 'reject_count_tag']) {
            if (o[f] === undefined || o[f] === null) continue;
            const t = have.get(o[f]);
            if (!t) p.push(`oee ${o.machine_id}: ${f} ${o[f]} is not a tag of that machine`);
            else if (f === 'run_state_tag' && t.role !== 'state') p.push(`oee ${o.machine_id}: run_state_tag must have role state`);
            else if (f !== 'run_state_tag' && t.role !== 'counter') p.push(`oee ${o.machine_id}: ${f} must have role counter`);
        }
        if (o.ideal_cycle_s !== undefined && !(Number(o.ideal_cycle_s) > 0)) p.push(`oee ${o.machine_id}: ideal_cycle_s must be above 0`);
    }
    return p;
}

module.exports = { validateSiteModel, LEVELS, PROTOCOLS, ROLES, DATATYPES };
