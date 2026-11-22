const axios = require('axios');

const parseSteamPrice = (value) => {
    if (typeof value !== 'string') return null;
    const price = Number.parseFloat(value.replace(/[^0-9.,]/g, '').replace(/,/g, ''));
    return Number.isFinite(price) && price > 0 ? price : null;
};

const fetchVerifiedAssets = async (steamId, assetIds, { includePrices = false } = {}) => {
    const uniqueIds = [...new Set(assetIds.map(String))];
    if (!steamId || uniqueIds.length === 0 || uniqueIds.length > 20) {
        const error = new Error('Invalid asset request'); error.status = 400; throw error;
    }
    let response;
    try {
        response = await axios.get(`https://steamcommunity.com/inventory/${steamId}/730/2`, {
            params: { l: 'english', count: 5000 },
            headers: { 'User-Agent': 'SkinLand/1.0', Accept: 'application/json' },
            timeout: 12000
        });
    } catch (cause) {
        const error = new Error('Steam inventory is unavailable or private. Try again later.');
        error.status = 503; error.cause = cause; throw error;
    }
    const assets = response.data?.assets || [];
    const descriptions = response.data?.descriptions || [];
    const descriptionMap = new Map(descriptions.map(d => [`${d.classid}:${d.instanceid}`, d]));
    const assetMap = new Map(assets.map(a => [String(a.assetid), a]));
    const verified = uniqueIds.map((assetId) => {
        const asset = assetMap.get(assetId);
        const description = asset && descriptionMap.get(`${asset.classid}:${asset.instanceid}`);
        if (!asset || !description || description.tradable === 0) return null;
        const exterior = description.tags?.find(t => t.category === 'Exterior');
        const type = description.tags?.find(t => t.category === 'Type');
        return {
            id: assetId,
            name: description.market_hash_name || description.market_name || description.name,
            imageUrl: description.icon_url ? `https://community.cloudflare.steamstatic.com/economy/image/${description.icon_url}` : '',
            wearTier: exterior?.localized_tag_name?.toUpperCase() || type?.localized_tag_name?.toUpperCase() || 'STANDARD'
        };
    });
    if (verified.some(item => item === null)) {
        const error = new Error('An asset is not tradable or does not belong to this Steam account.');
        error.status = 403; throw error;
    }
    if (includePrices) {
        await Promise.all(verified.map(async (item) => {
            try {
                const quote = await axios.get('https://steamcommunity.com/market/priceoverview/', {
                    params: { appid: 730, currency: 1, market_hash_name: item.name },
                    headers: { 'User-Agent': 'SkinLand/1.0' }, timeout: 8000
                });
                item.price = parseSteamPrice(quote.data?.lowest_price || quote.data?.median_price);
            } catch { item.price = null; }
        }));
        if (verified.some(item => !item.price)) {
            const error = new Error('Unable to obtain a trusted market price. Try again later.');
            error.status = 503; throw error;
        }
    }
    return verified;
};

module.exports = { fetchVerifiedAssets };
