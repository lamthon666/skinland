const { z } = require('zod');
const { AppError } = require('../utils/appError');

const boundedText = (max = 255) => z.string().trim().min(1).max(max);
const positiveNumber = z.coerce.number().positive().max(1_000_000);
const positiveId = z.coerce.number().int().positive();
const genericBody = z.record(z.string(), z.unknown()).refine(value => Object.keys(value).length <= 50, 'Too many request fields');
const genericQuery = z.record(z.string(), z.union([z.string().max(500), z.array(z.string().max(500))]));

const rules = [
    ['POST', /^\/api\/admin\/giftcodes$/, z.object({ code: boundedText(50), value: positiveNumber, maxUses: positiveId.max(100000) })],
    ['POST', /^\/api\/admin\/broadcast$/, z.object({ message: boundedText(1000) })],
    ['POST', /^\/api\/admin\/settings\/exchange-rate$/, z.object({ rate: positiveNumber })],
    ['POST', /^\/api\/admin\/users\/\d+\/balance$/, z.object({ amount: z.coerce.number().finite().min(-1_000_000).max(1_000_000) })],
    ['POST', /^\/api\/admin\/p2p-disputes\/\d+\/resolve$/, z.object({ action: z.enum(['refund_buyer', 'force_payout_seller']) })],
    ['POST', /^\/api\/market\/cancel$/, z.object({ assetId: boundedText(100) })],
    ['POST', /^\/api\/user\/email\/send-code$/, z.object({ email: z.string().email().max(255) })],
    ['POST', /^\/api\/user\/email\/verify$/, z.object({ otp: z.coerce.string().regex(/^\d{6}$/) })],
    ['POST', /^\/api\/(?:user\/)?trade-url$/, z.object({ tradeUrl: z.string().url().max(500) })],
    ['POST', /^\/api\/p2p-trades\/\d+\/(?:sent|received|dispute)$/, z.object({}).passthrough()],
    ['POST', /^\/api\/buy-orders$/, z.object({ skinId: positiveId, wearTier: z.string().max(50).nullish(), price: positiveNumber })],
    ['POST', /^\/api\/buy-orders\/\d+\/cancel$/, z.object({}).passthrough()]
];

const validateApiRequest = (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.startsWith('multipart/form-data')) return next();
    const pathname = new URL(req.originalUrl, 'http://local').pathname;
    const rule = rules.find(([method, pattern]) => method === req.method && pattern.test(pathname));
    const schema = rule?.[2] || genericBody;
    const bodyResult = schema.safeParse(req.body || {});
    const queryResult = genericQuery.safeParse(req.query || {});
    const issues = [...(bodyResult.error?.issues || []), ...(queryResult.error?.issues || [])];
    if (issues.length) {
        return next(new AppError(400, issues[0].message, 'VALIDATION_ERROR', issues.map(issue => ({
            field: issue.path.join('.'), message: issue.message
        }))));
    }
    next();
};

module.exports = { validateApiRequest };
