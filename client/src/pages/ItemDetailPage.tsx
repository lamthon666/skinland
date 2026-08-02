import { API_BASE } from '../config/api';
// src/pages/ItemDetailPage.tsx
import React, { useState, useEffect } from 'react';

import { useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, ArrowLeft, Crosshair, Lock, Unlock, MousePointer2} from 'lucide-react';
import FloatBar from '../components/FloatBar';
import { useApp } from '../context/AppContext';

const ItemDetailPage: React.FC = () => {
  // Lấy ID súng và Độ mòn (Wear) từ URL
  const { id, wear } = useParams<{ id: string, wear: string }>();
  const navigate = useNavigate();
  
  const { addToCart } = useApp();

  const [skinInfo, setSkinInfo] = useState<any>(null);
  const [offers, setOffers] = useState<any[]>([]);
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
          <ArrowLeft size={16} /> Quay lại Chợ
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
              <Crosshair size={16} /> Xem trong game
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
                className="w-full bg-[#6b21a8] hover:bg-[#7e22ce] disabled:bg-gray-800 text-white py-4.5 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all shadow-[0_15px_30px_rgba(107,33,168,0.4)] disabled:shadow-none active:scale-95 flex items-center justify-center gap-3"
              >
                <ShoppingCart size={20} strokeWidth={3} /> Mua giá tốt nhất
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

        {/* ================= PHẦN DƯỚI: DANH SÁCH 920 OFFERS ================= */}
        <div className="w-full">
          <div className="flex items-center gap-3 border-b border-white/5 mb-6 pb-4">
            <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-3">
              <span className="text-[#00e5ff]">{offers.length}</span> món đang bán
            </h2>
          </div>

          <div className="flex flex-col gap-2">
            {offers.length > 0 ? offers.map((offer) => (
              <div key={offer.id} className="flex flex-wrap md:flex-nowrap items-center bg-[#1a1235] border border-white/5 p-4 rounded-xl hover:bg-[#211742] hover:border-[#00e5ff]/30 transition-all group gap-4">
                
                {/* 1. Ảnh nhỏ & Soi */}
                <div className="w-20 relative flex justify-center shrink-0">
                  <img src={skinInfo.image_url.startsWith('http') ? skinInfo.image_url : `${API_BASE}${skinInfo.image_url}`} alt="" className="w-16 opacity-80 group-hover:opacity-100 transition-opacity" />
                  <button className="absolute -bottom-1 -right-1 p-1.5 bg-black/60 hover:bg-black rounded-full opacity-0 group-hover:opacity-100 transition-all">
                    <MousePointer2 size={12}/>
                  </button>
                </div>

                {/* 2. Wear & Float Bar (XỬ LÝ ĐỒ TĨNH Ở ĐÂY) */}
                <div className="w-64 px-4 shrink-0">
                  {offer.float_value !== null ? (
                    <>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-black text-white uppercase">{offer.wear_tier?.replace('-', ' ')}</span>
                      </div>
                      <FloatBar value={offer.float_value} />
                    </>
                  ) : (
                    <div className="flex flex-col justify-center h-full">
                      <span className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] w-fit">
                        Đồ tĩnh
                      </span>
                      <p className="text-[13px] font-bold text-white mt-1.5 uppercase tracking-wide">
                        {skinInfo.weapon_type}
                      </p>
                    </div>
                  )}
                </div>

                {/* 3. Thông tin người bán */}
                <div className="w-60 px-4 flex items-center gap-3 border-l border-r border-white/5 shrink-0">
                  <img src={offer.seller_avatar || 'https://via.placeholder.com/36'} className="w-9 h-9 rounded-lg border border-white/10 object-cover shrink-0" alt="" />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black uppercase tracking-wider text-white truncate">{offer.seller_name}</span>
                      {offer.seller_kyc === 'verified' && (
                        <span className="text-[8px] bg-green-500/20 text-green-400 border border-green-500/30 px-1 py-0.5 rounded font-black uppercase tracking-widest shrink-0">KYC</span>
                      )}
                    </div>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">
                      {offer.seller_completed_trades || 0} Giao dịch P2P
                    </p>
                  </div>
                </div>

                {/* 4. Trade Lock Status */}
                <div className="flex-grow flex items-center justify-center shrink-0">
                  {offer.is_locked ? (
                    <span className="flex items-center gap-1.5 text-[10px] text-red-400 font-bold uppercase tracking-widest bg-red-500/10 px-3 py-1.5 rounded-full"><Lock size={12}/> Đang khóa</span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-[10px] text-green-400 font-bold uppercase tracking-widest bg-green-500/10 px-3 py-1.5 rounded-full"><Unlock size={12}/> Sẵn sàng</span>
                  )}
                </div>

                {/* 5. Giá tiền */}
                <div className="w-36 text-right px-4 shrink-0">
                  <span className="text-2xl font-[1000] text-white tracking-tighter">${parseFloat(offer.price).toFixed(2)}</span>
                </div>

                {/* 6. Hành động */}
                <div className="flex gap-2 shrink-0 ml-auto">
                  <button onClick={() => handleBuyNow(offer)} className="bg-white/5 hover:bg-white/10 text-white px-5 py-2.5 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all">
                    Mua ngay
                  </button>
                  <button 
                    onClick={() => handleAddToCart(offer)}
                    className="bg-[#6b21a8] hover:bg-[#7e22ce] text-white p-2.5 rounded-lg transition-all active:scale-90 shadow-lg"
                  >
                    <ShoppingCart size={18} strokeWidth={2.5}/>
                  </button>
                </div>
              </div>
            )) : (
              <div className="text-center py-20 text-gray-500 font-bold uppercase tracking-widest bg-[#1a1235] border border-white/5 rounded-xl">
                Hiện không có ai bán món đồ này.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ItemDetailPage;