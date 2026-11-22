const columnNames = async (connection, table) => {
    const [rows] = await connection.query(
        'SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [table]
    );
    return new Map(rows.map(row => [row.COLUMN_NAME, row.DATA_TYPE]));
};

module.exports = async (connection) => {
    const giftColumns = await columnNames(connection, 'gift_codes');
    if (!giftColumns.has('max_uses')) await connection.query('ALTER TABLE gift_codes ADD COLUMN max_uses INT NOT NULL DEFAULT 1');
    if (!giftColumns.has('current_uses')) {
        await connection.query('ALTER TABLE gift_codes ADD COLUMN current_uses INT NOT NULL DEFAULT 0');
        if (giftColumns.has('is_used')) {
            await connection.query('UPDATE gift_codes SET current_uses = CASE WHEN is_used = 1 THEN 1 ELSE 0 END');
        }
    }
    await connection.query(`CREATE TABLE IF NOT EXISTS user_gift_codes (
        id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, code_id INT NOT NULL,
        used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_user_gift_code (user_id, code_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (code_id) REFERENCES gift_codes(id) ON DELETE CASCADE
    )`);

    const transactionColumns = await columnNames(connection, 'transactions');
    if (!transactionColumns.has('reference_id')) {
        await connection.query('ALTER TABLE transactions ADD COLUMN reference_id VARCHAR(191) NULL');
    }
    const [referenceIndexes] = await connection.query(
        `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'reference_id' AND NON_UNIQUE = 0`
    );
    if (!referenceIndexes.length) await connection.query('CREATE UNIQUE INDEX uq_transactions_reference_id ON transactions(reference_id)');

    const withdrawalColumns = await columnNames(connection, 'withdrawals');
    if (withdrawalColumns.get('details') !== 'text') {
        await connection.query('ALTER TABLE withdrawals MODIFY COLUMN details TEXT NOT NULL');
    }
};
