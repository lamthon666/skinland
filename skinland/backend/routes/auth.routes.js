const express = require('express');
const passport = require('passport');
const router = express.Router();

const FRONTEND_URL = process.env.FRONTEND_URL;

router.get('/steam', passport.authenticate('steam'));

router.get('/steam/return', passport.authenticate('steam', { failureRedirect: FRONTEND_URL }), (req, res) => {
    res.redirect(FRONTEND_URL);
});

router.get('/user', (req, res) => {
    req.isAuthenticated() ? res.json({ success: true, user: req.user }) : res.status(401).json({ success: false });
});

router.get('/logout', (req, res) => {
    req.logout((err) => {
        if (err) return res.status(500).json({ success: false });
        req.session.destroy(() => { 
            res.clearCookie('skinland_session', { path: '/' }); 
            res.redirect(FRONTEND_URL); 
        });
    });
});

module.exports = router;