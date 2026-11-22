class CommerceRepository {
    constructor(pool) { this.pool = pool; }

    async withTransaction(work) {
        const connection = await this.pool.getConnection();
        try {
            await connection.beginTransaction();
            const result = await work(connection);
            await connection.commit();
            return result;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    redeemCode(userId, code) {
        return this.withTransaction(async (connection) => {
            const [codes] = await connection.query(
                'SELECT * FROM gift_codes WHERE code = ? AND current_uses < max_uses FOR UPDATE', [code]
            );
            if (!codes[0]) return { outcome: 'invalid' };
            const giftCode = codes[0];
            const [used] = await connection.query(
                'SELECT id FROM user_gift_codes WHERE user_id = ? AND code_id = ?', [userId, giftCode.id]
            );
            if (used.length) return { outcome: 'already_used' };
            await connection.query('UPDATE gift_codes SET current_uses = current_uses + 1 WHERE id = ?', [giftCode.id]);
            await connection.query('INSERT INTO user_gift_codes (user_id, code_id) VALUES (?, ?)', [userId, giftCode.id]);
            await connection.query('UPDATE users SET balance = balance + ? WHERE id = ?', [giftCode.value, userId]);
            await connection.query(
                'INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "PROMO_CODE", ?, ?)',
                [userId, `Redeem: ${giftCode.code}`, giftCode.value]
            );
            const [users] = await connection.query('SELECT balance FROM users WHERE id = ?', [userId]);
            return { outcome: 'redeemed', value: Number(giftCode.value), balance: Number(users[0].balance) };
        });
    }

    purchase(userId, itemIds) {
        return this.withTransaction(async (connection) => {
            const placeholders = itemIds.map(() => '?').join(',');
            const [items] = await connection.query(
                `SELECT o.id, s.name, o.price, o.seller_id, o.asset_id
                 FROM skin_offers o JOIN skins s ON o.skin_id = s.id
                 WHERE o.id IN (${placeholders}) FOR UPDATE`, itemIds
            );
            if (items.length !== itemIds.length) return { outcome: 'unavailable' };
            if (items.some(item => item.seller_id === userId)) return { outcome: 'own_item' };
            const total = items.reduce((sum, item) => sum + Number(item.price), 0);
            const [users] = await connection.query(
                'SELECT balance, kyc_status, trade_url FROM users WHERE id = ? FOR UPDATE', [userId]
            );
            const buyer = users[0];
            if (!buyer) return { outcome: 'user_missing' };
            if (!buyer.trade_url?.trim()) return { outcome: 'trade_url_required' };
            if (total > 100 && buyer.kyc_status !== 'verified') return { outcome: 'kyc_required' };
            if (Number(buyer.balance) < total) return { outcome: 'insufficient_balance' };
            await connection.query(
                'UPDATE users SET withdrawable_balance = LEAST(withdrawable_balance, GREATEST(0, balance - ?)), balance = balance - ? WHERE id = ?',
                [total, total, userId]
            );
            for (const item of items) {
                await connection.query(
                    'INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "BUY", ?, ?)',
                    [userId, `Escrow Hold: ${item.name}`, item.price]
                );
                await connection.query(
                    'INSERT INTO p2p_trades (seller_id, buyer_id, item_name, asset_id, price) VALUES (?, ?, ?, ?, ?)',
                    [item.seller_id, userId, item.name, item.asset_id, item.price]
                );
            }
            await connection.query(`DELETE FROM skin_offers WHERE id IN (${placeholders})`, itemIds);
            const [updated] = await connection.query('SELECT balance FROM users WHERE id = ?', [userId]);
            return { outcome: 'purchased', total, items, tradeUrl: buyer.trade_url, balance: Number(updated[0].balance) };
        });
    }

    createWithdrawal(userId, { amount, method, encryptedDetails }) {
        return this.withTransaction(async (connection) => {
            const [users] = await connection.query(
                'SELECT balance, withdrawable_balance, kyc_status FROM users WHERE id = ? FOR UPDATE', [userId]
            );
            const user = users[0];
            if (!user) return { outcome: 'user_missing' };
            if (user.kyc_status !== 'verified') return { outcome: 'kyc_required' };
            if (amount > Number(user.withdrawable_balance) || amount > Number(user.balance)) return { outcome: 'limit_exceeded' };
            await connection.query(
                'UPDATE users SET balance = balance - ?, withdrawable_balance = withdrawable_balance - ? WHERE id = ?',
                [amount, amount, userId]
            );
            const [withdrawal] = await connection.query(
                'INSERT INTO withdrawals (user_id, amount, method, details, status) VALUES (?, ?, ?, ?, "pending")',
                [userId, amount, method, encryptedDetails]
            );
            await connection.query(
                'INSERT INTO transactions (user_id, type, item_name, amount) VALUES (?, "WITHDRAW", ?, ?)',
                [userId, `Withdrawal #${withdrawal.insertId}`, amount]
            );
            const [updated] = await connection.query(
                'SELECT balance, withdrawable_balance FROM users WHERE id = ?', [userId]
            );
            return { outcome: 'created', id: withdrawal.insertId, user: updated[0] };
        });
    }

    processWebhook({ userId, amount, referenceCode }) {
        return this.withTransaction(async (connection) => {
            const [users] = await connection.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
            if (!users[0]) return { outcome: 'user_missing' };
            try {
                await connection.query(
                    'INSERT INTO transactions (user_id, type, item_name, amount, reference_id) VALUES (?, "DEPOSIT", ?, ?, ?)',
                    [userId, 'Bank Transfer Deposit (Auto)', amount, referenceCode]
                );
            } catch (error) {
                if (error.code === 'ER_DUP_ENTRY') return { outcome: 'duplicate' };
                throw error;
            }
            await connection.query('UPDATE users SET balance = balance + ? WHERE id = ?', [amount, userId]);
            return { outcome: 'credited', amount };
        });
    }
}

module.exports = { CommerceRepository };
