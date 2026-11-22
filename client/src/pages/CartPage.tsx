import { API_BASE } from '../config/api';
// src/pages/CartPage.tsx
import React, { useState, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useApp } from '../context/AppContext';

const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);

  const {
    cartItems,
    removeFromCart,
    clearCart,
    cartTotal,
    fetchUser
  } = useApp();

  const totalAmount = cartTotal;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleRemoveItem = (cartIdToRemove: string) => {
    removeFromCart(cartIdToRemove);
  };

  // Checkout handler (API call)
  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    setIsProcessing(true);

    try {
      // SECURITY: Send only item IDs to the server. The backend calculates totals!
      const itemIds = cartItems.map(item => item.id);

      const res = await fetch(`${API_BASE}/api/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', 
        body: JSON.stringify({ itemIds })
      });

      const data = await res.json();

      if (data.success) {
        // Successful checkout -> clear cart
        clearCart();
        
        // Update user state (balance)
        fetchUser();

        toast.success(`🎉 ${data.message}`, {
          duration: 4000,
          style: { background: '#1a1235', color: '#00e5ff', border: '1px solid rgba(0,229,255,0.5)' }
        });
        
        // Redirect to homepage or inventory after 2s
        setTimeout(() => navigate('/'), 2000);
      } else {
        // Error (insufficient balance or already sold)
        toast.error(`❌ ${data.message}`, {
          duration: 4000,
          style: { background: '#1a1235', color: '#ff4444', border: '1px solid rgba(255,68,68,0.5)' }
        });
        
        // Tip: If item is no longer available, reload page after 2s
        if (data.message.includes('không còn tồn tại') || data.message.includes('no longer exists')) {
           setTimeout(() => window.location.reload(), 2000);
        }
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to connect to checkout server!");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#130d26] text-white font-sans pb-20">
      <div className="max-w-[1200px] mx-auto px-8 py-10">
        
        <div className="mb-10 flex items-center gap-4">
          <span className="text-[#00e5ff] text-3xl">🛒</span>
          <h1 className="text-4xl font-black uppercase tracking-tight">Your Cart</h1>
          <span className="bg-purple-600/20 text-purple-400 px-3 py-1 rounded-full text-sm font-bold border border-purple-500/30">
            {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {cartItems.length === 0 ? (
          <div className="bg-[#1a1235] border border-white/5 rounded-2xl p-16 flex flex-col items-center justify-center text-center shadow-lg">
            <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-6">
              <span className="text-gray-500 text-4xl">🛒</span>
            </div>
            <h2 className="text-2xl font-black text-white uppercase tracking-widest mb-3">Your cart is empty</h2>
            <p className="text-gray-400 mb-8 max-w-md">Looks like you haven't added any items to your cart yet. Explore the market to find awesome skins!</p>
            <button 
              onClick={() => navigate('/buy')}
              className="bg-[#00e5ff] hover:bg-cyan-400 text-[#130d26] px-8 py-4 rounded-xl font-black text-sm tracking-[0.1em] uppercase transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)] active:scale-95"
            >
              Explore Market
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8 items-start">
            
            {/* CART ITEMS LIST */}
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div key={item.cartId} className="bg-[#1a1235] border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-6 shadow-md hover:border-purple-500/30 transition-colors group">
                  
                  {/* Image */}
                  <div className="w-full sm:w-32 h-24 bg-black/40 rounded-lg flex items-center justify-center p-2 relative overflow-hidden">
                    <div className="absolute inset-0 bg-purple-500/10 blur-xl"></div>
                    <img src={item.imageUrl} alt={item.name} className="max-w-full max-h-full object-contain relative z-10 drop-shadow-lg group-hover:scale-110 transition-transform duration-300" />
                  </div>
                  
                  {/* Info */}
                  <div className="flex-grow text-center sm:text-left">
                    <h3 className="text-lg font-bold text-white uppercase tracking-tight">{item.name}</h3>
                    <p className="text-[11px] font-black tracking-widest text-[#00e5ff] uppercase mt-1">{item.wearTier}</p>
                  </div>
                  
                  {/* Price & Remove */}
                  <div className="flex items-center gap-6">
                    <p className="text-2xl font-black text-white">${item.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                    <button 
                      onClick={() => handleRemoveItem(item.cartId)}
                      className="w-10 h-10 bg-red-500/10 hover:bg-red-500 border border-red-500/20 hover:border-red-500 rounded-lg flex items-center justify-center text-red-500 hover:text-white transition-all font-black text-lg"
                      title="Remove from cart"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* SUMMARY ASIDE */}
            <aside className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden sticky top-[100px]">
              <div className="p-6 border-b border-white/5 bg-[#201545]">
                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
                  <span className="text-[#00e5ff] text-2xl">👛</span> Order Summary
                </h2>
              </div>

              <div className="p-6">
                <div className="space-y-4 mb-6">
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Subtotal ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})</span>
                    <span className="text-white">${totalAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Transaction Fee</span>
                    <span className="text-green-400">FREE</span>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-6 mb-8">
                  <div className="flex justify-between items-end">
                    <span className="text-[12px] font-black uppercase tracking-[0.2em] text-gray-500">Total</span>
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
                      Processing...
                    </>
                  ) : (
                    <>Checkout <span className="text-xl">→</span></>
                  )}
                </button>
                
                <div className="mt-5 flex items-center justify-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  <span className="text-green-500 text-sm font-black">✓</span>
                  <span>Guaranteed Safe Delivery</span>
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