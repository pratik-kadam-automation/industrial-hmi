// Simulator driver (plugin-api/1, read only): makes up values for demos and tests; protocol name "simulator". Host "fail" refuses to connect.
'use strict';

function createDriver(device, { clock = () => Date.now() } = {}) {
    let open = false;
    return {
        async connect() {
            if (device.host === 'fail') throw new Error('simulated connection refused');
            open = true;
        },
        // tags: [{name, address, datatype}] -> [{name, raw} | {name, error}]
        async read(tags) {
            if (!open) throw new Error('not connected');
            const t = clock() / 1000;
            return tags.map((tag, i) => {
                if (/^X/.test(tag.address)) return { name: tag.name, error: 'simulated: address does not exist' };
                if (tag.datatype === 'bool') return { name: tag.name, raw: Math.floor(t / 10) % 2 === 0 };
                return { name: tag.name, raw: Math.round((50 + 40 * Math.sin(t / 5 + i)) * 100) / 100 };
            });
        },
        async close() { open = false; },
    };
}

module.exports = { createDriver, protocols: ['simulator'] };
