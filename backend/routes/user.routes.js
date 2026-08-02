const express = require('express');
const router = express.Router();
const pool = require('../db');
const axios = require('axios');

const inventoryCache = new Map();

// BỘ NHỚ ĐỆM CHO GIÁ SKIN TỪ CÁC NGUỒN (SteamAnalyst, ByMykel, Built-in)
let globalSkinPrices = new Map();
let lastPricesUpdate = 0;

const BUILTIN_PRICE_DICTIONARY = {
    "AK-47 | Redline (Field-Tested)": 15.50,
    "AK-47 | Redline (Minimal Wear)": 45.00,
    "AK-47 | Asiimov (Field-Tested)": 28.50,
    "AK-47 | Slate (Field-Tested)": 3.20,
    "AK-47 | Vulcan (Field-Tested)": 210.00,
    "AWP | Asiimov (Field-Tested)": 85.00,
    "AWP | Redline (Field-Tested)": 32.00,
    "AWP | Dragon Lore (Field-Tested)": 4500.00,
    "AWP | Atheris (Field-Tested)": 2.50,
    "M4A4 | Howl (Field-Tested)": 3200.00,
    "M4A4 | Neo-Noir (Field-Tested)": 5.80,
    "M4A1-S | Printstream (Field-Tested)": 140.00,
    "M4A1-S | Hyper Beast (Field-Tested)": 18.50,
    "Desert Eagle | Printstream (Field-Tested)": 38.00,
    "Desert Eagle | Blaze (Factory New)": 650.00,
    "Glock-18 | Water Elemental (Field-Tested)": 4.20,
    "USP-S | Kill Confirmed (Field-Tested)": 48.00,
    "USP-S | Neo-Noir (Field-Tested)": 12.00,
    "★ Karambit | Doppler (Factory New)": 1250.00,
    "★ Karambit | Fade (Factory New)": 1800.00,
    "★ Butterfly Knife | Doppler (Factory New)": 1950.00,
    "★ M9 Bayonet | Doppler (Factory New)": 1400.00,
    "★ Skeleton Knife | Fade (Factory New)": 1600.00,
    "★ Sport Gloves | Pandora's Box (Field-Tested)": 2200.00,
    "★ Specialist Gloves | Crimson Kimono (Field-Tested)": 1100.00
};

const estimateFallbackPrice = (marketHashName = "") => {
    if (BUILTIN_PRICE_DICTIONARY[marketHashName]) return BUILTIN_PRICE_DICTIONARY[marketHashName];
    
    let base = 12.00;
    const name = marketHashName.toLowerCase();
    
    if (name.includes("karambit") || name.includes("butterfly") || name.includes("m9 bayonet")) base = 650.00;
    else if (name.includes("★") && name.includes("knife")) base = 280.00;
    else if (name.includes("★") && (name.includes("gloves") || name.includes("wraps"))) base = 220.00;
    else if (name.includes("dragon lore") || name.includes("howl") || name.includes("gungnir")) base = 3500.00;
    else if (name.includes("ak-47")) base = 25.00;
    else if (name.includes("awp")) base = 35.00;
    else if (name.includes("m4a4") || name.includes("m4a1-s")) base = 20.00;
    else if (name.includes("desert eagle") || name.includes("usp-s") || name.includes("glock-18")) base = 10.00;
    else if (name.includes("case") || name.includes("container") || name.includes("capsule")) base = 3.50;
    else if (name.includes("key")) base = 2.50;
    
    if (name.includes("factory new")) base *= 1.4;
    else if (name.includes("minimal wear")) base *= 1.15;
    else if (name.includes("well-worn")) base *= 0.85;
    else if (name.includes("battle-scarred")) base *= 0.7;
    
    return parseFloat(base.toFixed(2));
};

const getSkinPrice = async (marketHashName) => {
    if (!marketHashName) return 10.00;
    if (globalSkinPrices.has(marketHashName)) {
        return globalSkinPrices.get(marketHashName);
    }

    try {
        const saRes = await axios.get(`https://www.steamanalyst.com/api/v1/prices?market_name=${encodeURIComponent(marketHashName)}`, {
            headers: {
                'Authorization': 'Bearer sa_live_c3283ecc6cc2ddefd7ff9d52e497af4e221f627f15aacb83d216fa2d9f64a42a',
                'Accept': 'application/json'
            },
            timeout: 6000
        });
        if (saRes.data && typeof saRes.data.price === 'number' && saRes.data.price > 0) {
            const price = parseFloat(saRes.data.price.toFixed(2));
            globalSkinPrices.set(marketHashName, price);
            return price;
        }
    } catch (err) {
        // Fallback tự động khi API hạn mức hoặc ngắt quãng
    }

    const fallbackPrice = estimateFallbackPrice(marketHashName);
    globalSkinPrices.set(marketHashName, fallbackPrice);
    return fallbackPrice;
};

const updateSkinPrices = async () => {
    try {
        if (Date.now() - lastPricesUpdate < 12 * 60 * 60 * 1000 && globalSkinPrices.size > 100) return;
        console.log("Loading CS2 base price dictionary & SteamAnalyst engine...");
        
        Object.entries(BUILTIN_PRICE_DICTIONARY).forEach(([name, price]) => {
            globalSkinPrices.set(name, price);
        });

        lastPricesUpdate = Date.now();
        console.log(`Successfully initialized ${globalSkinPrices.size} base skin prices in cache.`);
    } catch (e) {
        console.error("Failed to update skin prices:", e.message);
    }
};

// Chạy lần đầu khi khởi động server
updateSkinPrices();
// Tự động cập nhật mỗi 12 giờ
setInterval(updateSkinPrices, 12 * 60 * 60 * 1000);

// Lấy lịch sử giao dịch
router.get('/history', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const [totalRows] = await pool.query('SELECT COUNT(*) as total FROM transactions WHERE user_id = ?', [req.user.id]);
        const [rows] = await pool.query('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [req.user.id, limit, offset]);

        res.json({
            success: true,
            transactions: rows,
            pagination: { total: totalRows[0].total, page, totalPages: Math.ceil(totalRows[0].total / limit) }
        });
    } catch (error) { res.status(500).json({ success: false }); }
});

// Lưu Trade URL
router.post('/trade-url', async (req, res) => {
    if (!req.isAuthenticated() || !req.body.tradeUrl.includes('steamcommunity.com')) return res.status(400).json({ success: false });
    await pool.query('UPDATE users SET trade_url = ? WHERE id = ?', [req.body.tradeUrl, req.user.id]);
    res.json({ success: true, message: "Saved!" });
});

// Lấy kho đồ Steam
router.get('/inventory', async (req, res) => {
    if (!req.isAuthenticated() || !req.user) return res.status(401).json({ success: false, message: "Not logged in via Steam." });
    let steamId = (req.user.steam_id || req.user.steamid || "").toString().trim();

    try {
        const [soldRows] = await pool.query('SELECT asset_id FROM sold_assets WHERE user_id = ?', [req.user.id]);
        const soldAssetIds = soldRows.map(r => String(r.asset_id));
        const [marketRows] = await pool.query('SELECT asset_id FROM skin_offers WHERE seller_id = ?', [req.user.id]);
        const marketAssetIds = marketRows.map(r => String(r.asset_id));

        let inventory = [];
        let isMock = false;
        let steamErrorStatus = null;
        let steamErrorMessage = null;
        const cachedData = inventoryCache.get(steamId) || inventoryCache.get(`user_${req.user.id}`);

        if (cachedData && (Date.now() - cachedData.timestamp < 86400000) && !cachedData.isMock) {
            inventory = cachedData.inventory;
            isMock = false;
        } else {
            try {
                const response = await axios.get(`https://steamcommunity.com/inventory/${steamId}/730/2`, {
                    params: { l: 'english', count: 2000 },
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
                        'Accept': 'application/json, text/plain, */*',
                        'Referer': `https://steamcommunity.com/profiles/${steamId}/inventory`
                    },
                    timeout: 10000
                });
                if (response.data && response.data.assets) {
                    const { assets, descriptions } = response.data;
                    const rawItems = await Promise.all(assets.map(async (asset) => {
                        const description = descriptions.find(d => d.classid === asset.classid && d.instanceid === asset.instanceid);
                        if (!description || description.tradable === 0) return null;
                        const imageUrl = description.icon_url ? `https://community.cloudflare.steamstatic.com/economy/image/${description.icon_url}` : '';
                        const exteriorTag = description.tags?.find(t => t.category === "Exterior");
                        const typeTag = description.tags?.find(t => t.category === "Type");

                        const marketHashName = description.market_hash_name || description.market_name || description.name;
                        const realPrice = await getSkinPrice(marketHashName);

                        return {
                            id: asset.assetid, name: description.name,
                            wearTier: exteriorTag ? exteriorTag.localized_tag_name.toUpperCase() : (typeTag ? typeTag.localized_tag_name.toUpperCase() : "STANDARD"),
                            price: realPrice, imageUrl: imageUrl, isStatic: !exteriorTag
                        };
                    }));
                    inventory = rawItems.filter(item => item !== null);
                }
            } catch (steamErr) {
                steamErrorStatus = steamErr.response?.status || null;
                if (steamErrorStatus === 429) {
                    steamErrorMessage = "Steam đang hạn chế truy cập API kho đồ từ máy chủ (Lỗi 429 - Too Many Requests).";
                } else if (steamErrorStatus === 403) {
                    steamErrorMessage = "Kho đồ Steam của bạn đang ở chế độ Riêng tư (Private / Friends Only).";
                } else {
                    steamErrorMessage = `Không thể kết nối tới Steam (${steamErr.message}).`;
                }
            }

            if (inventory.length === 0) {
                isMock = true;
                const MOCK_INVENTORY = [
                    { id: `mock_user_${req.user.id}_ak47`, name: 'AK-47 | Redline', wearTier: 'FIELD-TESTED', price: 15.50, imageUrl: 'https://community.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlPPNSI_-RHGavzedxuPUnFniykEtzsWWBzoyuIiifaAchDZUjTOZe4RC_w4buM-6z7wzbgokUyzK-0H08hRGDMA', isStatic: false },
                    { id: `mock_user_${req.user.id}_awp`, name: 'AWP | Asiimov', wearTier: 'FIELD-TESTED', price: 85.00, imageUrl: 'https://community.steamstatic.com/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpot621CABQRvG_CztT09m7g5KOhcj4OrzZglRd4cJ5nqfH84Lz3Qy2rUU4ZzjwdoCQJAU-NVzR-AO6lejs0MTv6pnMwHNr7HQq4nfD30vgKj1rOtg', isStatic: false },
                    { id: `mock_user_${req.user.id}_knife`, name: 'Karambit | Doppler', wearTier: 'FACTORY NEW', price: 1250.00, imageUrl: 'https://community.steamstatic.com/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpovbSsLQjf1f_7Jz1D_9O5q4uEmcj4OrzZglRd4cJ5nqeWpYj20ADt_kdtNmGicYfEI1M3ZA2CrFe2w--6g5XquMmd1n84vwWw', isStatic: false },
                    { id: `mock_user_${req.user.id}_m4a4`, name: 'M4A4 | Howl', wearTier: 'MINIMAL WEAR', price: 3200.00, imageUrl: 'https://community.steamstatic.com/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpou-6kejhz2v_Nfz5H_uO1gb-Gw_alIITgG16E18Bw3tzApIjxiwLl-BI-Yz_zLI6VdVU9ZQvXrgLoxOq-hcW6ucifmnB9-n51YqjHnmg', isStatic: false }
                ];
                inventory = MOCK_INVENTORY;
            } else {
                // Chỉ cache khi lấy được kho đồ thật từ Steam thành công
                if (steamId) inventoryCache.set(steamId, { inventory, timestamp: Date.now(), isMock: false });
                inventoryCache.set(`user_${req.user.id}`, { inventory, timestamp: Date.now(), isMock: false });
            }
        }

        const availableInventory = inventory.filter(item => !soldAssetIds.includes(String(item.id))).map(item => ({ ...item, isListed: marketAssetIds.includes(String(item.id)) }));
        res.json({ success: true, inventory: availableInventory, isMock, steamErrorStatus, steamErrorMessage });
    } catch (error) { res.status(500).json({ success: false, message: "Internal server error." }); }
});

router.post('/inventory/import-json', async (req, res) => {
    if (!req.isAuthenticated() || !req.user) return res.status(401).json({ success: false, message: "Chưa đăng nhập." });
    let steamId = (req.user.steam_id || req.user.steamid || "").toString().trim();
    
    try {
        const { rawJson } = req.body;
        if (!rawJson || typeof rawJson !== 'object') {
            return res.status(400).json({ success: false, message: "Dữ liệu JSON không hợp lệ." });
        }

        const assets = rawJson.assets || [];
        const descriptions = rawJson.descriptions || [];

        if (assets.length === 0 || descriptions.length === 0) {
            return res.status(400).json({ success: false, message: "Không tìm thấy vật phẩm (assets/descriptions rỗng). Kiểm tra lại nội dung JSON." });
        }

        const rawItems = await Promise.all(assets.map(async (asset) => {
            const description = descriptions.find(d => d.classid === asset.classid && d.instanceid === asset.instanceid);
            if (!description) return null;
            // Cho phép cả vật phẩm có tradable === 0 (bỏ qua cờ khóa 7 ngày để thử nghiệm P2P)
            const imageUrl = description.icon_url ? `https://community.cloudflare.steamstatic.com/economy/image/${description.icon_url}` : '';
            const exteriorTag = description.tags?.find(t => t.category === "Exterior");
            const typeTag = description.tags?.find(t => t.category === "Type");

            const marketHashName = description.market_hash_name || description.market_name || description.name;
            const realPrice = await getSkinPrice(marketHashName);

            return {
                id: asset.assetid, name: description.name,
                wearTier: exteriorTag ? exteriorTag.localized_tag_name.toUpperCase() : (typeTag ? typeTag.localized_tag_name.toUpperCase() : "STANDARD"),
                price: realPrice, imageUrl: imageUrl, isStatic: !exteriorTag
            };
        }));
        const inventory = rawItems.filter(item => item !== null);

        if (inventory.length === 0) {
            return res.status(400).json({ success: false, message: "Không phân tích được vật phẩm nào từ JSON này." });
        }

        if (steamId) {
            inventoryCache.set(steamId, { inventory, timestamp: Date.now(), isMock: false });
        }
        inventoryCache.set(`user_${req.user.id}`, { inventory, timestamp: Date.now(), isMock: false });

        res.json({ success: true, message: `Đã nhập thành công ${inventory.length} vật phẩm thật từ Steam!` });
    } catch (error) {
        console.error("Import JSON Error:", error);
        res.status(500).json({ success: false, message: "Lỗi xử lý JSON." });
    }
});

// Lấy lịch sử thông báo tổng hợp từ DB
router.get('/notifications', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ success: false });
    const userId = req.user.id;
    try {
        const notifs = [];

        // 1. Giao dịch tiền tệ (mua bán, nạp tiền, rút tiền)
        const [txRows] = await pool.query(
            'SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]
        );
        for (const tx of txRows) {
            let title = 'Giao dịch';
            let message = `${tx.item_name}`;
            let type = 'info';
            let actionUrl = '/history';
            if (tx.type === 'BUY') {
                title = 'Đã mua vật phẩm'; type = 'info'; actionUrl = '/history?tab=p2p';
                message = `Bạn đã mua ${tx.item_name} với giá $${Math.abs(parseFloat(tx.amount)).toFixed(2)}`;
            } else if (tx.type === 'P2P_SOLD') {
                title = 'Bán P2P thành công'; type = 'success'; actionUrl = '/history?tab=p2p';
                message = `${tx.item_name} — Đã cộng $${parseFloat(tx.amount).toFixed(2)} vào tài khoản`;
            } else if (tx.type === 'BID_ESCROW') {
                title = 'Đặt lệnh mua (Buy Order)'; type = 'info'; actionUrl = '/history?tab=bids';
                message = `Tạm khóa $${Math.abs(parseFloat(tx.amount)).toFixed(2)} cho lệnh mua`;
            } else if (tx.type === 'DEPOSIT' || tx.type === 'PROMO_CODE') {
                title = 'Nạp tiền thành công'; type = 'success';
                message = `Đã cộng $${parseFloat(tx.amount).toFixed(2)} vào tài khoản`;
            } else if (tx.type === 'WITHDRAW') {
                title = 'Yêu cầu rút tiền'; type = 'info';
                message = `Yêu cầu rút $${Math.abs(parseFloat(tx.amount)).toFixed(2)} đang chờ duyệt`;
            }
            notifs.push({ id: `tx_${tx.id}`, title, message, type, time: tx.created_at, read: true, actionUrl });
        }

        // 2. Giao dịch P2P
        const [p2pRows] = await pool.query(
            `SELECT * FROM p2p_trades WHERE seller_id = ? OR buyer_id = ? ORDER BY created_at DESC LIMIT 15`,
            [userId, userId]
        );
        for (const tr of p2pRows) {
            const isSeller = tr.seller_id === userId;
            let title = 'Giao dịch P2P';
            let message = `${tr.item_name} — $${parseFloat(tr.price).toFixed(2)}`;
            let type = 'info';
            const actionUrl = '/history?tab=p2p';
            if (tr.status === 'pending_seller') {
                title = isSeller ? 'Bán P2P thành công - Gửi đồ ngay!' : 'Đã đặt mua P2P - Chờ gửi đồ';
                message = isSeller
                    ? `Bạn đã bán được ${tr.item_name} với giá $${parseFloat(tr.price).toFixed(2)}. Nhấp để mở Trade URL gửi đồ cho người mua!`
                    : `Bạn đã mua ${tr.item_name} với giá $${parseFloat(tr.price).toFixed(2)}. Tiền đang tạm giữ trong Escrow, chờ người bán gửi đồ qua Steam.`;
            } else if (tr.status === 'pending_buyer') {
                title = isSeller ? 'Đã gửi Trade Offer P2P' : 'Người bán đã gửi Trade Offer!';
                message = isSeller
                    ? `Bạn đã báo cáo gửi Trade Offer cho ${tr.item_name}. Đang chờ người mua bấm xác nhận trên sàn.`
                    : `Người bán đã gửi món đồ ${tr.item_name}. Vui lòng vào Steam chấp nhận Trade và quay lại sàn bấm Đã nhận đồ!`;
            } else if (tr.status === 'completed') {
                title = isSeller ? 'Giao dịch P2P hoàn tất - Đã giải ngân' : 'Nhận đồ P2P thành công!';
                type = 'success';
                message = isSeller
                    ? `Người mua đã xác nhận. Hệ thống đã giải ngân $${(parseFloat(tr.price) * 0.95).toFixed(2)} (sau phí 5%) vào tài khoản của bạn.`
                    : `Bạn đã xác nhận nhận thành công ${tr.item_name}. Giao dịch hoàn tất tốt đẹp!`;
            } else if (tr.status === 'disputed') {
                title = 'Khiếu nại giao dịch P2P (Dispute)'; type = 'warning';
                message = `Giao dịch ${tr.item_name} đang trong trạng thái khiếu nại. Tiền được giữ an toàn tại Escrow chờ Admin kiểm tra log Steam.`;
            }
            notifs.push({ id: `p2p_${tr.id}_${tr.status}`, title, message, type, time: tr.updated_at || tr.created_at, read: tr.status === 'completed', actionUrl });
        }

        // 3. Bargain / Mặc cả
        try {
            const [bgRows] = await pool.query(
                `SELECT b.*, s.name as skin_name FROM p2p_bargains b
                 JOIN skin_offers o ON b.offer_id = o.id
                 JOIN skins s ON o.skin_id = s.id
                 WHERE b.buyer_id = ? OR b.seller_id = ?
                 ORDER BY b.created_at DESC LIMIT 15`,
                [userId, userId]
            );
            for (const bg of bgRows) {
                const isBuyer = bg.buyer_id === userId;
                let title = 'Đề nghị trả giá';
                let message = `${bg.skin_name} — $${parseFloat(bg.bargain_price).toFixed(2)}`;
                let type = 'info';
                const actionUrl = '/history?tab=bargains';
                if (bg.status === 'pending') {
                    title = isBuyer ? 'Đã gửi trả giá' : 'Có người trả giá mới!';
                    message = isBuyer
                        ? `Bạn đề nghị mua ${bg.skin_name} với giá $${parseFloat(bg.bargain_price).toFixed(2)}`
                        : `Có người đề nghị mua ${bg.skin_name} với giá $${parseFloat(bg.bargain_price).toFixed(2)}`;
                } else if (bg.status === 'accepted') {
                    title = isBuyer ? 'Trả giá được chấp nhận!' : 'Đã chấp nhận trả giá';
                    type = 'success';
                    message = isBuyer
                        ? `Người bán đồng ý giá $${parseFloat(bg.bargain_price).toFixed(2)} cho ${bg.skin_name}!`
                        : `Bạn đã đồng ý bán ${bg.skin_name} với giá $${parseFloat(bg.bargain_price).toFixed(2)}`;
                } else if (bg.status === 'rejected') {
                    title = 'Trả giá bị từ chối'; type = 'warning';
                    message = `Mức giá $${parseFloat(bg.bargain_price).toFixed(2)} cho ${bg.skin_name} bị từ chối`;
                }
                notifs.push({ id: `bg_${bg.id}_${bg.status}`, title, message, type, time: bg.created_at, read: bg.status !== 'pending', actionUrl });
            }
        } catch (_) { /* Bảng p2p_bargains có thể chưa tồn tại */ }

        notifs.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
        res.json({ success: true, notifications: notifs });
    } catch (error) {
        console.error('❌ Lỗi GET /notifications:', error.message);
        res.status(500).json({ success: false });
    }
});

module.exports = router;