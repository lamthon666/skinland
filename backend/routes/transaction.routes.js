const express = require('express');
const router = express.Router();
const pool = require('../db');
const nodemailer = require('nodemailer');
const { strictLimiter } = require('../middlewares/rateLimiter');
const { upload, handleUploadError, validateUploadedImages, discardUploadedFiles } = require('../middlewares/upload');
const { fetchVerifiedAssets } = require('../services/steamInventory');
const crypto = require('crypto');
const otpCache = new Map();
const requireLogin = (req, res, next) => req.isAuthenticated()
    ? next()
    : res.status(401).json({ success: false, message: 'Authentication required.' });
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
});

// Financial endpoints (redeem, buy and withdraw) are registered in commerce.routes.js.
router.post('/sell/instant', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const requestedItems = Array.isArray(req.body.items) ? req.body.items : [];
    if (requestedItems.length === 0 || requestedItems.length > 20 || requestedItems.some(i => !i?.id)) {
        return res.status(400).json({ success: false, message: 'Select between 1 and 20 valid items.' });
    }
    let verifiedItems;
    try {
        verifiedItems = await fetchVerifiedAssets(req.user.steam_id, requestedItems.map(i => i.id), { includePrices: true });
    } catch (error) {
        return res.status(error.status || 502).json({ success: false, message: error.message });
    }
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const itemIds = verifiedItems.map(i => i.id);
        const [existing] = await conn.query(`SELECT asset_id FROM sold_assets WHERE asset_id IN (${itemIds.map(()=>'?').join(',')}) FOR UPDATE`, itemIds);
        if (existing.length > 0) { await conn.rollback(); return res.status(400).json({ success: false, message: "Processed!" }); }
        const payoutAmount = Number((verifiedItems.reduce((sum, item) => sum + item.price, 0) * 0.65).toFixed(2));
        
        const [userCheck] = await conn.query('SELECT kyc_status FROM users WHERE id = ?', [req.user.id]);
        if (payoutAmount > 100 && userCheck[0].kyc_status !== 'verified') {
            await conn.rollback();
            return res.status(403).json({ success: false, message: "KYC verification required for transactions over $100!" });
        }
        
        // Chỉ lưu vào sold_assets để đồ biến mất khỏi kho đồ trước
        for (const item of verifiedItems) {
            await conn.query('INSERT INTO sold_assets (asset_id, user_id) VALUES (?, ?)', [item.id.toString(), req.user.id]);
        }
        
        // Gửi thông báo ngay lập tức cho người bán
        await conn.query('INSERT INTO bot_trades (user_id, items, payout_amount, status) VALUES (?, ?, ?, "pending")', [req.user.id, JSON.stringify(verifiedItems), payoutAmount]);
        await conn.commit();

        req.io.to('admins').emit('new_bot_trade_request');

        req.io.to(`user_${req.user.id}`).emit('notification', { 
            title: "Awaiting Admin Approval", 
            message: "Please open your Steam client and ACCEPT the Trade Offer. Admin will verify and credit your balance.", 
            type: "info" 
        });

        res.json({ success: true, message: "Trade offer sent. Awaiting admin approval to credit balance!" });
    } catch (error) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/sell/p2p', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const { item } = req.body; 
    try {
        if (!item?.id) return res.status(400).json({ success: false, message: 'Invalid item.' });
        const [verifiedItem] = await fetchVerifiedAssets(req.user.steam_id, [item.id]);
        const safePrice = parseFloat(item.sellPrice || item.price);
        if (isNaN(safePrice) || safePrice <= 0) return res.status(400).json({ success: false });
        
        const [userCheck] = await pool.query('SELECT kyc_status FROM users WHERE id = ?', [req.user.id]);
        if (safePrice > 100 && userCheck[0].kyc_status !== 'verified') {
            return res.status(403).json({ success: false, message: "KYC verification required for listings over $100!" });
        }
        const [existing] = await pool.query(`SELECT asset_id FROM skin_offers WHERE asset_id = ?`, [item.id.toString()]);
        if (existing.length > 0) return res.status(400).json({ success: false, message: "Listed!" });

        const imageUrl = verifiedItem.imageUrl;
        const wearTier = verifiedItem.wearTier;
        
        const guessWeaponType = (name) => {
            if (name.includes('|')) return name.split('|')[0].trim();
            if (name.includes('Knife') || name.includes('Bayonet') || name.includes('Karambit') || name.includes('Daggers')) return 'KNIFE';
            if (name.includes('Gloves') || name.includes('Wraps')) return 'GLOVES';
            if (name.includes('Sticker')) return 'STICKER';
            if (name.includes('Agent')) return 'AGENT';
            return 'OTHER';
        };
        const weaponType = guessWeaponType(verifiedItem.name);

        const conn = await pool.getConnection();
        await conn.beginTransaction();
        try {
            const [skins] = await conn.query('SELECT id FROM skins WHERE name = ? LIMIT 1', [verifiedItem.name]);
            const skin_id = skins.length > 0 ? skins[0].id : (await conn.query('INSERT INTO skins (name, image_url, weapon_type) VALUES (?, ?, ?)', [verifiedItem.name, imageUrl, weaponType]))[0].insertId;
            await conn.query(`INSERT INTO skin_offers (skin_id, seller_id, wear_tier, float_value, price, is_locked, asset_id) VALUES (?, ?, ?, ?, ?, 0, ?)`, 
                [skin_id, req.user.id, wearTier, null, safePrice, verifiedItem.id]);
            await conn.commit();
            req.io.emit('new_market_item', { itemName: verifiedItem.name, price: safePrice, imageUrl });
            req.io.to(`user_${req.user.id}`).emit('notification', {
                title: 'Listing Successful',
                message: `${verifiedItem.name} has been listed for $${safePrice.toFixed(2)}`,
                type: 'success',
                actionUrl: '/history'
            });
            res.json({ success: true, message: "Listed!" });
        } catch (dbError) { await conn.rollback(); throw dbError; } finally { conn.release(); }
    } catch (error) { res.status(error.status || 500).json({ success: false, message: error.message || 'Unable to list item.' }); }
});

router.post('/market/cancel', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [offers] = await conn.query('SELECT * FROM skin_offers WHERE asset_id = ? AND seller_id = ? FOR UPDATE', [req.body.assetId.toString(), req.user.id]);
        if (offers.length === 0) { await conn.rollback(); return res.status(404).json({ success: false }); }
        await conn.query('DELETE FROM skin_offers WHERE id = ?', [offers[0].id]);
        await conn.commit();
        req.io.to(`user_${req.user.id}`).emit('notification', {
            title: 'Delisting Successful',
            message: `Item has been returned to your inventory`,
            type: 'info',
            actionUrl: '/sell'
        });
        res.json({ success: true, message: "Returned!" });
    } catch (error) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/deposit', strictLimiter, requireLogin, upload.single('proof'), validateUploadedImages, handleUploadError, async (req, res) => {
    if (!req.isAuthenticated() || !req.user) return res.status(401).json({ success: false });
    if (!req.body.amount || !req.file) {
        discardUploadedFiles(req);
        return res.status(400).json({ success: false, message: "Missing info or invalid image!" });
    }
    const amount = parseFloat(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 50000) {
        discardUploadedFiles(req);
        return res.status(400).json({ success: false, message: "Invalid amount!" });
    }
    try {
        await pool.query(`INSERT INTO deposits (user_id, amount, method, memo, proof_url, status) VALUES (?, ?, ?, ?, ?, 'pending')`, [req.user.id, amount, req.body.method, req.body.memoCode || 'NO_MEMO', `/api/admin/files/${req.file.filename}`]);
        req.io.to('admins').emit('new_deposit_request');
        res.json({ success: true, message: "Deposit submitted!" });
    } catch (error) {
        discardUploadedFiles(req);
        res.status(500).json({ success: false });
    }
});

// --- API XÁC THỰC EMAIL & KYC ---
router.post('/user/email/send-code', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Invalid email.' });
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return res.status(503).json({ success: false, message: 'Email service is not configured.' });
        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
        otpCache.set(req.user.id, { email, otpHash, expires: Date.now() + 300000, attempts: 0 });
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Skin.Land OTP',
            text: `Your SkinLand verification code is ${otp}. It expires in 5 minutes.`
        });
        res.json({ success: true, message: 'Verification code sent.' });
    } catch (error) { res.status(500).json({ success: false, message: "Lỗi hệ thống" }); }
});

router.post('/user/email/verify', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const record = otpCache.get(req.user.id);
    if (!record || record.expires < Date.now() || record.attempts >= 5) {
        otpCache.delete(req.user.id);
        return res.status(400).json({ success: false, message: 'Invalid/Expired OTP!' });
    }
    record.attempts += 1;
    const submittedHash = crypto.createHash('sha256').update(String(req.body.otp || '').trim()).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(record.otpHash), Buffer.from(submittedHash))) {
        return res.status(400).json({ success: false, message: 'Invalid/Expired OTP!' });
    }
    await pool.query('UPDATE users SET email = ?, is_email_verified = 1 WHERE id = ?', [record.email, req.user.id]);
    otpCache.delete(req.user.id); 
    res.json({ success: true, message: "Verified!" });
});

router.post('/user/trade-url', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    let tradeUrl;
    try {
        tradeUrl = new URL(req.body.tradeUrl);
        if (tradeUrl.protocol !== 'https:' || tradeUrl.hostname !== 'steamcommunity.com' || tradeUrl.pathname !== '/tradeoffer/new/' || !tradeUrl.searchParams.get('partner') || !tradeUrl.searchParams.get('token')) throw new Error();
    } catch {
        return res.status(400).json({ success: false, message: 'Invalid Steam Trade URL.' });
    }
    await pool.query('UPDATE users SET trade_url = ? WHERE id = ?', [tradeUrl.toString(), req.user.id]);
    res.json({ success: true, message: "Saved!" });
});

router.post('/user/kyc', requireLogin, upload.array('documents', 2), validateUploadedImages, handleUploadError, async (req, res) => {
    if (!req.isAuthenticated() || !req.files || req.files.length !== 2) {
        discardUploadedFiles(req);
        return res.status(400).json({ success: false, message: "Upload 2 valid images!" });
    }
    try {
        await pool.query('UPDATE users SET kyc_status = "pending", kyc_document_url = ?, kyc_document_back_url = ? WHERE id = ?', [`/api/admin/files/${req.files[0].filename}`, `/api/admin/files/${req.files[1].filename}`, req.user.id]);
        req.io.to('admins').emit('new_kyc_request');
        res.json({ success: true, message: "KYC Submitted!" });
    } catch (error) {
        discardUploadedFiles(req);
        res.status(500).json({ success: false, message: 'Unable to submit KYC.' });
    }
});

router.get('/settings/exchange-rate', async (req, res) => {
    const [rows] = await pool.query("SELECT setting_value FROM system_settings WHERE setting_key = 'exchange_rate'");
    res.json({ success: true, rate: rows.length > 0 ? parseFloat(rows[0].setting_value) : 25500 });
});

router.get('/p2p-trades', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    try {
        const [trades] = await pool.query(
            `SELECT p.*, s.username as seller_name, b.username as buyer_name, b.trade_url as buyer_trade_url 
             FROM p2p_trades p 
             JOIN users s ON p.seller_id = s.id 
             JOIN users b ON p.buyer_id = b.id 
             WHERE p.seller_id = ? OR p.buyer_id = ? ORDER BY p.created_at DESC`,
            [req.user.id, req.user.id]
        );
        res.json({ success: true, trades });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/p2p-trades/:id/sent', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM p2p_trades WHERE id = ? AND seller_id = ? AND status = "pending_seller" FOR UPDATE', [req.params.id, req.user.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        
        await conn.query('UPDATE p2p_trades SET status = "pending_buyer" WHERE id = ?', [req.params.id]);
        req.io.to(`user_${rows[0].buyer_id}`).emit('notification', {
            title: 'Người bán đã gửi Trade Offer!',
            message: `Người bán đã gửi Trade Offer cho ${rows[0].item_name}. Kiểm tra Steam và xác nhận nhận đồ!`,
            type: 'info',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${req.user.id}`).emit('notification', {
            title: 'Đã xác nhận gửi Trade Offer',
            message: `Bạn đã gửi Trade Offer cho ${rows[0].item_name}. Đang chờ người mua xác nhận.`,
            type: 'info',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${rows[0].buyer_id}`).emit('new_p2p_trade');
        req.io.to(`user_${req.user.id}`).emit('new_p2p_trade');
        await conn.commit();
        res.json({ success: true, message: "Marked as sent!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/p2p-trades/:id/received', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM p2p_trades WHERE id = ? AND buyer_id = ? AND status = "pending_buyer" FOR UPDATE', [req.params.id, req.user.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        
        const trade = rows[0];
        const sellerReceive = trade.price * 0.95;

        await conn.query('UPDATE p2p_trades SET status = "completed" WHERE id = ?', [trade.id]);
        await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [sellerReceive, sellerReceive, trade.seller_id]);
        await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "P2P_SOLD", ?, ?)', [trade.seller_id, `Sold: ${trade.item_name}`, sellerReceive]);
        await conn.query('INSERT INTO sold_assets (asset_id, user_id) VALUES (?, ?)', [trade.asset_id, trade.seller_id]);

        await conn.commit();
        req.io.to(`user_${trade.seller_id}`).emit('notification', {
            title: 'Giao dịch P2P hoàn tất!',
            message: `Người mua đã xác nhận nhận ${trade.item_name}. Đã cộng $${sellerReceive.toFixed(2)} vào tài khoản.`,
            type: 'success',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${req.user.id}`).emit('notification', {
            title: 'Đã nhận đồ thành công!',
            message: `Giao dịch ${trade.item_name} hoàn tất. Vật phẩm đã vào kho Steam của bạn.`,
            type: 'success',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${trade.seller_id}`).emit('force_balance_update');
        req.io.to(`user_${req.user.id}`).emit('new_p2p_trade');
        req.io.to(`user_${trade.seller_id}`).emit('new_p2p_trade');
        res.json({ success: true, message: "Giao dịch hoàn tất!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/p2p-trades/:id/dispute', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM p2p_trades WHERE id = ? AND (buyer_id = ? OR seller_id = ?) FOR UPDATE', [req.params.id, req.user.id, req.user.id]);
        if (rows.length === 0 || rows[0].status === 'completed' || rows[0].status === 'cancelled' || rows[0].status === 'disputed') { 
            await conn.rollback(); 
            return res.status(400).json({ success: false }); 
        }
        
        const trade = rows[0];
        await conn.query('UPDATE p2p_trades SET status = "disputed" WHERE id = ?', [trade.id]);
        
        req.io.to(`user_${trade.buyer_id}`).emit('notification', {
            title: 'Khiếu nại giao dịch P2P',
            message: `Giao dịch ${trade.item_name} đã chuyển sang khiếu nại. Tiền được giữ an toàn tại Escrow chờ Admin kiểm tra.`,
            type: 'warning',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${trade.seller_id}`).emit('notification', {
            title: 'Khiếu nại giao dịch P2P',
            message: `Giao dịch ${trade.item_name} đã chuyển sang khiếu nại. Tiền được giữ an toàn tại Escrow chờ Admin kiểm tra.`,
            type: 'warning',
            actionUrl: '/history?tab=p2p'
        });
        req.io.to(`user_${trade.buyer_id}`).emit('new_p2p_trade');
        req.io.to(`user_${trade.seller_id}`).emit('new_p2p_trade');

        await conn.commit();
        res.json({ success: true, message: "Đã mở khiếu nại! Admin sẽ kiểm tra." });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});
// --- API ĐẶT MUA (BUY ORDERS) ---
router.post('/buy-orders', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const { skinId, wearTier, price } = req.body;
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) return res.status(400).json({ success: false, message: "Invalid price!" });
    
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [userRows] = await conn.query('SELECT balance, withdrawable_balance FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
        if (parseFloat(userRows[0].balance) < numPrice) {
            await conn.rollback();
            return res.status(400).json({ success: false, message: "Số dư không đủ để đặt mua!" });
        }
        
        // Trừ tiền ngay lập tức
        await conn.query('UPDATE users SET withdrawable_balance = LEAST(withdrawable_balance, GREATEST(0, balance - ?)), balance = balance - ? WHERE id = ?', [numPrice, numPrice, req.user.id]);
        
        // Tạo lệnh
        await conn.query('INSERT INTO buy_orders (user_id, skin_id, wear_tier, price, status) VALUES (?, ?, ?, ?, "active")', [req.user.id, skinId, wearTier || null, numPrice]);
        await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "BUY_ORDER_PLACE", "Placed Buy Order", ?)', [req.user.id, numPrice]);
        
        const [updatedUser] = await conn.query('SELECT balance FROM users WHERE id = ?', [req.user.id]);
        await conn.commit();
        req.io.to(`user_${req.user.id}`).emit('force_balance_update');
        res.json({ success: true, message: "Đặt mua thành công!", newBalance: updatedUser[0].balance });
    } catch (error) { 
        await conn.rollback(); 
        res.status(500).json({ success: false }); 
    } finally { 
        conn.release(); 
    }
});

router.post('/buy-orders/:id/cancel', strictLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [orders] = await conn.query('SELECT * FROM buy_orders WHERE id = ? AND user_id = ? AND status = "active" FOR UPDATE', [req.params.id, req.user.id]);
        if (orders.length === 0) {
            await conn.rollback();
            return res.status(404).json({ success: false, message: "Lệnh không tồn tại hoặc đã bị hủy/khớp." });
        }
        
        const order = orders[0];
        
        // Hủy lệnh và hoàn tiền
        await conn.query('UPDATE buy_orders SET status = "cancelled" WHERE id = ?', [order.id]);
        await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [order.price, order.price, req.user.id]);
        await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "BUY_ORDER_CANCEL", "Cancelled Buy Order", ?)', [req.user.id, order.price]);
        
        const [updatedUser] = await conn.query('SELECT balance FROM users WHERE id = ?', [req.user.id]);
        await conn.commit();
        req.io.to(`user_${req.user.id}`).emit('force_balance_update');
        res.json({ success: true, message: "Đã hủy lệnh và hoàn tiền!", newBalance: updatedUser[0].balance });
    } catch (error) { 
        await conn.rollback(); 
        res.status(500).json({ success: false }); 
    } finally { 
        conn.release(); 
    }
});

module.exports = router;
