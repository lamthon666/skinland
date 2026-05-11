const crypto = require('crypto');
require('dotenv').config();

const RAW_KEY = process.env.ENCRYPTION_KEY || 'SkinLandSuperSecretKey2026'; 
const ENCRYPTION_KEY = crypto.createHash('sha256').update(RAW_KEY).digest(); 
const IV_LENGTH = 16; 

function encryptData(text) {
    if (!text) return text;
    try {
        let iv = crypto.randomBytes(IV_LENGTH);
        let cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return iv.toString('hex') + ':' + encrypted;
    } catch (error) { return text; }
}

function decryptData(text) {
    if (!text) return text;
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