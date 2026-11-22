const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireAdmin } = require('../middlewares/auth');
const { decryptData } = require('../utils/cryptoHelper');
const logger = require('../utils/logger');

// BỔ SUNG THƯ VIỆN ĐỂ ĐỌC VÀ XÓA FILE ẢNH
const fs = require('fs');
const path = require('path');
const toPrivateFileUrl = (value) => value ? `/api/admin/files/${path.basename(value)}` : null;

router.get('/files/:filename', requireAdmin, (req, res) => {
    const filename = path.basename(req.params.filename);
    if (filename !== req.params.filename || !/^proof-[0-9-]+\.(jpe?g|png)$/i.test(filename)) {
        return res.status(400).json({ success: false, message: 'Invalid filename.' });
    }
    res.sendFile(path.join(__dirname, '../uploads', filename), (error) => {
        if (error && !res.headersSent) res.status(error.statusCode || 404).json({ success: false, message: 'File not found.' });
    });
});

router.get('/check', async (req, res) => {
    if (!req.isAuthenticated()) return res.json({ isAdmin: false });
    try {
        const [rows] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
        res.json({ isAdmin: rows.length > 0 && rows[0].role === 'admin' });
    } catch (e) { res.json({ isAdmin: false }); }
});

router.post('/login', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false, message: "Login Steam first!" });
    try {
        const [rows] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
        if (rows.length > 0 && rows[0].role === 'admin') return res.json({ success: true, message: "Welcome back, Admin!" });
        return res.status(403).json({ success: false, message: "You do not have Admin privileges!" });
    } catch (error) { res.status(500).json({ success: false }); }
});

router.get('/deposits', requireAdmin, async (req, res) => {
    try {
        const [deposits] = await pool.query(`SELECT d.*, u.username, u.avatar_url, u.steam_id FROM deposits d JOIN users u ON d.user_id = u.id ORDER BY d.created_at DESC`);
        res.json({ success: true, deposits: deposits.map(d => ({ ...d, proof_url: toPrivateFileUrl(d.proof_url) })) });
    } catch (e) { res.status(500).json({ success: false }); }
});


router.post('/deposits/:id/approve', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM deposits WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        
        await conn.query('UPDATE deposits SET status = "approved" WHERE id = ?', [req.params.id]);
        await conn.query('UPDATE users SET balance = balance + ? WHERE id = ?', [rows[0].amount, rows[0].user_id]);
        await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "DEPOSIT", ?, ?)', [rows[0].user_id, `Approved deposit #${req.params.id}`, rows[0].amount]);
        
        await conn.commit();
        req.io.to(`user_${rows[0].user_id}`).emit('notification', { title: 'Deposit Successful!', message: `Admin approved your deposit of $${rows[0].amount}.`, type: 'success' });
        req.io.to(`user_${rows[0].user_id}`).emit('force_balance_update');
        req.io.to(`user_${rows[0].user_id}`).emit('deposit_success', { amount: rows[0].amount });
        res.json({ success: true, message: `Deposit of $${rows[0].amount} approved successfully!` });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/deposits/:id/reject', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT user_id, amount, proof_url FROM deposits WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);

        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false, message: "The application was not found or has already been processed." }); }

        await conn.query('UPDATE deposits SET status = "rejected" WHERE id = ?', [req.params.id]);
        await conn.commit();
        req.io.to(`user_${rows[0].user_id}`).emit('notification', { title: 'Deposit Request Rejected', message: `Your deposit request of $${rows[0].amount} was rejected. Please review your receipt or contact support.`, type: 'error' });

        const proofUrl = rows[0].proof_url;
        if (proofUrl) {
            const fileName = proofUrl.split('/').pop();
            const filePath = path.join(__dirname, '../uploads', fileName);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                logger.info('deposit_proof_deleted', { fileName });
            }
        }
        res.json({ success: true, message: "The application was rejected." });
    } catch (error) {
        await conn.rollback();
        logger.error('deposit_reject_failed', { error: error.message, depositId: req.params.id });
        res.status(500).json({ success: false, message: "An error occurred." });
    } finally {
        conn.release();
    }
});

router.get('/withdrawals', requireAdmin, async (req, res) => {
    try {
        const [withdrawals] = await pool.query(`SELECT w.*, u.username, u.avatar_url, u.steam_id FROM withdrawals w JOIN users u ON w.user_id = u.id ORDER BY w.created_at DESC`);
        res.json({ success: true, withdrawals: withdrawals.map(w => ({ ...w, details: decryptData(w.details) })) });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/withdrawals/:id/approve', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM withdrawals WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        
        await conn.query('UPDATE withdrawals SET status = "approved" WHERE id = ?', [req.params.id]);
        await conn.query(
            'INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "WITHDRAW_APPROVED", ?, ?)',
            [rows[0].user_id, `Withdrawal #${rows[0].id} approved`, rows[0].amount]
        );
        
        await conn.commit();
        req.io.to(`user_${rows[0].user_id}`).emit('notification', {
            title: "Withdrawal Approved!",
            message: `Your withdrawal of $${parseFloat(rows[0].amount).toFixed(2)} has been approved and sent.`,
            type: 'success',
            actionUrl: '/history'
        });
        req.io.to(`user_${rows[0].user_id}`).emit('force_balance_update');
        res.json({ success: true, message: "Approved!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/withdrawals/:id/reject', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM withdrawals WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        
        await conn.query('UPDATE withdrawals SET status = "rejected" WHERE id = ?', [req.params.id]);
        await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [rows[0].amount, rows[0].amount, rows[0].user_id]);
        await conn.query(
            'INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "WITHDRAW_REJECTED", ?, ?)',
            [rows[0].user_id, `Withdrawal #${rows[0].id} rejected and refunded`, rows[0].amount]
        );
        
        await conn.commit();
        req.io.to(`user_${rows[0].user_id}`).emit('notification', {
            title: "Withdrawal Rejected!",
            message: `Your withdrawal of $${parseFloat(rows[0].amount).toFixed(2)} was rejected. The full amount has been refunded.`,
            type: 'error',
            actionUrl: '/history'
        });
        req.io.to(`user_${rows[0].user_id}`).emit('force_balance_update');
        res.json({ success: true, message: "Rejected and refunded!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.get('/kyc', requireAdmin, async (req, res) => {
    try {
        const [requests] = await pool.query('SELECT id, username, avatar_url, kyc_status, kyc_document_url, kyc_document_back_url FROM users WHERE kyc_status = "pending"');
        res.json({ success: true, requests: requests.map(r => ({
            ...r,
            kyc_document_url: toPrivateFileUrl(r.kyc_document_url),
            kyc_document_back_url: toPrivateFileUrl(r.kyc_document_back_url)
        })) });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/kyc/:id/:action', requireAdmin, async (req, res) => {
    try {
        const status = req.params.action === 'approve' ? 'verified' : 'rejected';
        await pool.query('UPDATE users SET kyc_status = ? WHERE id = ?', [status, req.params.id]);
        res.json({ success: true, message: `KYC ${status}!` });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.get('/users', requireAdmin, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const offset = (page - 1) * limit;
    const [totalRows] = await pool.query('SELECT COUNT(*) as total FROM users');
    const [users] = await pool.query(`SELECT id, steam_id, username, avatar_url, balance, is_banned, trade_url, email, is_email_verified, kyc_status, created_at, role FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?`, [limit, offset]);
    res.json({ success: true, users: users, pagination: { total: totalRows[0].total, page, totalPages: Math.ceil(totalRows[0].total / limit) } });
});

router.post('/users/:id/balance', requireAdmin, async (req, res) => {
    try {
        const amount = parseFloat(req.body.amount);
        if (isNaN(amount)) return res.status(400).json({ success: false, message: "Invalid amount" });
        const [targetUser] = await pool.query('SELECT role FROM users WHERE id = ?', [req.params.id]);
        if (targetUser.length === 0) return res.status(404).json({ success: false, message: "User not found" });
        if (targetUser[0].role === 'admin') {
            return res.status(403).json({ success: false, message: "Cannot edit balance of another Admin account!" });
        }
        await pool.query('UPDATE users SET balance = balance + ? WHERE id = ?', [amount, req.params.id]);
        res.json({ success: true, message: `Balance modified!` });
    } catch (e) {
        res.status(500).json({ success: false, message: "System error" });
    }
});

router.post('/users/:id/ban', requireAdmin, async (req, res) => {
    try {
        const [targetUser] = await pool.query('SELECT role, is_banned FROM users WHERE id = ?', [req.params.id]);
        if (targetUser.length === 0) return res.status(404).json({ success: false, message: "User not found" });
        if (targetUser[0].role === 'admin') {
            return res.status(403).json({ success: false, message: "Cannot ban another Admin account!" });
        }
        await pool.query('UPDATE users SET is_banned = ? WHERE id = ?', [targetUser[0].is_banned ? 0 : 1, req.params.id]);
        res.json({ success: true, message: `Ban status toggled!` });
    } catch (e) {
        res.status(500).json({ success: false, message: "System error" });
    }
});

router.get('/users/:id/history', requireAdmin, async (req, res) => {
    try {
        const [history] = await pool.query('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [req.params.id]);
        res.json({ success: true, history });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.get('/giftcodes', requireAdmin, async (req, res) => {
    try {
        const [codes] = await pool.query(`SELECT * FROM gift_codes ORDER BY id DESC`);
        res.json({ success: true, codes });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/giftcodes', requireAdmin, async (req, res) => {
    try {
        const value = parseFloat(req.body.value);
        const maxUses = parseInt(req.body.maxUses);
        if (isNaN(value) || value <= 0) {
            return res.status(400).json({ success: false, message: "Value must be a positive number." });
        }
        if (isNaN(maxUses) || maxUses <= 0) {
            return res.status(400).json({ success: false, message: "Max uses must be a positive integer." });
        }
        await pool.query('INSERT INTO gift_codes (code, value, max_uses, current_uses) VALUES (?, ?, ?, 0)', [req.body.code.toUpperCase(), value, maxUses]);
        res.json({ success: true, message: "Code created successfully!" });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: "This code already exists!" });
        }
        logger.error('gift_code_create_failed', { error: error.message });
        res.status(500).json({ success: false, message: "Unable to create gift code." });
    }
});

router.delete('/giftcodes/:id', requireAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM gift_codes WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: "Code deleted successfully!" });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/settings/exchange-rate', requireAdmin, async (req, res) => {
    try {
        if (!req.body.rate) return res.status(400).json({ success: false });
        await pool.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('exchange_rate', ?) ON DUPLICATE KEY UPDATE setting_value = ?", [req.body.rate.toString(), req.body.rate.toString()]);
        res.json({ success: true, message: "Exchange rate updated successfully!" });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.get('/market-items', requireAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        const minPrice = parseFloat(req.query.minPrice);
        const maxPrice = parseFloat(req.query.maxPrice);

        let whereClause = '';
        const params = [];
        const countParams = [];

        if (!isNaN(minPrice) && !isNaN(maxPrice)) {
            whereClause = 'WHERE o.price >= ? AND o.price <= ?';
            params.push(minPrice, maxPrice);
            countParams.push(minPrice, maxPrice);
        } else if (!isNaN(minPrice)) {
            whereClause = 'WHERE o.price >= ?';
            params.push(minPrice);
            countParams.push(minPrice);
        } else if (!isNaN(maxPrice)) {
            whereClause = 'WHERE o.price <= ?';
            params.push(maxPrice);
            countParams.push(maxPrice);
        }

        const countQuery = `SELECT COUNT(*) as total FROM skin_offers o ${whereClause}`;
        const [totalRows] = await pool.query(countQuery, countParams);

        const dataQuery = `SELECT o.id, s.name, s.image_url, o.price, u.username as seller_name, o.asset_id FROM skin_offers o JOIN skins s ON o.skin_id = s.id JOIN users u ON o.seller_id = u.id ${whereClause} ORDER BY o.id DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const [items] = await pool.query(dataQuery, params);
        res.json({ success: true, items, pagination: { total: totalRows[0].total, page, totalPages: Math.ceil(totalRows[0].total / limit) } });
    } catch (error) { res.status(500).json({ success: false }); }
});

router.delete('/market-items/:id', requireAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM skin_offers WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: "Item removed!" });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/broadcast', requireAdmin, (req, res) => {
    try {
        if (!req.body.message) return res.status(400).json({ success: false });
        req.io.emit('notification', { title: "SYSTEM ANNOUNCEMENT", message: req.body.message, type: 'info' });
        res.json({ success: true, message: "Broadcast deployed successfully!" });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.get('/dashboard-stats', requireAdmin, async (req, res) => {
    try {
        const [users] = await pool.query('SELECT COUNT(*) as totalUsers FROM users');
        const [deposits] = await pool.query('SELECT COALESCE(SUM(amount), 0) as totalDeposits FROM deposits WHERE status = "approved"');
        const [withdrawals] = await pool.query('SELECT COALESCE(SUM(amount), 0) as totalWithdrawals FROM withdrawals WHERE status = "approved"');
        const [pendingDeps] = await pool.query('SELECT COUNT(*) as pendingDeposits FROM deposits WHERE status = "pending"');
        const [pendingWds] = await pool.query('SELECT COUNT(*) as pendingWithdrawals FROM withdrawals WHERE status = "pending"');

        // For chart (last 7 days deposits)
        const [chartData] = await pool.query(`
            SELECT DATE_FORMAT(created_at, '%Y-%m-%d') as date, COALESCE(SUM(amount), 0) as amount 
            FROM deposits 
            WHERE status = 'approved' AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
            GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
            ORDER BY date ASC
        `);

        res.json({
            success: true,
            stats: {
                totalUsers: users[0].totalUsers,
                totalDeposits: deposits[0].totalDeposits,
                totalWithdrawals: withdrawals[0].totalWithdrawals,
                pendingDeposits: pendingDeps[0].pendingDeposits,
                pendingWithdrawals: pendingWds[0].pendingWithdrawals,
                chartData: chartData
            }
        });
    } catch (error) {
        logger.error('dashboard_stats_failed', { error: error.message });
        res.status(500).json({ success: false });
    }
});

router.get('/bot-trades', requireAdmin, async (req, res) => {
    try {
        const [trades] = await pool.query(`SELECT t.*, u.username, u.avatar_url, u.steam_id, u.trade_url FROM bot_trades t JOIN users u ON t.user_id = u.id ORDER BY t.created_at DESC`);
        res.json({ success: true, botTrades: trades });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/bot-trades/:id/approve', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM bot_trades WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        const trade = rows[0];

        await conn.query('UPDATE bot_trades SET status = "completed" WHERE id = ?', [trade.id]);
        await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [trade.payout_amount, trade.payout_amount, trade.user_id]);

        const items = typeof trade.items === 'string' ? JSON.parse(trade.items) : trade.items;
        for (const item of items) {
            await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "INSTANT_SELL", ?, ?)', [trade.user_id, `Sold Bot: ${item.name}`, item.price * 0.65]);
        }

        await conn.commit();
        req.io.to(`user_${trade.user_id}`).emit('notification', { title: "Trade Offer Successful", message: `Admin verified trade. Credited $${parseFloat(trade.payout_amount).toFixed(2)} to your balance.`, type: "success" });
        req.io.to(`user_${trade.user_id}`).emit('force_balance_update');
        res.json({ success: true, message: "Approved bot trade!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.post('/bot-trades/:id/reject', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const [rows] = await conn.query('SELECT * FROM bot_trades WHERE id = ? AND status = "pending" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }
        const trade = rows[0];

        await conn.query('UPDATE bot_trades SET status = "rejected" WHERE id = ?', [trade.id]);

        // Return item to user inventory by removing from sold_assets
        const items = typeof trade.items === 'string' ? JSON.parse(trade.items) : trade.items;
        const itemIds = items.map(i => i.id);
        if (itemIds.length > 0) {
            await conn.query(`DELETE FROM sold_assets WHERE asset_id IN (${itemIds.map(() => '?').join(',')}) AND user_id = ?`, [...itemIds, trade.user_id]);
        }

        await conn.commit();
        req.io.to(`user_${trade.user_id}`).emit('notification', { title: "Trade Offer Cancelled", message: `Admin cancelled your trade due to an error or missing items.`, type: "error" });
        res.json({ success: true, message: "Rejected bot trade and returned items!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

router.get('/p2p-disputes', requireAdmin, async (req, res) => {
    try {
        const [trades] = await pool.query(
            `SELECT p.*, s.username as seller_name, b.username as buyer_name, b.trade_url as buyer_trade_url 
             FROM p2p_trades p 
             JOIN users s ON p.seller_id = s.id 
             JOIN users b ON p.buyer_id = b.id 
             WHERE p.status = "disputed" ORDER BY p.created_at DESC`
        );
        res.json({ success: true, disputes: trades });
    } catch (e) { res.status(500).json({ success: false }); }
});

router.post('/p2p-disputes/:id/resolve', requireAdmin, async (req, res) => {
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    try {
        const { action } = req.body; // 'refund_buyer' or 'force_payout_seller'
        const [rows] = await conn.query('SELECT * FROM p2p_trades WHERE id = ? AND status = "disputed" FOR UPDATE', [req.params.id]);
        if (rows.length === 0) { await conn.rollback(); return res.status(400).json({ success: false }); }

        const trade = rows[0];

        if (action === 'refund_buyer') {
            await conn.query('UPDATE p2p_trades SET status = "cancelled" WHERE id = ?', [trade.id]);
            await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [trade.price, trade.price, trade.buyer_id]);
            await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "REFUND", ?, ?)', [trade.buyer_id, `Refund P2P: ${trade.item_name}`, trade.price]);
            req.io.to(`user_${trade.buyer_id}`).emit('notification', { title: "P2P Dispute Resolved", message: `Admin refunded your payment for ${trade.item_name}`, type: "success" });
            req.io.to(`user_${trade.buyer_id}`).emit('force_balance_update');
        } else if (action === 'force_payout_seller') {
            const sellerReceive = trade.price * 0.95;
            await conn.query('UPDATE p2p_trades SET status = "completed" WHERE id = ?', [trade.id]);
            await conn.query('UPDATE users SET balance = balance + ?, withdrawable_balance = withdrawable_balance + ? WHERE id = ?', [sellerReceive, sellerReceive, trade.seller_id]);
            await conn.query('INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "P2P_SOLD", ?, ?)', [trade.seller_id, `Sold: ${trade.item_name}`, sellerReceive]);
            await conn.query('INSERT INTO sold_assets (asset_id, user_id) VALUES (?, ?)', [trade.asset_id, trade.seller_id]);
            req.io.to(`user_${trade.seller_id}`).emit('notification', { title: "P2P Dispute Resolved", message: `Admin released funds to your account for ${trade.item_name}`, type: "success" });
            req.io.to(`user_${trade.seller_id}`).emit('force_balance_update');
        }

        await conn.commit();
        res.json({ success: true, message: "Resolved!" });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false }); } finally { conn.release(); }
});

module.exports = router;
