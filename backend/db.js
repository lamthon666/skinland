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
        const createP2PTableQuery = `
            CREATE TABLE IF NOT EXISTS p2p_trades (
                id INT AUTO_INCREMENT PRIMARY KEY,
                seller_id INT NOT NULL,
                buyer_id INT NOT NULL,
                item_name VARCHAR(255) NOT NULL,
                asset_id VARCHAR(50) NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                status ENUM('pending_seller', 'pending_buyer', 'completed', 'disputed', 'cancelled') DEFAULT 'pending_seller',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
        const createBuyOrdersTableQuery = `
            CREATE TABLE IF NOT EXISTS buy_orders (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                skin_id INT NOT NULL,
                wear_tier VARCHAR(50),
                price DECIMAL(10,2) NOT NULL,
                status ENUM('active', 'fulfilled', 'cancelled') DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
        await connection.query(createTableQuery);
        await connection.query(createP2PTableQuery);
        await connection.query(createBuyOrdersTableQuery);

        connection.release();
    })
    .catch(err => {
        console.error('❌ Lỗi kết nối MySQL:', err.message);
        console.log('Hãy đảm bảo bạn đã chạy XAMPP (Apache & MySQL) và tạo database skinland_db.');
    });

module.exports = pool;