const { z } = require('zod');

const buySchema = z.object({
    body: z.object({
        itemIds: z.array(z.coerce.number().int().positive()).min(1).max(20)
    })
});

const webhookSchema = z.object({
    body: z.object({
        transferAmount: z.coerce.number().positive(),
        transferType: z.string().min(1).max(20),
        content: z.string().min(1).max(500),
        referenceCode: z.string().trim().min(1).max(191)
    })
});

module.exports = { buySchema, webhookSchema };
