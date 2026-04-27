const express = require('express');
const router = express.Router();
const pool = require('../db');
const axios = require('axios');

const inventoryCache = new Map();

// Lấy lịch sử giao dịch
router.get('/history', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10; 
        const offset = (page - 1) * limit;

        const [totalRows] = await pool.query('SELECT COUNT(*) as total FROM transactions WHERE user_id = ?', [req.user.id]);
        const [rows] = await pool.query('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [req.user.id, limit, offset]);

        res.json({ 
            success: true, 
            transactions: rows,
            pagination: { total: totalRows[0].total, page, totalPages: Math.ceil(totalRows[0].total / limit) }
        });
    } catch (error) { res.status(500).json({ success: false }); }
});

// Lưu Trade URL
router.post('/trade-url', async (req, res) => {
    if (!req.isAuthenticated() || !req.body.tradeUrl.includes('steamcommunity.com')) return res.status(400).json({ success: false });
    await pool.query('UPDATE users SET trade_url = ? WHERE id = ?', [req.body.tradeUrl, req.user.id]);
    res.json({ success: true, message: "Saved!" });
});

// Lấy kho đồ Steam
router.get('/inventory', async (req, res) => {
    if (!req.isAuthenticated() || !req.user) return res.status(401).json({ success: false, message: "Not logged in via Steam." });
    let steamId = (req.user.steam_id || req.user.steamid || "").toString().trim(); 

    try {
        const [soldRows] = await pool.query('SELECT asset_id FROM sold_assets WHERE user_id = ?', [req.user.id]);
        const soldAssetIds = soldRows.map(r => r.asset_id);
        const [marketRows] = await pool.query('SELECT asset_id FROM skin_offers WHERE seller_id = ?', [req.user.id]);
        const marketAssetIds = marketRows.map(r => r.asset_id);

        let inventory = [];
        const cachedData = inventoryCache.get(steamId);

        if (cachedData && (Date.now() - cachedData.timestamp < 300000)) {
            inventory = cachedData.inventory;
        } else {
            try {
                const response = await axios.get(`https://steamcommunity.com/inventory/${steamId}/730/2`, { params: { l: 'english', count: 2000 }, timeout: 8000 });
                if (response.data && response.data.assets) {
                    const { assets, descriptions } = response.data;
                    inventory = assets.map(asset => {
                        const description = descriptions.find(d => d.classid === asset.classid && d.instanceid === asset.instanceid);
                        if (!description || description.tradable === 0) return null;
                        const imageUrl = description.icon_url ? `https://community.cloudflare.steamstatic.com/economy/image/${description.icon_url}` : '';
                        const exteriorTag = description.tags?.find(t => t.category === "Exterior");
                        const typeTag = description.tags?.find(t => t.category === "Type");

                        return {
                            id: asset.assetid, name: description.name,
                            wearTier: exteriorTag ? exteriorTag.localized_tag_name.toUpperCase() : (typeTag ? typeTag.localized_tag_name.toUpperCase() : "STANDARD"),
                            price: parseFloat((Math.random() * 45 + 5).toFixed(2)), imageUrl: imageUrl, isStatic: !exteriorTag
                        };
                    }).filter(item => item !== null);
                }
            } catch (steamErr) {}

            if (inventory.length === 0) {
                const MOCK_INVENTORY = [{ id: 'mock_1', name: 'AK-47 | Redline', wearTier: 'FIELD-TESTED', price: 15.50, imageUrl: 'https://community.cloudflare.steamstatic.com/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpot7HxfDhjxszJemkV092lnYmGmOHLPr7Vn35cppQiiu-Xp4rxiwvl_hBqN2DzIINTIwZqNc-Cqwa-kOzogcLtuM7OziY3unR053ffnQv33083wU2O8g', isStatic: false }];
                inventory = MOCK_INVENTORY.map(item => ({...item, id: item.id + '_' + Date.now().toString().slice(-4)}));
            }
            inventoryCache.set(steamId, { inventory, timestamp: Date.now() });
        }

        const availableInventory = inventory.filter(item => !soldAssetIds.includes(item.id)).map(item => ({ ...item, isListed: marketAssetIds.includes(item.id) }));
        res.json({ success: true, inventory: availableInventory });
    } catch (error) { res.status(500).json({ success: false, message: "Internal server error." }); }
});

module.exports = router;