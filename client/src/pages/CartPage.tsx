import { API_BASE } from '../config/api';
// src/pages/CartPage.tsx
import React, { useState, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';
import { ShoppingCart, Trash2, ArrowRight, ShieldCheck, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';

const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // 1. Lấy dữ liệu giỏ hàng và LỌC TRÙNG LẶP
  useEffect(() => {
    const savedCart = JSON.parse(localStorage.getItem('cart') || '[]');
    
    // FIX LỖI: Dùng Map để lọc bỏ các món đồ bị add trùng ID (do bấm cả Add và Buy Now)
    const uniqueCart = Array.from(
      new Map(savedCart.map((item: any) => [item.id, item])).values()
    );

    // Nếu phát hiện có đồ trùng bị loại bỏ, lưu lại giỏ hàng cho sạch sẽ
    if (uniqueCart.length !== savedCart.length) {
      localStorage.setItem('cart', JSON.stringify(uniqueCart));
    }

    setCartItems(uniqueCart);
    window.scrollTo(0, 0);
  }, []);

  // 2. Hàm xóa 1 món đồ khỏi giỏ
  const handleRemoveItem = (cartIdToRemove: string) => {
    const updatedCart = cartItems.filter(item => item.cartId !== cartIdToRemove);
    setCartItems(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
    window.dispatchEvent(new Event('cart-updated')); // Báo cho Navbar cập nhật số lượng
    toast.success("Đã xóa khỏi giỏ hàng", {
      style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }
    });
  };

  // Tính tổng tiền chỉ để HIỂN THỊ (không gửi lên Backend nữa)
  const totalAmount = cartItems.reduce((sum, item) => sum + (item.price || 0), 0);

  // 3. Hàm xử lý Thanh toán (Gọi API)
  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    setIsProcessing(true);

    try {
      // BẢO MẬT: Chỉ gửi danh sách ID lên máy chủ. Backend sẽ tự tính tiền!
      const itemIds = cartItems.map(item => item.id);

      const res = await fetch(`${API_BASE}/api/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', 
        body: JSON.stringify({ itemIds }) // Đã gỡ bỏ totalAmount
      });

      const data = await res.json();

      if (data.success) {
        // Thanh toán thành công -> Xóa sạch giỏ hàng
        setCartItems([]);
        localStorage.removeItem('cart');
        
        // Cập nhật lại Navbar (Giỏ hàng về 0, Tiền bị trừ đi)
        window.dispatchEvent(new Event('cart-updated'));
        window.dispatchEvent(new Event('balance-updated'));

        toast.success(`🎉 ${data.message}`, {
          duration: 4000,
          style: { background: '#1a1235', color: '#00e5ff', border: '1px solid rgba(0,229,255,0.5)' }
        });
        
        // Chuyển hướng về trang chủ hoặc kho đồ sau 2 giây
        setTimeout(() => navigate('/'), 2000);
      } else {
        // Lỗi (Thường là do không đủ tiền hoặc đồ đã bị người khác mua)
        toast.error(`❌ ${data.message}`, {
          duration: 4000,
          style: { background: '#1a1235', color: '#ff4444', border: '1px solid rgba(255,68,68,0.5)' }
        });
        
        // Mẹo: Nếu lỗi do vật phẩm không tồn tại, tự động tải lại trang sau 2s
        if (data.message.includes('không còn tồn tại')) {
           setTimeout(() => window.location.reload(), 2000);
        }
      }
    } catch (err) {
      console.error(err);
      toast.error("Lỗi kết nối đến máy chủ thanh toán!");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#130d26] text-white font-sans pb-20">
      <div className="max-w-[1200px] mx-auto px-8 py-10">
        
        <div className="mb-10 flex items-center gap-4">
          <ShoppingCart size={32} className="text-[#00e5ff]" />
          <h1 className="text-4xl font-black uppercase tracking-tight">Giỏ hàng của bạn</h1>
          <span className="bg-purple-600/20 text-purple-400 px-3 py-1 rounded-full text-sm font-bold border border-purple-500/30">
            {cartItems.length} món đồ
          </span>
        </div>

        {cartItems.length === 0 ? (
          <div className="bg-[#1a1235] border border-white/5 rounded-2xl p-16 flex flex-col items-center justify-center text-center shadow-lg">
            <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-6">
              <ShoppingCart size={40} className="text-gray-500" />
            </div>
            <h2 className="text-2xl font-black text-white uppercase tracking-widest mb-3">Giỏ hàng trống</h2>
            <p className="text-gray-400 mb-8 max-w-md">Có vẻ như bạn chưa thêm món đồ nào vào giỏ. Hãy dạo quanh chợ để tìm những món đồ xịn sò nhé!</p>
            <button 
              onClick={() => navigate('/buy')}
              className="bg-[#00e5ff] hover:bg-cyan-400 text-[#130d26] px-8 py-4 rounded-xl font-black text-sm tracking-[0.1em] uppercase transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)] active:scale-95"
            >
              Dạo quanh chợ
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
            
            {/* DANH SÁCH SẢN PHẨM TRONG GIỎ */}
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div key={item.cartId} className="bg-[#1a1235] border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-6 shadow-md hover:border-purple-500/30 transition-colors group">
                  
                  {/* Ảnh */}
                  <div className="w-full sm:w-32 h-24 bg-black/40 rounded-lg flex items-center justify-center p-2 relative overflow-hidden">
                    <div className="absolute inset-0 bg-purple-500/10 blur-xl"></div>
                    <img src={item.imageUrl} alt={item.name} className="max-w-full max-h-full object-contain relative z-10 drop-shadow-lg group-hover:scale-110 transition-transform duration-300" />
                  </div>
                  
                  {/* Thông tin */}
                  <div className="flex-grow text-center sm:text-left">
                    <h3 className="text-lg font-bold text-white uppercase tracking-tight">{item.name}</h3>
                    <p className="text-[11px] font-black tracking-widest text-[#00e5ff] uppercase mt-1">{item.wearTier}</p>
                  </div>
                  
                  {/* Giá & Nút xóa */}
                  <div className="flex items-center gap-6">
                    <p className="text-2xl font-black text-white">${item.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                    <button 
                      onClick={() => handleRemoveItem(item.cartId)}
                      className="w-10 h-10 bg-red-500/10 hover:bg-red-500 border border-red-500/20 hover:border-red-500 rounded-lg flex items-center justify-center text-red-500 hover:text-white transition-all"
                      title="Xóa khỏi giỏ hàng"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* BẢNG TỔNG KẾT THANH TOÁN (SUMMARY) */}
            <aside className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden sticky top-[100px]">
              <div className="p-6 border-b border-white/5 bg-[#201545]">
                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
                  <Wallet className="text-[#00e5ff]" size={24} /> Tóm tắt đơn hàng
                </h2>
              </div>

              <div className="p-6">
                <div className="space-y-4 mb-6">
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Tạm tính ({cartItems.length} món)</span>
                    <span className="text-white">${totalAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Phí giao dịch</span>
                    <span className="text-green-400">MIỄN PHÍ</span>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-6 mb-8">
                  <div className="flex justify-between items-end">
                    <span className="text-[12px] font-black uppercase tracking-[0.2em] text-gray-500">Tổng cộng</span>
                    <span className="text-4xl font-black text-[#00e5ff] tracking-tighter">
                      ${totalAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button 
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="w-full bg-[#6b21a8] hover:bg-[#7e22ce] disabled:bg-gray-800 disabled:text-gray-500 text-white py-5 rounded-xl font-black text-[15px] tracking-[0.1em] uppercase transition-all shadow-[0_15px_30px_rgba(107,33,168,0.4)] disabled:shadow-none active:scale-95 flex items-center justify-center gap-3"
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Đang xử lý...
                    </>
                  ) : (
                    <>Thanh toán <ArrowRight size={20} strokeWidth={3} /></>
                  )}
                </button>
                
                <div className="mt-5 flex items-center justify-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  <ShieldCheck size={14} className="text-green-500"/>
                  <span>Đảm bảo giao hàng an toàn</span>
                </div>
              </div>
            </aside>
            
          </div>
        )}
      </div>
    </div>
  );
};

export default CartPage;