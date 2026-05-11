const pool = require('../db'); 

const requireAdmin = async (req, res, next) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false, message: "Chưa đăng nhập!" });
    try {
        const [rows] = await pool.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
        if (rows.length > 0 && rows[0].role === 'admin') return next();
        return res.status(403).json({ success: false, message: "Truy cập bị từ chối! Yêu cầu quyền Admin." });
    } catch (error) { 
        return res.status(500).json({ success: false }); 
    }
};

module.exports = { requireAdmin };
