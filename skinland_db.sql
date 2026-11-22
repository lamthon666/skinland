-- Clean SkinLand schema. This file intentionally contains no production/user data.
CREATE DATABASE IF NOT EXISTS skinland_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE skinland_db;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  steam_id VARCHAR(50) NOT NULL UNIQUE,
  username VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  withdrawable_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  trade_url VARCHAR(255),
  email VARCHAR(255),
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_status ENUM('unverified','pending','verified','rejected') NOT NULL DEFAULT 'unverified',
  kyc_document_url VARCHAR(255),
  kyc_document_back_url VARCHAR(255),
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE skins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  weapon_type VARCHAR(100),
  image_url TEXT,
  UNIQUE KEY uq_skins_name (name)
);

CREATE TABLE skin_offers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  skin_id INT NOT NULL,
  seller_id INT NOT NULL,
  price DECIMAL(15,2) NOT NULL,
  float_value DECIMAL(12,10),
  wear_tier VARCHAR(50),
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  asset_id VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_offer_skin FOREIGN KEY (skin_id) REFERENCES skins(id),
  CONSTRAINT fk_offer_seller FOREIGN KEY (seller_id) REFERENCES users(id)
);

CREATE TABLE transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(50),
  item_name VARCHAR(255) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  reference_id VARCHAR(191) UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transaction_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE deposits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  method VARCHAR(50) NOT NULL,
  memo VARCHAR(100),
  proof_url VARCHAR(255) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_deposit_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE withdrawals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  method VARCHAR(50) NOT NULL,
  details TEXT NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_withdrawal_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE gift_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  value DECIMAL(15,2) NOT NULL,
  max_uses INT NOT NULL DEFAULT 1,
  current_uses INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_gift_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  code_id INT NOT NULL,
  used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_gift_code (user_id, code_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (code_id) REFERENCES gift_codes(id)
);

CREATE TABLE sold_assets (
  asset_id VARCHAR(100) PRIMARY KEY,
  user_id INT NOT NULL,
  sold_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE user_inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  asset_id VARCHAR(100) NOT NULL UNIQUE,
  class_id VARCHAR(100),
  market_hash_name VARCHAR(255),
  image_url TEXT,
  wear_tier VARCHAR(50),
  suggested_price DECIMAL(15,2),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE bot_trades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  items JSON NOT NULL,
  payout_amount DECIMAL(15,2) NOT NULL,
  status ENUM('pending','completed','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE p2p_trades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,
  buyer_id INT NOT NULL,
  item_name VARCHAR(255) NOT NULL,
  asset_id VARCHAR(100) NOT NULL,
  price DECIMAL(15,2) NOT NULL,
  status ENUM('pending_seller','pending_buyer','completed','disputed','cancelled') NOT NULL DEFAULT 'pending_seller',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id),
  FOREIGN KEY (buyer_id) REFERENCES users(id)
);

CREATE TABLE buy_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  skin_id INT NOT NULL,
  wear_tier VARCHAR(50),
  price DECIMAL(15,2) NOT NULL,
  status ENUM('active','fulfilled','cancelled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (skin_id) REFERENCES skins(id)
);

CREATE TABLE system_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL
);

INSERT INTO system_settings (setting_key, setting_value) VALUES ('exchange_rate', '25000');
