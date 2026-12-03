'use strict';
// screen.js — checks a screen/1 document: canvas, widgets, options per kind, read-only, and (given a site model) that every binding resolves to a suitable tag.
const KINDS = ['label', 'value', 'state_light', 'gauge', 'trend', 'oee_tile'];   // display only: there is deliberately no button, slider or input
const COLOURS = ['ok', 'warn', 'fail', 'off', 'info'];                            // colour TOKENS, so the theme decides the real colours
const NUMERIC = ['int16', 'uint16', 'int32', 'uint32', 'float32', 'float64'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const FORBIDDEN_KEY = /^(write|writable|write_value|onclick|on_click|script|expression|code|eval|url|href|src|html)$/i;
const MAX_SERIES = 4;

function walkKeys(v, path, fn) {
    if (Array.isArray(v)) v.forEach((x, i) => walkKeys(x, `${path}[${i}]`, fn));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { fn(k, `${path}.${k}`); walkKeys(x, `${path}.${k}`, fn); }
}
const isInt = (n) => Number.isInteger(n);

/** Looks a bound tag up in a site model. Returns { tag } or { problem }. */
function findTag(model, b, at) {
    if (!b || !b.machine_id || !b.tag) return { problem: `${at}: a binding needs machine_id and tag` };
    const m = (model.machines || []).find((x) => x.machine_id === b.machine_id);
    if (!m) return { problem: `${at}: machine ${b.machine_id} is not in the site model` };
    const t = (m.tags || []).find((x) => x.name === b.tag);
    if (!t) return { problem: `${at}: tag ${b.tag} is not a tag of machine ${b.machine_id}` };
    return { tag: t };
}

function validateScreen(s, model) {
    const p = [];
    if (!s || typeof s !== 'object') return ['the document must be an object'];
    if (s.schema !== 'screen/1') p.push('schema must be "screen/1"');
    if (typeof s.screen_id !== 'string' || !/^[a-z0-9][a-z0-9-]{1,60}$/.test(s.screen_id)) p.push('screen_id must be lower-case letters, digits and dashes');
    if (!s.name) p.push('name is required');
    if (!isInt(s.revision) || s.revision < 1) p.push('revision must be a whole number from 1');
    if (!isInt(s.site_model_revision) || s.site_model_revision < 1) p.push('site_model_revision must be the whole-number revision of the site model it was built against');
    if (!ISO.test(s.updated_at || '')) p.push('updated_at must be an ISO time ending in Z');
    if (!s.updated_by) p.push('updated_by is required');
    if (s.read_only !== true) p.push('read_only must be true (a screen only displays values)');
    if (s.template !== undefined && !(s.template && s.template.id && s.template.version)) p.push('template, when present, needs id and version');
    walkKeys(s, '$', (k, at) => { if (FORBIDDEN_KEY.test(k)) p.push(`${at}: "${k}" does not exist in a screen (no code, no links, no writes)`); });
    const c = s.canvas;
    if (!c || !isInt(c.width) || !isInt(c.height) || c.width < 200 || c.height < 200 || !isInt(c.grid) || c.grid < 1) p.push('canvas needs whole-number width and height (at least 200) and a grid of at least 1');
    if (model && model.revision !== undefined && s.site_model_revision > model.revision) p.push(`site_model_revision ${s.site_model_revision} is newer than the site model (${model.revision})`);

    const ids = new Set();
    for (const w of s.widgets || []) {
        const at = `widget ${w.id}`;
        if (!w.id || ids.has(w.id)) { p.push(`widget id missing or duplicated: ${w.id}`); continue; }
        ids.add(w.id);
        if (!KINDS.includes(w.kind)) { p.push(`${at}: kind must be one of ${KINDS.join(', ')}`); continue; }
        if (![w.x, w.y, w.w, w.h].every(isInt) || w.x < 0 || w.y < 0 || w.w < 1 || w.h < 1) p.push(`${at}: x, y, w, h must be whole numbers, w and h above 0`);
        else if (c && isInt(c.width) && (w.x + w.w > c.width || w.y + w.h > c.height)) p.push(`${at}: it does not fit on the canvas`);
        const o = w.options || {};
        const bindings = w.kind === 'trend' ? (w.series || []) : (w.kind === 'label' ? [] : [w.bind]);
        if (w.kind === 'label' && !(typeof o.text === 'string' && o.text)) p.push(`${at}: a label needs options.text`);
        if (w.kind === 'trend') {
            if (!Array.isArray(w.series) || !w.series.length || w.series.length > MAX_SERIES) p.push(`${at}: a trend needs 1 to ${MAX_SERIES} series`);
            if (!isInt(o.window_s) || o.window_s < 10 || o.window_s > 86400) p.push(`${at}: options.window_s must be 10 to 86400 seconds`);
        }
        if (w.kind === 'gauge') {
            if (!(typeof o.min === 'number' && typeof o.max === 'number' && o.min < o.max)) p.push(`${at}: a gauge needs numbers options.min below options.max`);
            for (const b of o.bands || []) if (!COLOURS.includes(b.colour) || !(b.from < b.to)) p.push(`${at}: each band needs from below to and a colour token`);
        }
        if (w.kind === 'state_light') {
            if (!Array.isArray(o.states) || !o.states.length) p.push(`${at}: a state light needs options.states`);
            for (const st of o.states || []) if (!COLOURS.includes(st.colour) || st.value === undefined || !st.text) p.push(`${at}: each state needs value, text and a colour token (${COLOURS.join(', ')})`);
        }
        if (w.kind === 'value' && o.decimals !== undefined && !(isInt(o.decimals) && o.decimals >= 0 && o.decimals <= 4)) p.push(`${at}: decimals must be 0 to 4`);
        if (w.kind === 'oee_tile') {
            if (!w.bind || !w.bind.machine_id) p.push(`${at}: an OEE tile binds to a machine_id`);
            else if (model) {
                const m = (model.machines || []).find((x) => x.machine_id === w.bind.machine_id);
                if (!m) p.push(`${at}: machine ${w.bind.machine_id} is not in the site model`);
                else if (!(model.oee || []).some((x) => x.machine_id === m.machine_id)) p.push(`${at}: machine ${m.machine_id} has no OEE mapping in the site model`);
            }
            continue;
        }
        bindings.forEach((b, i) => {
            if (!b) { p.push(`${at}: it needs a bind`); return; }
            if (!model) return;
            const r = findTag(model, b, at + (w.kind === 'trend' ? ` series ${i}` : ''));
            if (r.problem) { p.push(r.problem); return; }
            const numeric = NUMERIC.includes(r.tag.datatype);
            if (['value', 'gauge', 'trend'].includes(w.kind) && !numeric) p.push(`${at}: tag ${b.tag} is not numeric`);
            if (w.kind === 'state_light' && !(r.tag.role === 'state' || r.tag.role === 'alarm' || r.tag.datatype === 'bool')) p.push(`${at}: a state light needs a tag with role state or alarm, or a bool`);
        });
    }
    return p;
}

module.exports = { validateScreen, KINDS, COLOURS };
