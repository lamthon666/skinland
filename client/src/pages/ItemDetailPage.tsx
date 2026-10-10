import { API_BASE } from '../config/api';
// src/pages/ItemDetailPage.tsx
import React, { useState, useEffect } from 'react';

import { useParams, useNavigate } from 'react-router-dom';

import FloatBar from '../components/FloatBar';
import { useApp } from '../context/AppContext';

const ItemDetailPage: React.FC = () => {
  // Lấy ID súng và Độ mòn (Wear) từ URL
  const { id, wear } = useParams<{ id: string, wear: string }>();
  const navigate = useNavigate();
  
  const { user, addToCart } = useApp();

  const [skinInfo, setSkinInfo] = useState<any>(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [buyOrders, setBuyOrders] = useState<any[]>([]);
  const [showBuyOrderModal, setShowBuyOrderModal] = useState(false);
  const [buyOrderPrice, setBuyOrderPrice] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0); 
    if (!id || !wear) return;

    // Gọi API lấy dữ liệu Súng và danh sách Người bán
    fetch(`${API_BASE}/api/market/${id}/${wear}/offers`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSkinInfo(data.skin);
          setOffers(data.offers);
          setBuyOrders(data.buyOrders || []);
        } else {
          setError(data.message || "Không tìm thấy sản phẩm này.");
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Lỗi:", err);
        setError("Không thể kết nối đến máy chủ.");
        setLoading(false);
      });
  }, [id, wear]);

  // Hàm Add to Cart: ĐÃ FIX LỖI CHỐNG TRÙNG LẶP
  const handleAddToCart = (selectedOffer: any) => {
    return addToCart(selectedOffer, skinInfo);
  };

  // Hàm Buy Now: Xử lý logic mua ngay lập tức
  const handleBuyNow = (offer: any) => {
    // 1. Cố gắng thêm vào giỏ (Nó sẽ tự bị chặn nếu đã có sẵn trong giỏ)
    handleAddToCart(offer);
    // 2. Dù thêm thành công hay bị chặn vì trùng, thì cứ tự động đẩy qua trang Cart
    navigate('/cart');
  };

  const handlePlaceBuyOrder = async () => {
    if (!user) return alert("Vui lòng đăng nhập!");
    const price = parseFloat(buyOrderPrice);
    if (isNaN(price) || price <= 0) return alert("Giá không hợp lệ");
    
    setPlacingOrder(true);
    try {
      const res = await fetch(`${API_BASE}/api/buy-orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skinId: skinInfo.id,
          wearTier: isStaticItem ? null : wear,
          price: price
        })
      });
      const data = await res.json();
      if (data.success) {
        alert("Đã đặt mua thành công!");
        window.location.reload();
      } else {
        alert(data.message || "Có lỗi xảy ra");
      }
    } catch (err) {
      alert("Lỗi kết nối");
    }
    setPlacingOrder(false);
  };

  const handleCancelBuyOrder = async (id: number) => {
    if (!window.confirm("Bạn có chắc muốn hủy lệnh này? Tiền sẽ được hoàn lại ngay.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/buy-orders/${id}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        alert("Đã hủy lệnh thành công!");
        window.location.reload();
      } else {
        alert(data.message || "Có lỗi xảy ra");
      }
    } catch (err) {
      alert("Lỗi kết nối");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-[#00e5ff] animate-pulse">Đang tải danh sách bán...</p>
      </div>
    );
  }

  if (error || !skinInfo) {
    return (
      <div className="min-h-screen bg-[#130d26] text-white flex flex-col items-center justify-center">
        <h2 className="text-3xl font-black text-red-500 mb-4">LỖI TẢI TRANG</h2>
        <p className="text-gray-400 mb-8">{error}</p>
        <button onClick={() => navigate('/buy')} className="bg-white/10 px-6 py-3 rounded-xl hover:bg-white/20 transition">Quay lại Chợ</button>
      </div>
    );
  }

  // Tách tên (Ví dụ: "AK-47" và "Slate")
  const nameParts = skinInfo.name.includes('|') ? skinInfo.name.split('|') : [skinInfo.name, ''];
  // Lấy offer rẻ nhất
  const cheapestOffer = offers.length > 0 ? offers[0] : null;

  // Xác định xem đây có phải là đồ Static (không có độ mòn) hay không dựa vào URL param 'wear'
  const isStaticItem = wear === 'null' || wear === 'STANDARD' || wear === 'UNDEFINED';

  return (
    <div className="min-h-screen bg-[#130d26] text-white font-sans pb-20">
      <div className="max-w-[1200px] mx-auto px-8 py-8">
        
        {/* Nút Back */}
        <button onClick={() => navigate('/buy')} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-8 font-bold text-sm uppercase tracking-widest">
          ← Quay lại Chợ
        </button>

        {/* ================= PHẦN TRÊN: THÔNG TIN TỔNG QUAN ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-10 mb-20">
          
          {/* CỘT TRÁI: ẢNH SÚNG BỰ */}
          <div className="bg-[#1a1235] rounded-2xl border border-white/5 p-8 flex flex-col items-center justify-center relative shadow-2xl min-h-[500px] group overflow-hidden">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-purple-600/10 blur-[100px] rounded-full group-hover:bg-[#00e5ff]/10 transition-colors duration-700"></div>
            <img 
              src={skinInfo.image_url.startsWith('http') ? skinInfo.image_url : `${API_BASE}${skinInfo.image_url}`} 
              alt={skinInfo.name} 
              className="max-w-full max-h-[400px] object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative z-10 hover:scale-110 transition-transform duration-500" 
            />
            <button className="absolute bottom-6 bg-white/5 hover:bg-white/10 border border-white/10 text-white px-8 py-3 rounded-lg font-bold text-sm uppercase tracking-widest transition-colors flex items-center gap-2 backdrop-blur-md z-20">
              ⊕ Xem trong game
            </button>
          </div>

          {/* CỘT PHẢI: THÔNG SỐ & GIÁ RẺ NHẤT */}
          <div className="flex flex-col">
            <h1 className="text-4xl font-black text-white uppercase tracking-tight mb-2 leading-tight">
              {nameParts[0].trim()} <br/>
              {nameParts[1] && <span className="text-purple-400">{nameParts[1].trim()}</span>}
            </h1>
            
            {/* KIỂM TRA ĐỒ TĨNH ĐỂ HIỂN THỊ CHỮ DƯỚI TÊN */}
            <p className="text-[13px] font-black tracking-[0.2em] text-[#00e5ff] uppercase mb-8">
              {isStaticItem ? (skinInfo.weapon_type || 'STANDARD ITEM') : wear?.replace('-', ' ')}
            </p>
            
            <div className="bg-[#1a1235] rounded-2xl border border-white/5 p-8 mb-8 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-xs mb-1">Giá rẻ nhất</p>
                  <p className="text-5xl font-black text-[#00e5ff] tracking-tighter">
                    ${cheapestOffer ? parseFloat(cheapestOffer.price).toLocaleString('en-US', { minimumFractionDigits: 2 }) : 'N/A'}
                  </p>
                </div>
                {cheapestOffer && (
                  <div className="flex items-center gap-3 bg-[#130d26] border border-white/10 px-4 py-3 rounded-xl">
                    <img src={cheapestOffer.seller_avatar || 'https://via.placeholder.com/40'} className="w-10 h-10 rounded-lg border border-white/10 object-cover" alt="" />
                    <div className="text-left min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wider text-white truncate">{cheapestOffer.seller_name}</span>
                        {cheapestOffer.seller_kyc === 'verified' && (
                          <span className="text-[8px] bg-green-500/20 text-green-400 border border-green-500/30 px-1.5 py-0.5 rounded font-black uppercase tracking-widest">KYC</span>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">
                        {cheapestOffer.seller_completed_trades || 0} Giao dịch P2P
                      </p>
                    </div>
                  </div>
                )}
              </div>
              
              <button 
                disabled={!cheapestOffer}
                onClick={() => handleBuyNow(cheapestOffer)}
                className="w-full bg-[#6b21a8] hover:bg-[#7e22ce] disabled:bg-gray-800 text-white py-4.5 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all shadow-[0_15px_30px_rgba(107,33,168,0.4)] disabled:shadow-none active:scale-95 flex items-center justify-center gap-3 mb-3"
              >
                MUA GIÁ TỐT NHẤT
              </button>
              
              <button 
                onClick={() => setShowBuyOrderModal(true)}
                className="w-full bg-[#130d26] border border-[#00e5ff]/50 hover:bg-[#00e5ff]/10 text-[#00e5ff] py-4.5 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all shadow-[0_15px_30px_rgba(0,229,255,0.1)] active:scale-95 flex items-center justify-center gap-3"
              >
                ĐẶT MUA (BUY ORDER)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#1a1235] rounded-xl border border-white/5 p-5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Loại vũ khí</p>
                <p className="text-xl font-black text-white">{skinInfo.weapon_type}</p>
              </div>
              <div className="bg-[#1a1235] rounded-xl border border-white/5 p-5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Bộ sưu tập</p>
                <p className="text-sm font-bold text-white uppercase truncate">The Skinland Col.</p>
              </div>
            </div>
          </div>
        </div>

        {/* ================= PHẦN DƯỚI: DANH SÁCH OFFERS & BUY ORDERS ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          
          {/* CỘT TRÁI: DANH SÁCH ĐANG BÁN */}
          <div className="w-full">
            <div className="flex items-center gap-3 border-b border-white/5 mb-6 pb-4">
              <h2 className="text-xl font-black uppercase tracking-tighter flex items-center gap-3">
                <span className="text-[#00e5ff]">{offers.length}</span> ĐANG BÁN
              </h2>
            </div>

            <div className="flex flex-col gap-2">
              {offers.length > 0 ? offers.map((offer) => (
                <div key={offer.id} className="flex flex-col sm:flex-row items-center bg-[#1a1235] border border-white/5 p-4 rounded-xl hover:bg-[#211742] hover:border-[#00e5ff]/30 transition-all gap-4">
                  {/* Wear / Type */}
                  <div className="w-full sm:w-auto flex-grow flex items-center gap-4">
                    {offer.float_value !== null ? (
                      <div className="w-32">
                        <span className="text-[10px] font-black text-white uppercase mb-1 block">{offer.wear_tier?.replace('-', ' ')}</span>
                        <FloatBar value={offer.float_value} />
                      </div>
                    ) : (
                      <span className="bg-white/5 border border-white/10 px-2 py-1 rounded text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        ĐỒ TĨNH
                      </span>
                    )}
                  </div>
                  
                  {/* Price */}
                  <div className="text-right">
                    <span className="text-xl font-black text-white tracking-tighter">${parseFloat(offer.price).toFixed(2)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button onClick={() => handleBuyNow(offer)} className="flex-1 sm:flex-none bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all">
                      MUA NGAY
                    </button>
                    <button 
                      onClick={() => handleAddToCart(offer)}
                      className="bg-[#6b21a8] hover:bg-[#7e22ce] text-white p-2 rounded-lg transition-all active:scale-90"
                    >
                      MUA
                    </button>
                  </div>
                </div>
              )) : (
                <div className="text-center py-10 text-gray-500 font-bold uppercase tracking-widest bg-[#1a1235] border border-white/5 rounded-xl">
                  KHÔNG CÓ AI BÁN.
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: DANH SÁCH ĐẶT MUA */}
          <div className="w-full">
            <div className="flex items-center gap-3 border-b border-white/5 mb-6 pb-4">
              <h2 className="text-xl font-black uppercase tracking-tighter flex items-center gap-3">
                <span className="text-purple-400">{buyOrders.length}</span> ĐẶT MUA
              </h2>
            </div>

            <div className="flex flex-col gap-2">
              {buyOrders.length > 0 ? buyOrders.map((order) => (
                <div key={order.id} className="flex flex-col sm:flex-row items-center bg-[#1a1235] border border-white/5 p-4 rounded-xl hover:bg-[#211742] hover:border-purple-500/30 transition-all gap-4">
                  {/* Buyer Info */}
                  <div className="w-full sm:w-auto flex-grow flex items-center gap-3">
                    <img src={order.buyer_avatar || 'https://via.placeholder.com/36'} className="w-8 h-8 rounded-lg border border-white/10 object-cover" alt="" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-black uppercase tracking-wider text-white truncate">{order.buyer_name}</span>
                      <span className="text-[9px] text-gray-500 font-bold uppercase tracking-widest mt-0.5">NGƯỜI ĐẶT MUA</span>
                    </div>
                  </div>
                  
                  {/* Price */}
                  <div className="text-right">
                    <span className="text-xl font-black text-purple-400 tracking-tighter">${parseFloat(order.price).toFixed(2)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 w-full sm:w-auto">
                    {user?.id === order.user_id ? (
                      <button 
                        onClick={() => handleCancelBuyOrder(order.id)} 
                        className="flex-1 sm:flex-none bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all"
                      >
                        HỦY LỆNH
                      </button>
                    ) : (
                      <button className="flex-1 sm:flex-none bg-white/5 text-gray-500 px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-wider cursor-not-allowed">
                        CHỈ XEM
                      </button>
                    )}
                  </div>
                </div>
              )) : (
                <div className="text-center py-10 text-gray-500 font-bold uppercase tracking-widest bg-[#1a1235] border border-white/5 rounded-xl">
                  CHƯA CÓ LỆNH ĐẶT MUA.
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* MODAL ĐẶT MUA */}
      {showBuyOrderModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1235] border border-white/10 rounded-2xl p-8 max-w-md w-full shadow-2xl relative">
            <h3 className="text-2xl font-black text-white uppercase tracking-widest mb-2">ĐẶT MUA</h3>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-6 leading-relaxed">
              TIỀN SẼ BỊ TRỪ NGAY LẬP TỨC VÀO LỆNH. NẾU BẠN HỦY LỆNH, TIỀN SẼ ĐƯỢC HOÀN LẠI VÀO SỐ DƯ TÀI KHOẢN.
            </p>

            <div className="mb-6">
              <label className="block text-xs font-black text-[#00e5ff] uppercase tracking-widest mb-2">GIÁ MUỐN MUA (USD)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-black">$</span>
                <input 
                  type="number"
                  step="0.01"
                  value={buyOrderPrice}
                  onChange={(e) => setBuyOrderPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#130d26] border border-white/10 rounded-xl py-4 pl-8 pr-4 text-white font-black text-xl tracking-wider focus:outline-none focus:border-[#00e5ff]/50 transition-colors"
                />
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => setShowBuyOrderModal(false)}
                className="flex-1 bg-white/5 hover:bg-white/10 text-white py-4 rounded-xl font-black text-xs tracking-widest uppercase transition-colors"
              >
                HỦY BỎ
              </button>
              <button 
                onClick={handlePlaceBuyOrder}
                disabled={placingOrder || !buyOrderPrice}
                className="flex-1 bg-[#00e5ff] hover:bg-[#00cce6] disabled:bg-gray-800 text-black disabled:text-gray-500 py-4 rounded-xl font-black text-xs tracking-widest uppercase transition-colors"
              >
                {placingOrder ? 'ĐANG XỬ LÝ...' : 'XÁC NHẬN'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ItemDetailPage;