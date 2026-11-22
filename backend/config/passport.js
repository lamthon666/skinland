const passport = require('passport');
const SteamStrategy = require('passport-steam').Strategy;
const pool = require('../db');

passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
    try {
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
        if (!rows[0] || rows[0].is_banned) return done(null, false);
        done(null, rows[0]);
    } catch (err) { done(err, null); }
});
const BACKEND_URL = process.env.BACKEND_URL || `http://localhost:5000`;

passport.use(new SteamStrategy({
    returnURL: `${BACKEND_URL}/auth/steam/return`,
    realm: `${BACKEND_URL}/`, 
    apiKey: process.env.STEAM_API_KEY, 
    proxy: true, 
    timeout: 10000
  },
  async (identifier, profile, done) => {
    try {
        const steamId = profile.id;
        const username = profile.displayName;
        const avatar = profile.photos[2].value;
        const [existingUsers] = await pool.query('SELECT * FROM users WHERE steam_id = ?', [steamId]);
        
        if (existingUsers.length === 0) {
            const [result] = await pool.query('INSERT INTO users (steam_id, username, avatar_url, balance) VALUES (?, ?, ?, 0.00)', [steamId, username, avatar]);
            const [newUser] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
            return done(null, newUser[0]);
        } else {
            if (existingUsers[0].is_banned) return done(null, false, { message: 'Account suspended' });
            await pool.query('UPDATE users SET username = ?, avatar_url = ? WHERE steam_id = ?', [username, avatar, steamId]);
            return done(null, { ...existingUsers[0], username, avatar_url: avatar });
        }
    } catch (error) { return done(error, null); }
  }
));

module.exports = passport;
