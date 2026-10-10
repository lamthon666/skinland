const express = require('express');
const router = express.Router();
const pool = require('../db'); // Trỏ ngược ra thư mục gốc lấy db.js

// Lấy toàn bộ danh sách chợ
router.get('/', async (req, res) => {
    try {
        const [items] = await pool.query(`
            SELECT s.id as skin_id, 
                   s.name, 
                   s.image_url, 
                   s.weapon_type, 
                   o.wear_tier, 
                   MIN(o.price) as starting_price, 
                   COUNT(o.id) as quantity,
                   SUBSTRING_INDEX(GROUP_CONCAT(u.username ORDER BY o.price ASC SEPARATOR '|||'), '|||', 1) as cheapest_seller_name,
                   SUBSTRING_INDEX(GROUP_CONCAT(u.avatar_url ORDER BY o.price ASC SEPARATOR '|||'), '|||', 1) as cheapest_seller_avatar
            FROM skins s 
            JOIN skin_offers o ON s.id = o.skin_id 
            JOIN users u ON o.seller_id = u.id
            WHERE o.is_locked = 0 
            GROUP BY s.id, s.name, s.image_url, s.weapon_type, o.wear_tier 
            ORDER BY starting_price ASC
        `);
        res.json({ success: true, items });
    } catch (error) { 
        res.status(500).json({ success: false }); 
    }
});

// Lấy chi tiết các offers của 1 món đồ
router.get('/:skinId/:wearTier/offers', async (req, res) => {
    const { skinId, wearTier } = req.params;
    try {
        const [skinInfo] = await pool.query('SELECT * FROM skins WHERE id = ?', [skinId]);
        const isStatic = wearTier === 'null' || wearTier === 'STANDARD' || wearTier === 'UNDEFINED';
        const queryParams = isStatic ? [skinId] : [skinId, wearTier];
        const [offers] = await pool.query(`
            SELECT o.*, 
                   u.username as seller_name, 
                   u.avatar_url as seller_avatar, 
                   u.kyc_status as seller_kyc, 
                   u.created_at as seller_joined,
                   (SELECT COUNT(*) FROM p2p_trades pt WHERE pt.seller_id = u.id AND pt.status = 'completed') as seller_completed_trades
            FROM skin_offers o 
            JOIN users u ON o.seller_id = u.id 
            WHERE o.skin_id = ? AND ${isStatic ? 'o.wear_tier IS NULL' : 'o.wear_tier = ?'} AND o.is_locked = 0
            ORDER BY o.price ASC
        `, queryParams);
        
        const [buyOrders] = await pool.query(`
            SELECT b.*, 
                   u.username as buyer_name, 
                   u.avatar_url as buyer_avatar
            FROM buy_orders b 
            JOIN users u ON b.user_id = u.id 
            WHERE b.skin_id = ? AND ${isStatic ? 'b.wear_tier IS NULL' : 'b.wear_tier = ?'} AND b.status = 'active'
            ORDER BY b.price DESC
        `, queryParams);
        
        if (skinInfo.length > 0) res.json({ success: true, skin: skinInfo[0], offers: offers, buyOrders: buyOrders });
        else res.status(404).json({ success: false });
    } catch (error) { 
        res.status(500).json({ success: false }); 
    }
});

module.exports = router;