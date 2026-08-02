const express = require('express');
const passport = require('passport');
const router = express.Router();

// Đọc tại runtime (không phải module load) để .env kịp nạp
const getFrontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';

router.get('/steam', passport.authenticate('steam', { session: true }));

router.get('/steam/return',
    passport.authenticate('steam', { failureRedirect: '/', session: true }),
    (req, res) => {
        console.log('[Auth] Steam login OK, user:', req.user?.username, '| redirecting to', getFrontendUrl());
        res.redirect(getFrontendUrl());
    }
);

router.get('/user', (req, res) => {
    if (req.isAuthenticated()) {
        return res.json({ success: true, user: req.user });
    }
    res.status(401).json({ success: false });
});

router.get('/logout', (req, res) => {
    req.logout((err) => {
        if (err) return res.status(500).json({ success: false });
        req.session.destroy(() => {
            res.clearCookie('skinland_session', { path: '/' });
            res.redirect(getFrontendUrl());
        });
    });
});

module.exports = router;