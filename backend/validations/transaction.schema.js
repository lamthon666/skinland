// backend/validations/transaction.schema.js
const { z } = require('zod');

// Khuôn kiểm tra Rút tiền
const withdrawSchema = z.object({
    body: z.object({
        amount: z.number({ 
            required_error: "The withdrawal amount is required.", 
            invalid_type_error: "The withdrawal amount must be a number." 
        })
        .min(10, "error: minimum withdrawal is $10")
        .max(50000, "error: max withdrawal is $10, max is $50,000"),
        
        method: z.enum(['bank', 'visa', 'mastercard', 'skrill', 'neteller', 'crypto'], {
            errorMap: () => ({ message: "The payment method is invalid!" })
        }),
        
        bankInfo: z.string()
        .min(10, "The payment information is missing or too short")
        .max(1000, "The payment information is too long")
    })
});

// Khuôn kiểm tra Nhập Mã Code
const redeemSchema = z.object({
    body: z.object({
        code: z.string({ required_error: "The code is required." })
        .trim()
        .min(4, "The code must be at least 4 characters long.")
        .max(20, "The code is invalid.")
    })
});

module.exports = { withdrawSchema, redeemSchema };
