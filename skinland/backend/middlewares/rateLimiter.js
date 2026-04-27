const rateLimit = require('express-rate-limit');

const globalLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, 
    max: 100, 
    message: { success: false, message: "Quá nhiều yêu cầu mạng, vui lòng chậm lại!" }
});

const strictLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 15, 
    message: { success: false, message: "Thao tác quá nhanh! Hệ thống nghi ngờ spam, vui lòng đợi 1 phút." }
});

module.exports = { globalLimiter, strictLimiter };