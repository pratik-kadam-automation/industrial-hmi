// Local HTTP API over the site model store: read for anyone who can reach it, write only with a bearer token (no token configured = read-only).
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { StoreError } = require('./siteModelStore');

const MAX_BODY = 2 * 1024 * 1024;

function tokenOk(header, token) {
    if (!token) return false;
    const m = /^Bearer (.+)$/.exec(header || '');
    if (!m) return false;
    const a = crypto.createHash('sha256').update(m[1]).digest();
    const b = crypto.createHash('sha256').update(token).digest();
    return crypto.timingSafeEqual(a, b);
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let size = 0; const chunks = [];
        req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
        req.on('end', () => {
            try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null')); } catch (e) { reject(Object.assign(new Error('body is not valid JSON'), { status: 400 })); }
        });
        req.on('error', reject);
    });
}

function createConfigApi(store, { token = '' } = {}) {
    const send = (res, status, obj) => { const b = JSON.stringify(obj); res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(b); };
    return async function handler(req, res) {
        try {
            const url = new URL(req.url, 'http://localhost');
            const p = url.pathname.replace(/\/+$/, '') || '/';
            if (req.method === 'GET') {
                if (p === '/api/site-model') { const m = store.current(); return m ? send(res, 200, m) : send(res, 404, { error: 'no site model saved yet' }); }
                if (p === '/api/site-model/revisions') return send(res, 200, store.revisions());
                const r = /^\/api\/site-model\/revisions\/(\d+)$/.exec(p);
                if (r) { let m = null; try { m = store.get(Number(r[1])); } catch (e) { if (!(e instanceof StoreError)) throw e; } return m ? send(res, 200, m) : send(res, 404, { error: `revision ${r[1]} does not exist` }); }
                if (p === '/api/audit') return send(res, 200, store.auditLog());
                return send(res, 404, { error: 'not found' });
            }
            if (req.method === 'PUT' && p === '/api/site-model' || req.method === 'POST' && p === '/api/site-model/rollback') {
                if (!token) return send(res, 403, { error: 'this instance is read-only (no API token configured)' });
                if (!tokenOk(req.headers.authorization, token)) return send(res, 401, { error: 'missing or wrong token' });
                const body = await readBody(req);
                if (!body || typeof body !== 'object') return send(res, 400, { error: 'JSON object expected' });
                if (p === '/api/site-model') {
                    const saved = await store.save(body.model, { by: body.by, note: body.note, screens: body.screens });
                    return send(res, 200, saved);
                }
                const saved = await store.rollback(body.to, { by: body.by, note: body.note });
                return send(res, 200, saved);
            }
            return send(res, 404, { error: 'not found' });
        } catch (e) {
            if (e instanceof StoreError) return send(res, 422, { error: e.message, problems: e.problems });
            if (e.status) return send(res, e.status, { error: e.message });
            return send(res, 500, { error: 'internal error' });
        }
    };
}

// Listens on 127.0.0.1 unless a host is given on purpose.
function startConfigApi(store, { port = 0, host = '127.0.0.1', token = '' } = {}) {
    const server = http.createServer(createConfigApi(store, { token }));
    return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}

module.exports = { createConfigApi, startConfigApi };
