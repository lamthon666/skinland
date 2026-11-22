const express = require('express');
const passport = require('passport');
const router = express.Router();
const logger = require('../utils/logger');

// Resolve at request time so environment configuration has already loaded.
const getFrontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';

router.get('/steam', passport.authenticate('steam', { session: true }));

router.get('/steam/return',
    passport.authenticate('steam', { failureRedirect: '/', session: true }),
    (req, res) => {
        logger.info('steam_login_success', { userId: req.user?.id });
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
