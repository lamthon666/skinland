import { API_BASE } from '../config/api';
// src/pages/ProfilePage.tsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useApp } from '../context/AppContext';

const ProfilePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  
  const { user, fetchUser } = useApp();
  
  // State quản lý Input
  const [tradeUrl, setTradeUrl] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isWaitingOtp, setIsWaitingOtp] = useState(false);

  // Nạp dữ liệu cũ vào form khi user thay đổi
  useEffect(() => {
    if (user) {
      if (user.trade_url) setTradeUrl(user.trade_url);
      if (user.email) setEmail(user.email);
    }
  }, [user]);

  // 1. LƯU TRADE URL
  const handleSaveTradeUrl = async () => {
    if (!tradeUrl.trim()) return toast.error("Vui lòng nhập Trade URL!");

    const res = await fetch(`${API_BASE}/api/user/trade-url`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ tradeUrl })
    });
    const data = await res.json();
    if (data.success) {
      toast.success(data.message, { style: { background: '#1a1235', color: '#2eec71', border: '1px solid rgba(46, 236, 113, 0.2)' } });
      fetchUser(); // Cập nhật lại thông tin user toàn cục
    } else {
      toast.error(data.message, { style: { background: '#1a1235', color: '#ef4444' } });
    }
  };

  // 2. GỬI MÃ OTP ĐẾN EMAIL
  const handleSendOtp = async () => {
    if (!email) return toast.error("Vui lòng nhập email!");
    const res = await fetch(`${API_BASE}/api/user/email/send-code`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (data.success) {
      toast.success(data.message);
      setIsWaitingOtp(true);
    } else {
      toast.error(data.message);
    }
  };

  // 3. XÁC MINH OTP
  const handleVerifyOtp = async () => {
    if (!otp) return toast.error("Vui lòng nhập mã OTP!");
    const res = await fetch(`${API_BASE}/api/user/email/verify`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ otp })
    });
    const data = await res.json();
    if (data.success) {
      toast.success(data.message);
      setIsWaitingOtp(false);
      fetchUser(); // Cập nhật lại thông tin user toàn cục
    } else {
      toast.error(data.message);
    }
  };

  // Hàm xử lý đăng xuất mọi thiết bị
  const handleSignOutAll = () => {
    toast.loading('Đang đăng xuất khỏi mọi thiết bị...', {
      style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(239,68,68,0.5)' },
      duration: 1500
    });
    setTimeout(() => {
      window.location.href = `${API_BASE}/auth/logout`;
    }, 1500);
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white font-sans">
      
      {/* ================= HEADER BANNER ================= */}
      <div className="bg-gradient-to-r from-[#2c1b54] via-[#201545] to-[#130d26] pt-12 px-8 lg:px-24 border-b border-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 pointer-events-none"></div>

        <div className="flex flex-col gap-8 relative z-10">
          <div className="flex items-center gap-6">
            <div className="relative">
              <img 
                src={user?.avatar_url || 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg'} 
                alt="Avatar" 
                className="w-24 h-24 rounded-full border-2 border-white/10 shadow-[0_0_30px_rgba(107,33,168,0.4)]"
              />
            </div>
            <h1 className="text-3xl font-[900] tracking-tight">{user?.username || 'Loading...'}</h1>
          </div>

          <div className="flex gap-8 text-sm font-bold tracking-widest uppercase text-gray-400">
            <button 
              onClick={() => setActiveTab('profile')} 
              className={`pb-4 flex items-center gap-2 transition-all ${activeTab === 'profile' ? 'text-white border-b-2 border-white' : 'hover:text-gray-200'}`}
            >
              <span className="text-lg">👤</span> Hồ sơ
            </button>
            <button 
              onClick={() => setActiveTab('security')} 
              className={`pb-4 flex items-center gap-2 transition-all ${activeTab === 'security' ? 'text-white border-b-2 border-white' : 'hover:text-gray-200'}`}
            >
              <span className="text-lg">🛡️</span> Bảo mật
            </button>
          </div>
        </div>
      </div>

      {/* ================= MAIN CONTENT ================= */}
      <div className="px-8 lg:px-24 py-10 max-w-6xl">
        
        {/* TAB PROFILE */}
        {activeTab === 'profile' && (
          <div className="bg-[#1a1235] rounded-xl border border-white/5 shadow-2xl p-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <h2 className="text-xl font-[900] mb-6">Cài đặt tài khoản</h2>

            <div className="space-y-4">
              
              {/* 0. ADMIN QUICK LINK */}
              {user?.role === 'admin' && (
                <div className="bg-purple-950/30 border border-purple-500/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_30px_rgba(168,85,247,0.15)] relative overflow-hidden">
                  <div className="absolute left-0 top-0 w-1.5 h-full bg-purple-500"></div>
                  <div className="pl-2">
                    <h3 className="text-sm font-black text-purple-400 uppercase tracking-widest flex items-center gap-2 mb-1">
                      <span className="text-lg">🛡️</span> Quyền hạn quản trị
                    </h3>
                    <p className="text-xs text-gray-300">
                      Tài khoản của bạn đã được cấp quyền quản trị viên của Skinland.
                    </p>
                  </div>
                  <Link 
                    to="/admin"
                    className="shrink-0 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-black text-xs tracking-widest uppercase transition-all shadow-[0_0_20px_rgba(168,85,247,0.3)] active:scale-95 text-center"
                  >
                    Chuyển sang chế độ Admin
                  </Link>
                </div>
              )}

              {/* 1. TRADE URL */}
              <div className="bg-[#130d26] border border-white/5 rounded-lg flex flex-col sm:flex-row sm:items-center focus-within:border-purple-500/50 transition-colors">
                <div className="flex-1 p-4">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.15em] block mb-1">Steam Trade URL</label>
                  <input 
                    type="url" 
                    value={tradeUrl} 
                    onChange={(e) => setTradeUrl(e.target.value)}
                    className="w-full bg-transparent text-gray-300 font-mono text-sm outline-none placeholder:text-gray-600"
                    placeholder="https://steamcommunity.com/tradeoffer/new/..."
                  />
                </div>
                <div className="flex items-center gap-4 px-4 pb-4 sm:pb-0">
                  <a href="https://steamcommunity.com/id/me/tradeoffers/privacy" target="_blank" rel="noreferrer" className="text-[10px] font-black text-[#e74c3c] uppercase tracking-widest hover:underline whitespace-nowrap">
                    Tìm ở đâu?
                  </a>
                  <button 
                    onClick={handleSaveTradeUrl}
                    className="bg-[#6b7280]/40 hover:bg-[#6b7280]/60 text-gray-300 px-8 py-3 rounded-md font-bold text-xs tracking-widest uppercase transition-colors"
                  >
                    Lưu
                  </button>
                </div>
              </div>

              {/* 2. E-MAIL ADDRESS */}
              <div className="bg-[#130d26] border border-white/5 rounded-lg flex flex-col sm:flex-row sm:items-center">
                <div className="flex-1 p-4">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.15em] block mb-1">Địa chỉ Email</label>
                  <input 
                    type="email" 
                    value={email} 
                    onChange={e => setEmail(e.target.value)} 
                    disabled={user?.is_email_verified}
                    className="w-full bg-transparent text-gray-300 font-mono text-sm outline-none placeholder:text-gray-600 disabled:opacity-50"
                    placeholder="Nhập email của bạn..."
                  />
                </div>
                
                <div className="flex items-center gap-6 px-4 pb-4 sm:pb-0">
                  {user?.is_email_verified ? (
                    <div className="flex items-center gap-1.5 text-[#2ecc71] font-bold text-xs uppercase tracking-widest">
                      <span className="font-black text-lg">✓</span> Đã xác minh
                    </div>
                  ) : (
                    <button onClick={handleSendOtp} disabled={isWaitingOtp} className="bg-[#6b21a8] hover:bg-[#7e22ce] disabled:bg-gray-700 disabled:text-gray-400 text-white px-8 py-3 rounded-md font-bold text-xs tracking-widest uppercase transition-colors shadow-lg shadow-purple-500/20">
                      {isWaitingOtp ? 'Đã gửi' : 'Gửi mã'}
                    </button>
                  )}
                </div>
              </div>

              {/* 2.1 BOX NHẬP OTP */}
              {isWaitingOtp && !user?.is_email_verified && (
                <div className="bg-[#130d26] border border-purple-500/50 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center animate-in fade-in slide-in-from-top-2">
                  <div className="flex-1">
                    <label className="text-[10px] font-black text-purple-400 uppercase tracking-[0.15em] block mb-1">Nhập mã xác minh</label>
                    <input 
                      type="text" 
                      maxLength={6}
                      value={otp} 
                      onChange={e => setOtp(e.target.value)} 
                      className="w-full bg-transparent text-white font-mono font-black text-lg outline-none tracking-[0.5em]"
                      placeholder="------"
                    />
                  </div>
                  <button onClick={handleVerifyOtp} className="mt-4 sm:mt-0 bg-[#2ecc71] hover:bg-[#27ae60] text-black px-8 py-3 rounded-md font-black text-xs tracking-widest uppercase transition-colors shadow-lg">
                    Xác minh
                  </button>
                </div>
              )}

              {/* 3. KYC VERIFICATION */}
              <div className="bg-[#130d26] border border-white/5 rounded-lg flex flex-col p-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div>
                      <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.15em] block mb-1">Xác minh KYC</label>
                      <p className="text-gray-300 font-mono text-sm uppercase">
                        {user?.kyc_status || 'CHƯA XÁC MINH'}
                      </p>
                    </div>
                    <span title="Xác minh danh tính" className="text-gray-500 cursor-help hover:text-gray-300 mt-3 font-black text-[12px] inline-flex items-center justify-center border border-gray-500 hover:border-gray-300 rounded-full w-4 h-4 transition-colors">?</span>
                  </div>
                  
                   {/* Status Indicator */}
                   {user?.kyc_status === 'verified' && <div className="flex items-center gap-1.5 text-[#2ecc71] font-bold text-xs uppercase tracking-widest"><span className="font-black text-lg">✓</span> Đã duyệt</div>}
                   {user?.kyc_status === 'pending' && <div className="flex items-center gap-1.5 text-yellow-500 font-bold text-xs uppercase tracking-widest"><span className="font-black text-lg">⏱</span> Đang chờ duyệt</div>}
                   {(user?.kyc_status === 'unverified' || user?.kyc_status === 'rejected' || !user?.kyc_status) && <div className="flex items-center gap-1.5 text-red-500 font-bold text-xs uppercase tracking-widest"><span className="font-black text-lg">⚠</span> Cần hành động</div>}
                 </div>
 
                 {/* Form Upload KYC (Mặt trước + Mặt sau) */}
                 {(!user?.kyc_status || user?.kyc_status === 'unverified' || user?.kyc_status === 'rejected') && (
                   <div className="mt-2 pt-4 border-t border-white/5 animate-in fade-in">
                     <p className="text-[11px] text-gray-400 mb-4">Vui lòng tải lên ảnh chụp rõ nét mặt trước và mặt sau của CMND/CCCD hoặc Hộ chiếu để mở khóa tính năng rút tiền.</p>
                    
                    <div className="flex flex-col sm:flex-row gap-4 mb-4">
                      <div className="flex-1">
                        <label className="text-[10px] text-purple-400 font-black uppercase tracking-widest block mb-2">Mặt trước</label>
                        <input 
                          type="file" id="kycFront" accept="image/*"
                          className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-widest file:bg-purple-500/10 file:text-purple-400 hover:file:bg-purple-500/20 transition-all cursor-pointer bg-[#0d091d] border border-white/10 rounded-lg"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-[10px] text-purple-400 font-black uppercase tracking-widest block mb-2">Mặt sau</label>
                        <input 
                          type="file" id="kycBack" accept="image/*"
                          className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-widest file:bg-purple-500/10 file:text-purple-400 hover:file:bg-purple-500/20 transition-all cursor-pointer bg-[#0d091d] border border-white/10 rounded-lg"
                        />
                      </div>
                    </div>

                    <button 
                      onClick={async () => {
                        const frontInput = document.getElementById('kycFront') as HTMLInputElement;
                        const backInput = document.getElementById('kycBack') as HTMLInputElement;
                        
                        if (!frontInput.files?.[0] || !backInput.files?.[0]) {
                          return toast.error('Vui lòng chọn cả ảnh mặt trước và mặt sau!');
                        }
                        
                        const formData = new FormData();
                        formData.append('documents', frontInput.files[0]); // Front
                        formData.append('documents', backInput.files[0]);  // Back
                        
                        toast.loading('Đang tải tài liệu lên...', { id: 'kyc' });
                        const res = await fetch(`${API_BASE}/api/user/kyc`, {
                          method: 'POST', credentials: 'include', body: formData
                        });
                        const data = await res.json();
                        if (data.success) {
                          toast.success(data.message, { id: 'kyc' });
                          fetchUser(); // Cập nhật lại thông tin user toàn cục
                        } else {
                          toast.error(data.message, { id: 'kyc' });
                        }
                      }}
                      className="bg-[#6b21a8] hover:bg-[#7e22ce] text-white px-8 py-3 rounded-lg font-black text-xs tracking-widest uppercase transition-colors shadow-lg w-full sm:w-auto"
                    >
                      Gửi tài liệu
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* TAB SECURITY */}
        {activeTab === 'security' && (
          <div className="bg-[#1a1235] rounded-xl border border-white/5 shadow-2xl p-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <h2 className="text-xl font-[900] mb-6 flex items-center gap-2">
              <span className="text-purple-500 text-2xl">🛡️</span> Bảo mật & Phiên đăng nhập
            </h2>

            <div className="space-y-6">
              
              {/* Nút Đăng xuất mọi thiết bị */}
              <div className="bg-[#130d26] border border-red-500/20 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
                <div className="absolute left-0 top-0 w-1 h-full bg-red-500"></div>
                
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 mb-2">
                    <span className="text-red-500 font-black text-xl">⚠</span> Đăng xuất mọi thiết bị
                  </h3>
                  <p className="text-sm text-gray-400 leading-relaxed max-w-xl">
                    Thao tác này sẽ ngay lập tức thu hồi toàn bộ phiên đăng nhập trên mọi trình duyệt và thiết bị. Bạn sẽ cần phải đăng nhập lại bằng tài khoản Steam của mình. Hãy sử dụng tính năng này nếu bạn nghi ngờ có truy cập trái phép.
                  </p>
                </div>

                <button 
                  onClick={handleSignOutAll}
                  className="shrink-0 flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 hover:border-red-500 px-6 py-3 rounded-lg font-black text-xs tracking-widest uppercase transition-all shadow-[0_0_20px_rgba(239,68,68,0.1)] active:scale-95"
                >
                  <span className="font-black text-lg">↪</span> Thu hồi phiên
                </button>
              </div>

              {/* Thông tin thêm */}
              <div className="bg-[#130d26] border border-white/5 rounded-xl p-6">
                <h3 className="text-sm font-bold text-gray-300 mb-4 uppercase tracking-widest">Thông tin phiên hiện tại</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest mb-1">Địa chỉ IP hiện tại</p>
                    <p className="text-sm font-mono text-gray-300">{window.location.hostname}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest mb-1">Steam ID liên kết</p>
                    <p className="text-sm font-mono text-gray-300">{user?.steam_id || 'Loading...'}</p>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ProfilePage;