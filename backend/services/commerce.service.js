const crypto = require('crypto');
const { AppError } = require('../utils/appError');

class CommerceService {
    constructor({ repository, encryptData, io }) {
        this.repository = repository;
        this.encryptData = encryptData;
        this.io = io;
    }

    async redeem(userId, rawCode) {
        const result = await this.repository.redeemCode(userId, rawCode.trim().toUpperCase());
        if (result.outcome === 'invalid') throw new AppError(404, 'Invalid or expired code.', 'CODE_INVALID');
        if (result.outcome === 'already_used') throw new AppError(409, 'You have already used this code.', 'CODE_ALREADY_USED');
        this.io?.to(`user_${userId}`).emit('force_balance_update');
        return result;
    }

    async buy(userId, rawItemIds) {
        const itemIds = [...new Set(rawItemIds.map(Number))];
        const result = await this.repository.purchase(userId, itemIds);
        const errors = {
            unavailable: [409, 'An item has already been purchased or no longer exists.', 'ITEM_UNAVAILABLE'],
            own_item: [400, 'You cannot purchase your own listed item.', 'OWN_ITEM'],
            trade_url_required: [400, 'Configure your Steam Trade URL before purchasing.', 'TRADE_URL_REQUIRED'],
            kyc_required: [403, 'KYC verification is required for purchases over $100.', 'KYC_REQUIRED'],
            insufficient_balance: [400, 'Insufficient balance.', 'INSUFFICIENT_BALANCE'],
            user_missing: [404, 'User not found.', 'USER_NOT_FOUND']
        };
        if (errors[result.outcome]) throw new AppError(...errors[result.outcome]);
        for (const item of result.items) {
            this.io?.to(`user_${item.seller_id}`).emit('notification', {
                title: 'Item Sold! Deliver Now',
                message: `You sold ${item.name}. Send the item to the buyer through Steam.`,
                type: 'info', actionUrl: result.tradeUrl
            });
        }
        this.io?.to(`user_${userId}`).emit('force_balance_update');
        return result;
    }

    async withdraw(userId, payload) {
        const result = await this.repository.createWithdrawal(userId, {
            amount: payload.amount,
            method: payload.method,
            encryptedDetails: this.encryptData(payload.bankInfo)
        });
        if (result.outcome === 'kyc_required') throw new AppError(403, 'KYC verification is required.', 'KYC_REQUIRED');
        if (result.outcome === 'limit_exceeded') throw new AppError(400, 'Withdrawal exceeds the available balance.', 'WITHDRAW_LIMIT_EXCEEDED');
        if (result.outcome === 'user_missing') throw new AppError(404, 'User not found.', 'USER_NOT_FOUND');
        this.io?.to('admins').emit('new_withdraw_request');
        return result;
    }

    async processSePay(payload) {
        if (payload.transferType !== 'in') return { outcome: 'ignored' };
        const match = payload.content.match(/SKINLAND\s*NAP\s*(\d+)/i);
        if (!match) return { outcome: 'invalid_content' };
        const amount = Number((payload.transferAmount / 25000).toFixed(2));
        if (amount <= 0) throw new AppError(400, 'Amount is too small.', 'INVALID_AMOUNT');
        const result = await this.repository.processWebhook({
            userId: Number(match[1]), amount, referenceCode: payload.referenceCode.trim()
        });
        if (result.outcome === 'credited') {
            const room = `user_${Number(match[1])}`;
            this.io?.to(room).emit('notification', {
                title: 'Deposit Successful!', message: `You received $${amount.toFixed(2)} via Bank Transfer.`, type: 'success'
            });
            this.io?.to(room).emit('force_balance_update');
            this.io?.to(room).emit('deposit_success', { amount });
        }
        return result;
    }

    static verifyWebhookToken(received, expected) {
        if (typeof received !== 'string' || typeof expected !== 'string') return false;
        const token = received.startsWith('Bearer ') ? received.slice(7) : received;
        const a = Buffer.from(token);
        const b = Buffer.from(expected);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
    }
}

module.exports = { CommerceService };
