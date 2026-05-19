// backend/db.js
const mysql = require('mysql2/promise');
require('dotenv').config();


const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '110506',
    database: process.env.DB_NAME || 'skinland_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()
    .then(async (connection) => {
        console.log('✅ Kết nối MySQL thành công!');
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS bot_trades (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                items JSON NOT NULL,
                payout_amount DECIMAL(10,2) NOT NULL,
                status ENUM('pending', 'completed', 'rejected') DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
        await connection.query(createTableQuery);
        connection.release();
    })
    .catch(err => {
        console.error('❌ Lỗi kết nối MySQL:', err.message);
        console.log('Hãy đảm bảo bạn đã chạy XAMPP (Apache & MySQL) và tạo database skinland_db.');
    });

module.exports = pool;