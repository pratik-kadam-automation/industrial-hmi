'use strict';
// siteModelStore.js — keeps the site model on disk: one file per revision, validated before it is saved, never rewritten, with an audit trail.
/*
 * Folder layout (inside the directory you give it):
 *   current.json            the latest revision (a copy of the newest file in revisions/)
 *   revisions/rev-0001.json one file per saved revision; never edited or deleted by this code
 *   audit.log               one JSON line per change: { at, by, action, revision, note }
 * Rules:
 *   - save() refuses an invalid model (src/contracts/siteModel.js, the contracts repo's validator) and refuses a change that would
 *     break an existing screen (every screen is re-checked against the new model).
 *   - the store sets revision (previous + 1), updated_at and updated_by; a caller cannot choose them.
 *   - rollback() never rewrites history: it saves the old content as a NEW revision.
 *   - writes are atomic (temp file, then rename). A damaged file is moved aside as *.corrupt-<time>, never deleted.
 *   - a file of an unknown schema is refused and never overwritten.
 * One writer at a time inside the process (an internal queue); two PROGRAMS must not share one folder.
 */
const fs = require('fs');
const path = require('path');
const { validateSiteModel } = require('../contracts/siteModel');
const { validateScreen } = require('../contracts/screen');

const pad = (n) => String(n).padStart(4, '0');
const clone = (x) => JSON.parse(JSON.stringify(x));

class StoreError extends Error {
    constructor(message, problems = []) { super(message); this.name = 'StoreError'; this.problems = problems; }
}

function writeAtomic(file, text) {
    const tmp = `${file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, text);
    fs.renameSync(tmp, file);
}

class SiteModelStore {
    constructor(dir, { now = () => new Date() } = {}) {
        this.dir = dir; this.now = now;
        this.revDir = path.join(dir, 'revisions');
        this.chain = Promise.resolve();
        fs.mkdirSync(this.revDir, { recursive: true });
        this.model = this.load();
    }

    /** Reads the newest revision. A damaged newest file is moved aside and the one before it is used. */
    load() {
        const files = fs.readdirSync(this.revDir).filter((f) => /^rev-\d{4}\.json$/.test(f)).sort().reverse();
        for (const f of files) {
            const full = path.join(this.revDir, f);
            let m;
            try { m = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (e) { this.moveAside(full); continue; }
            if (!m || m.schema !== 'site-model/1') throw new StoreError(`${f} has an unknown schema; refusing to open the folder (nothing was changed)`);
            return m;
        }
        return null;
    }

    moveAside(file) {
        const dest = `${file}.corrupt-${this.now().toISOString().replace(/[:.]/g, '-')}`;
        fs.renameSync(file, dest);
        this.audit({ action: 'corrupt-file-moved-aside', note: path.basename(dest) });
    }

    audit(entry) {
        fs.appendFileSync(path.join(this.dir, 'audit.log'), JSON.stringify({ at: this.now().toISOString(), ...entry }) + '\n');
    }

    current() { return this.model ? clone(this.model) : null; }

    revisions() {
        return fs.readdirSync(this.revDir).filter((f) => /^rev-\d{4}\.json$/.test(f)).sort().map((f) => {
            const m = JSON.parse(fs.readFileSync(path.join(this.revDir, f), 'utf8'));
            return { revision: m.revision, updated_at: m.updated_at, updated_by: m.updated_by };
        });
    }

    get(revision) {
        const f = path.join(this.revDir, `rev-${pad(revision)}.json`);
        if (!fs.existsSync(f)) throw new StoreError(`revision ${revision} does not exist`);
        return JSON.parse(fs.readFileSync(f, 'utf8'));
    }

    auditLog() {
        const f = path.join(this.dir, 'audit.log');
        return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    }

    /** Queue one change at a time. */
    exclusive(fn) {
        const run = this.chain.then(fn, fn);
        this.chain = run.catch(() => {});
        return run;
    }

    /**
     * Saves model as the next revision. opts: { by (required), screens: [screen documents to re-check], action, note }.
     * Resolves with the saved model. Rejects with a StoreError whose .problems lists everything wrong; nothing is written then.
     */
    save(model, opts = {}) {
        return this.exclusive(async () => this.saveNow(model, opts));
    }

    saveNow(model, { by, screens = [], action = 'save', note = '' } = {}) {
        if (!by || typeof by !== 'string') throw new StoreError('who is saving? "by" is required');
        const next = clone(model);
        next.revision = (this.model ? this.model.revision : 0) + 1;
        next.updated_at = this.now().toISOString().replace(/\.\d+Z$/, 'Z');
        next.updated_by = by;
        const problems = validateSiteModel(next);
        for (const s of screens) for (const pr of validateScreen(s, next)) problems.push(`screen ${s && s.screen_id}: ${pr}`);
        if (problems.length) throw new StoreError(`not saved: ${problems.length} problem(s)`, problems);
        const text = JSON.stringify(next, null, 2) + '\n';
        writeAtomic(path.join(this.revDir, `rev-${pad(next.revision)}.json`), text);
        writeAtomic(path.join(this.dir, 'current.json'), text);
        this.model = next;
        this.audit({ by, action, revision: next.revision, note });
        return clone(next);
    }

    /** Saves the content of an old revision as a new revision (history is never rewritten). */
    rollback(toRevision, opts = {}) {
        return this.exclusive(async () => {
            const old = this.get(toRevision);
            return this.saveNow(old, { ...opts, action: 'rollback', note: `back to revision ${toRevision}${opts.note ? ': ' + opts.note : ''}` });
        });
    }
}

module.exports = { SiteModelStore, StoreError };
