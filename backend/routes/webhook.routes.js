const express = require('express');
const asyncHandler = require('../middlewares/asyncHandler');
const validate = require('../middlewares/validate');
const { webhookSchema } = require('../validations/commerce.schema');

const createWebhookRouter = (controller) => {
    const router = express.Router();
    router.post('/sepay', validate(webhookSchema), asyncHandler(controller.webhook));
    return router;
};

module.exports = { createWebhookRouter };
