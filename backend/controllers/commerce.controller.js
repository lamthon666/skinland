const { CommerceService } = require('../services/commerce.service');

class CommerceController {
    constructor(service) { this.service = service; }

    redeem = async (req, res) => {
        const result = await this.service.redeem(req.user.id, req.body.code);
        res.json({ success: true, message: 'Code redeemed!', newBalance: result.balance });
    };

    buy = async (req, res) => {
        const result = await this.service.buy(req.user.id, req.body.itemIds);
        res.json({ success: true, message: 'Payment successful. Funds are held in escrow.', newBalance: result.balance });
    };

    withdraw = async (req, res) => {
        const result = await this.service.withdraw(req.user.id, req.body);
        res.json({ success: true, message: 'Withdrawal request submitted.', user: result.user });
    };

    webhook = async (req, res) => {
        const expectedToken = process.env.SEPAY_WEBHOOK_TOKEN;
        if (!CommerceService.verifyWebhookToken(req.headers.authorization, expectedToken)) {
            return res.status(401).json({ success: false, message: 'Unauthorized webhook call' });
        }
        const result = await this.service.processSePay(req.body);
        const messages = {
            ignored: 'Not an incoming transfer',
            invalid_content: 'Invalid content format',
            user_missing: 'User not found',
            duplicate: 'Transaction already processed',
            credited: 'Deposit successful'
        };
        res.json({ success: true, message: messages[result.outcome] });
    };
}

module.exports = { CommerceController };
