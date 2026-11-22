const test = require('node:test');
const assert = require('node:assert/strict');
const { CommerceService } = require('../services/commerce.service');

const createIo = () => {
    const events = [];
    return { events, to: room => ({ emit: (event, payload) => events.push({ room, event, payload }) }) };
};

class InMemoryRepository {
    constructor() {
        this.codes = new Map([['DEMO10', { value: 10, remaining: 1 }]]);
        this.usedCodes = new Set();
        this.offers = new Map([[1, { id: 1, name: 'Demo Skin', price: 25, seller_id: 2, asset_id: 'asset-1' }]]);
        this.references = new Set();
        this.balance = 100;
        this.lock = Promise.resolve();
    }
    async serialized(work) {
        const previous = this.lock;
        let release;
        this.lock = new Promise(resolve => { release = resolve; });
        await previous;
        try { return await work(); } finally { release(); }
    }
    redeemCode(userId, code) {
        return this.serialized(async () => {
            const gift = this.codes.get(code);
            if (!gift || gift.remaining <= 0) return { outcome: 'invalid' };
            const key = `${userId}:${code}`;
            if (this.usedCodes.has(key)) return { outcome: 'already_used' };
            gift.remaining -= 1; this.usedCodes.add(key); this.balance += gift.value;
            return { outcome: 'redeemed', value: gift.value, balance: this.balance };
        });
    }
    purchase(userId, itemIds) {
        return this.serialized(async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            const items = itemIds.map(id => this.offers.get(id)).filter(Boolean);
            if (items.length !== itemIds.length) return { outcome: 'unavailable' };
            itemIds.forEach(id => this.offers.delete(id));
            const total = items.reduce((sum, item) => sum + item.price, 0);
            this.balance -= total;
            return { outcome: 'purchased', items, total, tradeUrl: 'https://steamcommunity.com/tradeoffer/new/?partner=1&token=x', balance: this.balance };
        });
    }
    async createWithdrawal(userId, data) {
        this.lastWithdrawal = { userId, ...data }; this.balance -= data.amount;
        return { outcome: 'created', id: 1, user: { balance: this.balance, withdrawable_balance: this.balance } };
    }
    processWebhook({ userId, amount, referenceCode }) {
        return this.serialized(async () => {
            if (this.references.has(referenceCode)) return { outcome: 'duplicate' };
            this.references.add(referenceCode); this.balance += amount;
            return { outcome: 'credited', userId, amount };
        });
    }
}

const setup = () => {
    const repository = new InMemoryRepository();
    const io = createIo();
    return { repository, io, service: new CommerceService({ repository, io, encryptData: value => `encrypted:${value}` }) };
};

test('concurrent purchases allow exactly one buyer to acquire an offer', async () => {
    const { service } = setup();
    const results = await Promise.allSettled([service.buy(10, [1]), service.buy(11, [1])]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.find(result => result.status === 'rejected').reason.code, 'ITEM_UNAVAILABLE');
});

test('withdrawal encrypts details, deducts funds and notifies admins', async () => {
    const { service, repository, io } = setup();
    const result = await service.withdraw(10, { amount: 20, method: 'visa', bankInfo: 'card-details' });
    assert.equal(repository.lastWithdrawal.encryptedDetails, 'encrypted:card-details');
    assert.equal(result.user.balance, 80);
    assert.ok(io.events.some(event => event.room === 'admins' && event.event === 'new_withdraw_request'));
});

test('redeem code can be used only once', async () => {
    const { service } = setup();
    assert.equal((await service.redeem(10, 'demo10')).balance, 110);
    await assert.rejects(() => service.redeem(10, 'demo10'));
});

test('repeated webhook reference credits balance only once', async () => {
    const { service, repository } = setup();
    const payload = { transferType: 'in', transferAmount: 250000, content: 'SKINLAND NAP 10', referenceCode: 'REF-1' };
    assert.equal((await service.processSePay(payload)).outcome, 'credited');
    assert.equal((await service.processSePay(payload)).outcome, 'duplicate');
    assert.equal(repository.balance, 110);
});

test('webhook token requires an exact match', () => {
    assert.equal(CommerceService.verifyWebhookToken('Bearer secret', 'secret'), true);
    assert.equal(CommerceService.verifyWebhookToken('Bearer secret-extra', 'secret'), false);
});
