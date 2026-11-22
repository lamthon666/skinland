const pool = require('../db'); 

const requireActiveUser = (req, res, next) => {
    if (req.isAuthenticated && req.isAuthenticated() && req.user?.is_banned) {
        return res.status(403).json({ success: false, message: 'This account has been suspended.' });
    }
    next();
};

const requireLogin = (req, res, next) => {
    if (!req.isAuthenticated || !req.isAuthenticated()) {
        return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', message: 'Authentication required.' });
    }
    next();
};

const createRequireAdmin = (database) => async (req, res, next) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false, message: "Chưa đăng nhập!" });
    try {
        const [rows] = await database.query('SELECT role FROM users WHERE id = ?', [req.user.id]);
        if (rows.length > 0 && rows[0].role === 'admin') return next();
        return res.status(403).json({ success: false, message: "Truy cập bị từ chối! Yêu cầu quyền Admin." });
    } catch (error) { 
        return res.status(500).json({ success: false }); 
    }
};
const requireAdmin = createRequireAdmin(pool);

module.exports = { requireAdmin, requireActiveUser, requireLogin, createRequireAdmin };
