const dns = require('dns');
const https = require('https');
const net = require('net');
const logger = require('./logger');

const STEAM_HOSTS = new Set([
    'steamcommunity.com',
    'api.steampowered.com',
    'store.steampowered.com'
]);

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();
let installed = false;

const isSteamHost = (hostname) => {
    const normalized = String(hostname || '').toLowerCase();
    return [...STEAM_HOSTS].some((host) => normalized === host || normalized.endsWith(`.${host}`));
};

const resolveWithDoh = (hostname, callback) => {
    const endpoint = new URL(process.env.STEAM_DOH_URL || 'https://dns.google/resolve');
    endpoint.searchParams.set('name', hostname);
    endpoint.searchParams.set('type', 'A');

    const request = https.get(endpoint, { headers: { accept: 'application/dns-json' } }, (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
            if (body.length < 64 * 1024) body += chunk;
        });
        response.on('end', () => {
            try {
                if (response.statusCode !== 200) throw new Error(`DoH returned HTTP ${response.statusCode}`);
                const payload = JSON.parse(body);
                const addresses = (payload.Answer || [])
                    .filter((answer) => answer.type === 1 && net.isIP(answer.data) === 4)
                    .map((answer) => answer.data);
                if (!addresses.length) throw new Error('DoH returned no IPv4 address');
                callback(null, addresses);
            } catch (error) {
                callback(error);
            }
        });
    });
    request.setTimeout(5000, () => request.destroy(new Error('Steam DoH request timed out')));
    request.on('error', callback);
};

const installSteamDnsResolver = () => {
    if (installed || process.env.STEAM_CUSTOM_DNS === 'false') return;
    installed = true;

    const systemLookup = dns.lookup.bind(dns);

    dns.lookup = (hostname, options, callback) => {
        let lookupOptions = options;
        let done = callback;
        if (typeof options === 'function') {
            done = options;
            lookupOptions = {};
        } else if (typeof options === 'number') {
            lookupOptions = { family: options };
        } else {
            lookupOptions = options || {};
        }

        if (!isSteamHost(hostname) || lookupOptions.family === 6) {
            return systemLookup(hostname, options, callback);
        }

        const cached = cache.get(hostname);
        if (cached && cached.expiresAt > Date.now()) {
            const addresses = cached.addresses;
            return process.nextTick(() => {
                if (lookupOptions.all) done(null, addresses.map((address) => ({ address, family: 4 })));
                else done(null, addresses[0], 4);
            });
        }

        resolveWithDoh(hostname, (error, addresses) => {
            if (error || !addresses.length) {
                logger.warn('steam_dns_resolution_failed', { hostname, error: error?.message });
                return systemLookup(hostname, options, callback);
            }

            cache.set(hostname, { addresses, expiresAt: Date.now() + CACHE_TTL_MS });
            logger.info('steam_dns_resolved', { hostname, address: addresses[0] });
            if (lookupOptions.all) done(null, addresses.map((address) => ({ address, family: 4 })));
            else done(null, addresses[0], 4);
        });
    };

    logger.info('steam_dns_resolver_installed', {
        provider: process.env.STEAM_DOH_URL || 'https://dns.google/resolve'
    });
};

module.exports = { installSteamDnsResolver };
