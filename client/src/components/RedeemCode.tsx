// src/components/RedeemCode.tsx
import React, { useState } from 'react';
import { Gift, ArrowRight, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE } from '../config/api';
import { useApp } from '../context/AppContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const RedeemCode: React.FC<Props> = ({ isOpen, onClose }) => {
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { fetchUser } = useApp();

  if (!isOpen) return null; 
  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;

    setIsSubmitting(true);
    const toastId = toast.loading('Đang kiểm tra mã...');

    try {
      const response = await fetch(`${API_BASE}/api/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code })
      });
      
      const data = await response.json();

      if (data.success) {
        toast.success(data.message, { id: toastId });
        setCode('');
        fetchUser(); // Cập nhật lại thông tin user ngay lập tức
        onClose(); 
      } else {
        toast.error(data.message, { id: toastId });
      }
    } catch (error) {
      toast.error('Lỗi kết nối đến máy chủ!', { id: toastId });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    // Nền đen mờ phía sau
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      
      {/* Khung nhập code chính */}
      <div className="bg-gradient-to-br from-[#1a1235] to-[#130d26] border border-purple-500/50 rounded-2xl p-8 shadow-[0_0_50px_rgba(107,33,168,0.5)] max-w-md w-full relative overflow-hidden group">
        
        {/* Nút Đóng (X) */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors z-20"
        >
          <X size={24} />
        </button>

        {/* Hiệu ứng ánh sáng */}
        <div className="absolute top-0 left-[-100%] w-full h-[2px] bg-gradient-to-r from-transparent via-[#00e5ff] to-transparent group-hover:left-[100%] transition-all duration-1000 ease-in-out"></div>
        
        <div className="flex items-center gap-4 mb-8 relative z-10">
          <div className="bg-[#6b21a8] p-3 rounded-xl shadow-lg shadow-purple-900/50 flex items-center justify-center">
            <Gift size={28} className="text-[#fbbf24]" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase text-white tracking-tighter">Nhận $10 Miễn Phí</h2>
            <p className="text-[11px] font-bold tracking-widest text-[#00e5ff] uppercase">Nhập mã khuyến mãi bên dưới</p>
          </div>
        </div>

        <form onSubmit={handleRedeem} className="relative z-10 flex flex-col gap-5">
          <input 
            type="text" 
            placeholder="MÃ KHUYẾN MÃI" 
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="w-full bg-black/50 border border-white/10 focus:border-[#00e5ff] rounded-xl px-5 py-4 text-center text-white text-xl font-black tracking-[0.2em] placeholder:text-gray-600 focus:outline-none transition-colors"
          />
          <button 
            type="submit" 
            disabled={isSubmitting || code.length === 0}
            className="w-full bg-[#fbbf24] hover:bg-[#f59e0b] disabled:bg-gray-800 text-black disabled:text-gray-500 py-4 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all shadow-[0_10px_20px_rgba(251,191,36,0.3)] disabled:shadow-none flex items-center justify-center gap-2 active:scale-95"
          >
            {isSubmitting ? 'Đang kiểm tra...' : 'Nhận Thưởng'} <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default RedeemCode;