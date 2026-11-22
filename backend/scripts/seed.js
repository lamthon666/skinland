require('dotenv').config();
const pool = require('../db');
const logger = require('../utils/logger');

const run = async () => {
    await pool.query(
        `INSERT INTO system_settings (setting_key, setting_value) VALUES ('exchange_rate', '25000')
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`
    );
    await pool.query(
        `INSERT INTO gift_codes (code, value, max_uses, current_uses) VALUES
         ('DEMO10', 10, 100, 0), ('WELCOME5', 5, 1000, 0)
         ON DUPLICATE KEY UPDATE value = VALUES(value), max_uses = VALUES(max_uses)`
    );
    logger.info('seed_complete', { note: 'Only synthetic, non-user demo data was inserted.' });
    await pool.end();
};

run().catch(error => {
    logger.error('seed_failed', { error: error.message, code: error.code });
    process.exitCode = 1;
});
