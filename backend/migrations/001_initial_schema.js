const fs = require('fs');
const path = require('path');

module.exports = async (connection) => {
    let sql = fs.readFileSync(path.join(__dirname, '../../skinland_db.sql'), 'utf8');
    sql = sql
        .replace(/CREATE DATABASE[^;]+;/i, '')
        .replace(/USE\s+skinland_db\s*;/i, '')
        .replace(/CREATE TABLE\s+(?!IF NOT EXISTS)/gi, 'CREATE TABLE IF NOT EXISTS ')
        .replace(/INSERT INTO system_settings/i, 'INSERT IGNORE INTO system_settings');
    const statements = sql.split(';').map(statement => statement.trim()).filter(Boolean);
    for (const statement of statements) await connection.query(statement);
};
