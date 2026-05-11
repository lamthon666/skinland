import { API_BASE } from '../config/api';
// src/components/Navbar.tsx

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Gift, Plus, X, Trash2, ChevronRight, LogOut, History, Backpack, Banknote, User } from 'lucide-react';
import RedeemCode from './RedeemCode';
import DepositModal from './DepositModal'; 
import WithdrawModal from './WithdrawModal';
import NotificationBell from './NotificationBell'; // IMPORT CHUÔNG BÁO

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [cartTotal, setCartTotal] = useState(0);

  // === STATE ĐĂNG NHẬP & POPUP ===
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isRedeemOpen, setIsRedeemOpen] = useState(false); 
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [user, setUser] = useState<any>(null);

  const loadCartData = () => {
    try {
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      setCartItems(cart);
      const total = cart.reduce((sum: number, item: any) => sum + item.price, 0);
      setCartTotal(total);
    } catch (e) {
      setCartItems([]);
      setCartTotal(0);
    }
  };

  const fetchUser = () => {
    fetch(`${API_BASE}/auth/user?t=${Date.now()}`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setIsLoggedIn(true);
          setUser(data.user);
        } else {
          setIsLoggedIn(false);
          setUser(null);
        }
      })
      .catch(() => console.log("Chưa đăng nhập"));
  };

  useEffect(() => {
    loadCartData();
    window.addEventListener('cart-updated', loadCartData);

    fetchUser();
    
    // Lắng nghe sự kiện nạp tiền/nhập code/rút tiền thành công
    window.addEventListener('balance-updated', fetchUser);

    return () => {
      window.removeEventListener('cart-updated', loadCartData);
      window.removeEventListener('balance-updated', fetchUser);
    };
  }, []);

  const handleRemove = (cartId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = cartItems.filter(i => i.cartId !== cartId);
    localStorage.setItem('cart', JSON.stringify(updated));
    setCartItems(updated);
    window.dispatchEvent(new Event('cart-updated'));
  };

  const handleLogin = () => {
    window.location.href = `${API_BASE}/auth/steam`;
  };

  const handleLogout = () => {
    window.location.href = `${API_BASE}/auth/logout`;
  };

  return (
    <>
      <nav className="flex items-center justify-between px-10 py-4 bg-[#171033] border-b border-white/5 sticky top-0 z-[100] h-[80px]">
        
        {/* --- LOGO --- */}
        <div className="flex-shrink-0">
          <Link to="/" className="flex items-center gap-3 text-white font-[900] text-3xl tracking-tighter hover:opacity-80 transition group">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" className="text-purple-500 group-hover:rotate-12 transition-transform">
              <path d="m8 3 4 8 5-5 5 15H2L8 3z"/>
            </svg>
            <span className="uppercase leading-none">Skin.Land</span>
          </Link>
        </div>

        {/* --- MENU CHÍNH --- */}
        <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex items-center gap-12 font-[800] text-[14px] tracking-[0.2em] uppercase">
          <Link to="/sell" className="text-white hover:text-purple-400 transition-colors">SELL SKINS</Link>
          <Link to="/buy" className="text-purple-400 hover:text-purple-300 transition-colors">BUY SKINS</Link>
          <Link to="/reviews" className="text-white hover:text-purple-400 transition-colors">REVIEWS</Link>
          
          {/* NÚT FREE $10 -> MỞ REDEEM CODE */}
          <button 
            onClick={() => setIsRedeemOpen(true)}
            className="flex items-center gap-2 text-[#ffb444] hover:text-white hover:scale-110 transition-all active:scale-95"
          >
            <Gift size={18} strokeWidth={3} /> 
            <span className="font-black">FREE $10</span>
          </button>
        </div>

        {/* --- CỤM GIỎ HÀNG & USER --- */}
        <div className="flex items-center gap-6 relative">
          
          {/* DROPDOWN GIỎ HÀNG */}
          <div 
            className="relative h-[80px] flex items-center group" 
            onMouseEnter={() => setIsCartOpen(true)}
            onMouseLeave={() => setIsCartOpen(false)}
          >
            <button 
              onClick={() => navigate('/cart')}
              className="flex items-center gap-3 bg-white text-[#6b21a8] hover:bg-gray-100 px-7 py-3 rounded-xl font-[900] transition shadow-[0_0_25px_rgba(255,255,255,0.2)] h-[50px] relative z-[110]"
            >
              <ShoppingCart size={22} strokeWidth={3} />
              <span className="text-[19px] tracking-tight">${cartTotal.toFixed(2)}</span>
              {cartItems.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[11px] w-7 h-7 flex items-center justify-center rounded-full border-2 border-[#171033] font-black animate-bounce">
                  {cartItems.length}
                </span>
              )}
            </button>

            {/* Dropdown giỏ hàng */}
            <div className={`absolute top-[70px] right-0 w-[450px] bg-[#1a113a] rounded-2xl border-2 border-purple-500/40 shadow-[0_50px_100px_rgba(0,0,0,0.9)] transition-all duration-300 origin-top-right overflow-hidden z-[120]
              ${isCartOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-5 pointer-events-none'}`}>
              <div className="flex items-center justify-between p-7 border-b border-white/10 bg-[#23174d]">
                <h3 className="text-3xl font-[900] text-white uppercase tracking-tighter">Your Cart</h3>
                <div className="flex items-center gap-6">
                   <button onClick={() => { localStorage.removeItem('cart'); window.dispatchEvent(new Event('cart-updated')); }} className="text-[11px] text-purple-300 hover:text-white uppercase font-black tracking-[0.2em] transition">Clear All</button>
                   <button onClick={() => setIsCartOpen(false)} className="text-gray-400 hover:text-white transition-colors"><X size={24} strokeWidth={3}/></button>
                </div>
              </div>
              
              <div className="p-5 space-y-3 max-h-[400px] overflow-y-auto bg-[#140b2a]">
                {cartItems.length > 0 ? (
                  cartItems.map((item) => (
                    <div key={item.cartId || item.id} className="flex items-center gap-5 bg-[#1f133d] hover:bg-[#2a1a52] p-4 rounded-xl border border-white/5 hover:border-purple-500/50 transition duration-300">
                      <div className="w-24 h-16 bg-black/40 rounded-xl p-1 flex items-center justify-center border border-white/5">
                         <img src={item.imageUrl} alt="" className="max-w-full max-h-full object-contain scale-110" />
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-[15px] font-[800] text-white truncate uppercase">{item.name}</p>
                        <p className="text-[#00e5ff] text-[10px] font-[900] uppercase tracking-[0.25em] mt-1">{item.wearTier}</p>
                      </div>
                      <div className="text-right flex items-center gap-5">
                         <span className="text-xl font-[900] text-[#00e5ff] tracking-tighter">${item.price.toFixed(2)}</span>
                         <button onClick={(e) => handleRemove(item.cartId || item.id, e)} className="text-gray-600 hover:text-red-500 transition-colors"><Trash2 size={20} /></button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-24 text-gray-700 font-black uppercase text-sm tracking-[0.3em] opacity-30">Cart Empty</div>
                )}
              </div>

              <div className="p-8 border-t border-white/10 bg-[#201545]">
                <button disabled={cartItems.length === 0} onClick={() => { setIsCartOpen(false); navigate('/cart'); }} className="w-full flex items-center justify-center gap-3 bg-[#6b21a8] hover:bg-[#7e22ce] text-white py-5 rounded-2xl font-[900] text-base tracking-[0.2em] uppercase transition-all shadow-[0_15px_35px_rgba(107,33,168,0.5)] active:scale-[0.97]">
                  Go to Checkout <ChevronRight size={24} strokeWidth={4} />
                </button>
              </div>
            </div>
          </div>

          {/* USER AUTH AREA */}
          {!isLoggedIn ? (
            <button 
              onClick={handleLogin}
              className="flex items-center gap-3 bg-[#171a21] hover:bg-[#2a2e38] border border-white/10 text-white px-5 py-3 rounded-xl font-[800] transition-colors h-[50px] shadow-lg group"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" className="text-white group-hover:scale-110 transition-transform">
                <path d="M12 0C5.373 0 0 5.373 0 12c0 4.978 3.042 9.244 7.425 11.085l3.528-5.115a4.264 4.264 0 0 1-2.072-3.141l-2.925.86c-.024-.131-.038-.266-.038-.403 0-1.558 1.263-2.821 2.822-2.821.218 0 .43.025.632.072L12.446 7.6c-.035-.164-.055-.333-.055-.506 0-1.636 1.327-2.963 2.964-2.963 1.636 0 2.963 1.327 2.963 2.963 0 1.637-1.327 2.964-2.963 2.964-.46 0-.895-.107-1.282-.296l-2.85 4.672c.083.212.132.443.132.686 0 1.071-.869 1.94-1.94 1.94a1.942 1.942 0 0 1-1.785-1.189l-2.61.767c.307.973 1.226 1.68 2.308 1.68 1.341 0 2.428-1.087 2.428-2.428 0-.306-.057-.597-.158-.865l2.871-4.707c.367.165.775.26 1.203.26 1.636 0 2.963-1.327 2.963-2.964 0-1.636-1.327-2.963-2.963-2.963-1.637 0-2.964 1.327-2.964 2.963 0 .47.113.913.313 1.306l-3.046 4.887a4.237 4.237 0 0 0-1.71-.365c-2.348 0-4.252 1.904-4.252 4.252 0 .546.104 1.068.293 1.55l-3.834 5.56C3.04 19.864 0 16.273 0 12 0 5.373 5.373 0 12 0z"/>
              </svg>
              <span className="tracking-widest uppercase text-[12px]">Login</span>
            </button>
          ) : (
            <div className="flex items-center gap-4">
              
              {/* === [MỚI] COMPONENT CHUÔNG THÔNG BÁO === */}
              <NotificationBell userId={user.id} />

              {/* BALANCE BOX -> MỞ DEPOSIT MODAL */}
              <div 
                onClick={() => setIsDepositOpen(true)} 
                className="flex items-center gap-3 bg-[#7e22ce] hover:bg-[#6b21a8] text-white px-5 py-3 rounded-xl font-[900] transition shadow-lg h-[50px] cursor-pointer group"
              >
                <span className="text-[16px] tracking-tight">
                  ${user?.balance ? Number(user.balance).toFixed(2) : "0.00"}
                </span>
                <div className="bg-white/20 p-1.5 rounded-md group-hover:bg-white/30 transition">
                  <Plus size={18} strokeWidth={4} />
                </div>
              </div>

              {/* USER DROPDOWN */}
              <div 
                className="relative h-[80px] flex items-center"
                onMouseEnter={() => setIsUserMenuOpen(true)}
                onMouseLeave={() => setIsUserMenuOpen(false)}
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden cursor-pointer hover:ring-2 hover:ring-purple-500 transition-all border-2 border-white/5 relative z-[110]">
                    <img src={user?.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                </div>

                <div className={`absolute top-[70px] right-0 w-[240px] bg-[#1a113a] rounded-2xl border-2 border-purple-500/40 shadow-[0_30px_60px_rgba(0,0,0,0.8)] transition-all duration-300 origin-top-right overflow-hidden z-[120]
                  ${isUserMenuOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-4 pointer-events-none'}`}>
                  
                  <div className="p-5 border-b border-white/10 bg-[#23174d] flex items-center gap-4">
                    <img src={user?.avatar_url} alt="Avatar" className="w-10 h-10 rounded-lg" />
                    <div className="overflow-hidden">
                      <p className="text-white font-[800] text-[15px] truncate">{user?.username}</p>
                      <p className="text-[#00e5ff] font-bold text-[11px] uppercase">Steam User</p>
                    </div>
                  </div>

                  <div className="p-2 flex flex-col">
                    {/* === [MỚI] NÚT PROFILE === */}
                    <Link to="/profile" onClick={() => setIsUserMenuOpen(false)} className="flex items-center gap-3 p-3 hover:bg-white/5 rounded-xl transition-colors text-gray-300 hover:text-white font-[800] text-sm uppercase">
                      <User size={18} className="text-purple-400" /> Profile
                    </Link>
                    
                    <Link to="/sell" className="flex items-center gap-3 p-3 hover:bg-white/5 rounded-xl transition-colors text-gray-300 hover:text-white font-[800] text-sm uppercase">
                      <Backpack size={18} /> Inventory
                    </Link>
                    
                    <button 
                      onClick={() => { setIsWithdrawOpen(true); setIsUserMenuOpen(false); }} 
                      className="w-full flex items-center gap-3 p-3 hover:bg-white/5 rounded-xl transition-colors text-gray-300 hover:text-white font-[800] text-sm uppercase text-left"
                    >
                      <Banknote size={18} /> Withdraw
                    </button>
                    
                    <Link to="/history" className="flex items-center gap-3 p-3 hover:bg-white/5 rounded-xl transition-colors text-gray-300 hover:text-white font-[800] text-sm uppercase">
                      <History size={18} /> History
                    </Link>
                    
                    <div className="h-[1px] bg-white/10 my-1 mx-2"></div>
                    <button onClick={handleLogout} className="w-full flex items-center gap-3 p-3 hover:bg-red-500/10 rounded-xl transition-colors text-red-400 font-[800] text-sm uppercase text-left">
                      <LogOut size={18} /> Logout
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* COMPONENT POPUP REDEEM CODE */}
      <RedeemCode isOpen={isRedeemOpen} onClose={() => setIsRedeemOpen(false)} />
      
      {/* COMPONENT POPUP NẠP TIỀN */}
      <DepositModal isOpen={isDepositOpen} onClose={() => setIsDepositOpen(false)} />

      {/* COMPONENT POPUP RÚT TIỀN */}
      <WithdrawModal 
        isOpen={isWithdrawOpen} 
        onClose={() => setIsWithdrawOpen(false)} 
        user={user} 
        onSuccess={(updatedUser) => {
          setUser(updatedUser); 
          window.dispatchEvent(new Event('balance-updated'));
        }} 
      />
    </>
  );
};

export default Navbar;