const crypto = require('crypto');
require('dotenv').config();

if (process.env.NODE_ENV === 'production' && !process.env.ENCRYPTION_KEY) {
    throw new Error('ENCRYPTION_KEY is required in production');
}
const RAW_KEY = process.env.ENCRYPTION_KEY || 'skinland_local_encryption_key_only';
const ENCRYPTION_KEY = crypto.createHash('sha256').update(RAW_KEY).digest(); 
const IV_LENGTH = 12;

function encryptData(text) {
    if (!text) return text;
    try {
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return `v2:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted}`;
    } catch (error) { throw new Error('Unable to encrypt sensitive data', { cause: error }); }
}

function decryptData(text) {
    if (!text) return text;
    if (text.startsWith('v2:')) {
        try {
            const [, ivHex, tagHex, encryptedText] = text.split(':');
            const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(ivHex, 'hex'));
            decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
            return decipher.update(encryptedText, 'hex', 'utf8') + decipher.final('utf8');
        } catch { return 'Decryption Failed/Invalid Key'; }
    }
    // Backward-compatible reader for records encrypted by the previous AES-CBC format.
    const isEncryptedFormat = /^[0-9a-fA-F]{32}:[0-9a-fA-F]+$/.test(text);
    if (!isEncryptedFormat) return text;
    try {
        let textParts = text.split(':');
        let iv = Buffer.from(textParts[0], 'hex');
        let encryptedText = textParts[1];
        let decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) { return "Decryption Failed/Invalid Key"; }
}

module.exports = { encryptData, decryptData };
