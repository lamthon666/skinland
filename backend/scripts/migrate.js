require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../db');
const logger = require('../utils/logger');

const run = async () => {
    const connection = await pool.getConnection();
    try {
        await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
            name VARCHAR(255) PRIMARY KEY,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);
        const [appliedRows] = await connection.query('SELECT name FROM schema_migrations');
        const applied = new Set(appliedRows.map(row => row.name));
        const directory = path.join(__dirname, '../migrations');
        const files = fs.readdirSync(directory).filter(file => /^\d+.*\.js$/.test(file)).sort();
        for (const file of files) {
            if (applied.has(file)) continue;
            logger.info('migration_start', { migration: file });
            await require(path.join(directory, file))(connection);
            await connection.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
            logger.info('migration_complete', { migration: file });
        }
    } finally {
        connection.release();
        await pool.end();
    }
};

run().catch(error => {
    logger.error('migration_failed', { error: error.message, code: error.code });
    process.exitCode = 1;
});
