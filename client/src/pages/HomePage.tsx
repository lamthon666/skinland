// src/pages/HomePage.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { DollarSign, Eye, Clock, ShieldCheck, Zap } from 'lucide-react';

import { API_BASE } from '../config/api';

const HomePage: React.FC = () => {
  const [featuredSkins, setFeaturedSkins] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const navigate = useNavigate();

 // 1. GỌI API LẤY DATA THẬT TỪ DATABASE
  useEffect(() => {
    fetch(`${API_BASE}/api/market`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.items.length > 0) {
          
          // LỌC LOẠI BỎ TRÙNG LẶP: Mỗi cây súng chỉ lấy 1 biến thể
          const uniqueSkins = data.items.filter((item: any, index: number, self: any[]) =>
            index === self.findIndex((t) => t.skin_id === item.skin_id)
          );

          // SẮP XẾP LẠI: Lấy súng ĐẮT TIỀN NHẤT đưa lên đầu (Giá giảm dần)
          const expensiveSkins = uniqueSkins.sort((a: any, b: any) => 
            parseFloat(b.starting_price) - parseFloat(a.starting_price)
          );

          // Lấy 5 món đắt nhất để đưa lên trang chủ
          setFeaturedSkins(expensiveSkins.slice(0, 5));
        }
      })
      .catch(err => console.error("Lỗi tải data trang chủ:", err));
  }, []);

  // 2. LOGIC TỰ ĐỘNG XOAY SLIDER (4 giây đổi 1 lần)
  useEffect(() => {
    if (featuredSkins.length === 0) return;
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % featuredSkins.length);
    }, 4000); 
    return () => clearInterval(timer);
  }, [featuredSkins]);

  return (
    // NỀN GRADIENT TÍM/XANH ĐEN CỦA BẠN (Tuyệt đẹp)
    <div className="min-h-[calc(100vh-70px)] bg-gradient-to-br from-[#1c1236] via-[#2d2159] to-[#171033] text-white flex flex-col font-sans overflow-hidden">
      
      {/* --- MAIN CONTENT --- */}
      <main className="max-w-7xl mx-auto px-10 flex-grow flex flex-col md:flex-row items-center justify-between w-full py-16 relative">
        
        {/* PHẦN TEXT BÊN TRÁI */}
        <div className="w-full md:w-1/2 space-y-9 z-10">
          <h1 className="text-5xl md:text-6xl font-black leading-tight tracking-tight max-w-lg">
           Buy and sell CS2 / CS:GO skins <br /> 
          </h1>
          
          <div className="flex gap-4 pt-1">
            <Link to="/buy" className="bg-[#6b21a8] hover:bg-[#7e22ce] transition-all duration-300 text-white font-bold py-4 px-12 rounded-lg text-sm tracking-widest uppercase shadow-lg shadow-purple-900/20 active:scale-95">
              Trade Skins
            </Link>
          </div>

          {/* DÀN LOGO THANH TOÁN */}
          <div className="flex flex-wrap items-center gap-6 opacity-80 pt-4 grayscale hover:grayscale-0 transition-all duration-500">
             <span className="font-bold text-sm tracking-widest">VISA</span>
             <span className="w-1 h-1 bg-white rounded-full"></span>
             <span className="font-bold text-sm tracking-widest">SEPA</span>
             <span className="font-bold text-sm tracking-widest">Bank Transfer</span>
             <span className="font-bold text-sm flex items-center gap-1.5 text-gray-300">₿ Bitcoin</span>
             <span className="font-bold text-sm flex items-center gap-1.5 text-green-400">₮ Tether</span>
          </div>
        </div>

        {/* PHẦN SLIDER 3D XẾP LỚP BÊN PHẢI (DÙNG DỮ LIỆU THẬT) */}
        <div className="w-full md:w-1/2 mt-20 md:mt-0 relative h-[450px] flex justify-end md:justify-center">
          {featuredSkins.length > 0 ? (
            featuredSkins.map((skin, index) => {
              // Logic tính toán vị trí xếp lớp
              const offset = (index - currentIndex + featuredSkins.length) % featuredSkins.length;
              if (offset > 4) return null; // Chỉ hiện tối đa 5 skin

              return (
                <div 
                  key={skin.skin_id}
                  onClick={() => navigate(`/item/${skin.skin_id}/${skin.wear_tier}`)} // Click để vào mua
                  style={{ 
                      // Công thức tạo chiều sâu xếp lớp lệch dần của bạn
                      transform: `translateX(${offset * 50}px) scale(${1 - offset * 0.08})`, 
                      zIndex: 50 - offset, 
                      opacity: 1 - offset * 0.2, 
                      filter: `blur(${offset * 1}px)`
                  }}
                  className="absolute w-72 h-[380px] bg-gradient-to-b from-purple-500/20 to-[#1e1b4b] rounded-2xl border border-white/5 flex flex-col items-center justify-between p-7 transition-all duration-700 ease-in-out cursor-pointer hover:border-purple-400 shadow-2xl"
                >
                  <div className="w-full text-right text-purple-400 text-lg hover:text-white transition-colors">★</div>
                  
                  <img 
                    src={skin.image_url.startsWith('http') ? skin.image_url : `${API_BASE}${skin.image_url}`} 
                    alt={skin.name} 
                    className="w-56 h-56 object-contain drop-shadow-[0_0_15px_rgba(168,85,247,0.4)]"
                  />
                  
                  <div className="w-full text-left">
                    <p className="text-sm text-white font-medium truncate uppercase">{skin.name}</p>
                    <p className="text-[11px] font-bold tracking-widest text-[#00e5ff] mb-2 uppercase">{skin.wear_tier}</p>
                    <p className="text-3xl font-black text-white tracking-tighter">${parseFloat(skin.starting_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              );
            })
          ) : (
            // Hiệu ứng Loading vòng xoay khi chưa tải xong dữ liệu
            <div className="absolute w-72 h-[380px] bg-gradient-to-b from-purple-500/10 to-[#1e1b4b]/50 rounded-2xl border border-white/5 flex items-center justify-center">
               <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
        </div>
      </main>

      {/* --- FOOTER BADGES CỦA BẠN (Giữ nguyên) --- */}
      <div className="w-full bg-black/10 py-10 border-t border-white/5 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-10 flex flex-wrap justify-between gap-4">
           <Badge text="Best prices" icon={<DollarSign size={22} />} />
           <Badge text="No hidden fees" icon={<Eye size={22} />} />
           <Badge text="Service 24/7" icon={<Clock size={22} />} />
           <Badge text="100% secure" icon={<ShieldCheck size={22} />} />
           <Badge text="Instant payout" icon={<Zap size={22} />} />
        </div>
      </div>
    </div>
  );
};

// Component Badge con cho Footer
const Badge = ({ text, icon }: { text: string, icon: React.ReactNode }) => (
  <div className="flex items-center gap-4 bg-[#1f1b44]/60 py-3.5 px-6 rounded-xl border border-white/5 cursor-default group hover:bg-[#1f1b44]/90 transition">
    <div className="bg-[#1f1b44] p-3 rounded-lg text-green-400 transition-transform group-hover:scale-110 shadow-inner">
        {icon}
    </div>
    <span className="text-[13px] font-bold text-gray-200 tracking-tight whitespace-nowrap">{text}</span>
  </div>
);

export default HomePage;