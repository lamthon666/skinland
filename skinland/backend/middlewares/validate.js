// backend/middlewares/validate.js
const validate = (schema) => (req, res, next) => {
    try {
        // Dùng Zod để ép kiểu và kiểm tra req.body, req.query, req.params
        schema.parse({
            body: req.body,
            query: req.query,
            params: req.params,
        });
        next(); // Nếu dữ liệu chuẩn xác -> Cho phép đi tiếp vào API
    } catch (error) {
        // Nếu dữ liệu sai (ví dụ gửi chữ vào ô nhập tiền), chặn lại và báo lỗi chi tiết
        return res.status(400).json({
            success: false,
            message: error.errors[0].message, 
            details: error.errors.map(err => ({
                field: err.path.join('.'),
                message: err.message
            }))
        });
    }
};

module.exports = validate;