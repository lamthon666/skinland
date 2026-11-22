const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const validate = require('../middlewares/validate');
const { strictLimiter } = require('../middlewares/rateLimiter');
const { requireLogin } = require('../middlewares/auth');
const { redeemSchema, withdrawSchema } = require('../validations/transaction.schema');
const { buySchema } = require('../validations/commerce.schema');

const createCommerceRouter = (controller) => {
    const router = express.Router();
    router.post('/redeem', strictLimiter, requireLogin, validate(redeemSchema), asyncHandler(controller.redeem));
    router.post('/buy', strictLimiter, requireLogin, validate(buySchema), asyncHandler(controller.buy));
    router.post('/withdraw', strictLimiter, requireLogin, validate(withdrawSchema), asyncHandler(controller.withdraw));
    return router;
};

module.exports = { createCommerceRouter };
