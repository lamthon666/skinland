const express = require('express');
const router = express.Router();
const pool = require('../db');

// API Nhận Webhook từ SePay (hoặc Casso)
// Endpoint: POST /api/webhooks/sepay
router.post('/sepay', async (req, res) => {
    try {
        // 1. BẢO MẬT: Kiểm tra Token từ SePay
        const SEPAY_TOKEN = process.env.SEPAY_WEBHOOK_TOKEN;
        const reqToken = req.headers['authorization'];
        
        // Chấp nhận cả "Bearer <token>" hoặc "<token>" trơn
        const isValid = reqToken && (reqToken === `Bearer ${SEPAY_TOKEN}` || reqToken === SEPAY_TOKEN || reqToken.includes(SEPAY_TOKEN));

        if (!SEPAY_TOKEN || !isValid) {
            console.warn('🚨 [Bảo mật] Phát hiện request Webhook không hợp lệ / sai Token! Token nhận được:', reqToken);
            return res.status(401).json({ success: false, message: 'Unauthorized webhook call' });
        }

        const payload = req.body;
        console.log('--- SEPAY WEBHOOK RECEIVED ---');
        console.log(payload);

        // Lấy dữ liệu từ Payload của SePay
        const { transferAmount, transferType, content, referenceCode } = payload;

        // Chỉ xử lý các giao dịch NẠP TIỀN (transferType === 'in')
        if (transferType !== 'in') {
            return res.json({ success: true, message: 'Not an incoming transfer' });
        }

        // Tỷ giá quy đổi (Mặc định: 25.000 VNĐ = 1 USD)
        const EXCHANGE_RATE = 25000;
        const usdAmount = parseFloat((transferAmount / EXCHANGE_RATE).toFixed(2));

        // Kiểm tra xem giao dịch này đã được xử lý chưa (dựa vào referenceCode)
        const [existing] = await pool.query('SELECT id FROM transactions WHERE reference_id = ?', [referenceCode]);
        if (existing.length > 0) {
            console.log(`[Webhook] Transaction ${referenceCode} already processed.`);
            return res.json({ success: true, message: 'Transaction already processed' });
        }

        // Regex bóc tách nội dung chuyển khoản để tìm User ID
        // Cú pháp người dùng chuyển: SKINLAND NAP <USER_ID>
        const match = content.match(/SKINLAND\s*NAP\s*(\d+)/i);
        
        if (!match) {
            console.log(`[Webhook] Không tìm thấy UID hợp lệ trong nội dung: ${content}`);
            return res.json({ success: true, message: 'Invalid content format' });
        }

        const userId = parseInt(match[1]);

        // Kiểm tra xem User ID có tồn tại không
        const [users] = await pool.query('SELECT id, balance FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            console.log(`[Webhook] User ID ${userId} không tồn tại.`);
            return res.json({ success: true, message: 'User not found' });
        }

        // Tiến hành cộng tiền
        const conn = await pool.getConnection();
        await conn.beginTransaction();
        try {
            // Cập nhật số dư
            await conn.query('UPDATE users SET balance = balance + ? WHERE id = ?', [usdAmount, userId]);

            // Ghi log giao dịch (Có lưu referenceCode)
            await conn.query(
                'INSERT INTO transactions (user_id, type, item_name, amount, reference_id) VALUES (?, ?, ?, ?, ?)',
                [userId, 'DEPOSIT', 'Nạp tiền qua Chuyển Khoản (Auto)', usdAmount, referenceCode]
            );

            await conn.commit();
            console.log(`[Webhook] Đã cộng thành công ${usdAmount}$ cho User ${userId}.`);
            
            // Gửi realtime notification nếu user đang online
            if (req.io) {
                req.io.to(`user_${userId}`).emit('notification', {
                    title: 'Nạp tiền thành công!',
                    message: `Bạn vừa được cộng $${usdAmount} vào tài khoản qua Ngân hàng.`,
                    type: 'success'
                });
                req.io.to(`user_${userId}`).emit('force_balance_update');
                req.io.to(`user_${userId}`).emit('deposit_success', { amount: usdAmount });
            }

            return res.json({ success: true, message: 'Deposit successful' });
        } catch (dbError) {
            await conn.rollback();
            throw dbError;
        } finally {
            conn.release();
        }

    } catch (error) {
        console.error('❌ [Webhook Error]:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});

module.exports = router;
