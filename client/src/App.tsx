// src/App.tsx
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { socket } from './config/socket';
import { useApp } from './context/AppContext.tsx';

import Navbar from './components/Navbar';

const HomePage = lazy(() => import('./pages/HomePage'));
const BuyPage = lazy(() => import('./pages/BuyPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ItemDetailPage = lazy(() => import('./pages/ItemDetailPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SellPage = lazy(() => import('./pages/SellPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ReviewsPage = lazy(() => import('./pages/ReviewsPage'));

function App() {
  const { user, fetchUser } = useApp();

  // Socket notification listener
  useEffect(() => {
    if (!user || !user.id) return;

    socket.connect();

    // New item listed on market
    const handleNewMarketItem = (data: any) => {
      toast(`🔥 Just Listed: ${data.itemName} - $${data.price}`, {
        icon: '🛒',
        style: { background: '#1e1b4b', color: '#fff', border: '1px solid #6d28d9' }
      });
    };
    socket.on('new_market_item', handleNewMarketItem);
    
    // Auto reload balance when requested by backend
    const forceBalanceUpdate = () => {
        fetchUser();
    };
    socket.on('force_balance_update', forceBalanceUpdate);
    
    // Close deposit modal on webhook success
    socket.on('deposit_success', () => {
        window.dispatchEvent(new Event('deposit-success'));
    });

    // Admin-only notifications
    if (user.role === 'admin') {
      socket.on('new_withdraw_request', () => toast('There is a withdrawal request awaiting approval!', { icon: '⚠️' }));
      socket.on('new_deposit_request', () => toast('There is a new deposit request!', { icon: '⚠️' }));
      socket.on('new_kyc_request', () => toast('There is a new KYC request!', { icon: '⚠️' }));
    }

    // Cleanup listeners on unmount
    return () => {
      socket.off('new_market_item', handleNewMarketItem);
      socket.off('new_withdraw_request');
      socket.off('new_deposit_request');
      socket.off('new_kyc_request');
      socket.off('force_balance_update', forceBalanceUpdate);
      socket.off('deposit_success');
      socket.disconnect();
    };
  }, [user]);

  return (
    <BrowserRouter>
      {/* Toast styling */}
      <Toaster 
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#1a1235',
            color: '#fff',
            border: '1px solid rgba(168, 85, 247, 0.4)',
            borderRadius: '12px',
            fontWeight: 'bold',
            fontSize: '14px',
            letterSpacing: '0.05em'
          },
          success: {
            iconTheme: { primary: '#00e5ff', secondary: '#1a1235' },
          },
          error: {
            iconTheme: { primary: '#ff3d00', secondary: '#1a1235' },
          },
        }} 
      />
      
      <Navbar />
      <Suspense fallback={<div className="min-h-screen bg-[#0d091d] text-white flex items-center justify-center font-black tracking-widest">LOADING...</div>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/buy" element={<BuyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/item/:id/:wear" element={<ItemDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
