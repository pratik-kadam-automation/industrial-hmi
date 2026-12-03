'use strict';
// pluginManifest.js — checks a plugin's manifest (name, version, kind, plugin-api/1, readOnly) before the core loads anything.
const KINDS = ['driver', 'importer', 'widget', 'exporter', 'ai'];
const API = 'plugin-api/1';

/** Returns a list of problems; an empty list means the manifest is acceptable. */
function validateManifest(m) {
    const problems = [];
    if (!m || typeof m !== 'object') return ['the manifest must be an object'];
    if (typeof m.name !== 'string' || !/^[a-z][a-z0-9-]{1,40}$/.test(m.name)) problems.push('name must be lower-case letters, digits and dashes (2-41 characters)');
    if (typeof m.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(m.version)) problems.push('version must look like 1.2.3');
    if (!KINDS.includes(m.kind)) problems.push(`kind must be one of ${KINDS.join(', ')}`);
    if (m.api !== API) problems.push(`api must be "${API}"`);
    if (m.readOnly !== true) problems.push('readOnly must be true (no plugin may write to a PLC)');
    if (m.kind === 'ai' && m.defaultEnabled === true) problems.push('an ai plugin must be off by default (defaultEnabled must not be true)');
    if (m.main !== undefined && (typeof m.main !== 'string' || /\.\.|^\//.test(m.main))) problems.push('main must be a relative path inside the plugin folder');
    return problems;
}

module.exports = { validateManifest, KINDS, API };
