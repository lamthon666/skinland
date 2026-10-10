// src/App.tsx
import  { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import { SOCKET_URL } from './config/api';
import { useApp } from './context/AppContext.tsx';

import HistoryPage from './pages/HistoryPage';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import BuyPage from './pages/BuyPage';
import ItemDetailPage from './pages/ItemDetailPage';
import SellPage from './pages/SellPage'; 
import CartPage from './pages/CartPage';
import AdminPage from './pages/AdminPage';
import ProfilePage from './pages/ProfilePage';
import ReviewsPage from './pages/ReviewsPage';

// Khởi tạo kết nối Socket.IO tới Backend
const socket = io(SOCKET_URL, { withCredentials: true });

function App() {
  const { user, fetchUser } = useApp();

  // 2. Kích hoạt Lưới hứng thông báo (Socket)
  useEffect(() => {
    if (!user || !user.id) return;

    // Báo cho Server biết ID của mình để nhận tin nhắn cá nhân
    socket.emit('join_user_room', user.id);

    // ========================================================
    // PHẦN 1: THÔNG BÁO CHUNG (USER THƯỜNG & ADMIN ĐỀU THẤY)
    // ========================================================
    const handleNotification = (data: any) => {
      if (data.type === 'success') toast.success(data.message, { duration: 4000 });
      else if (data.type === 'error') toast.error(data.message, { duration: 4000 });
      else toast(data.message, { duration: 4000 });
    };
    socket.on('notification', handleNotification);

    // Khi có ai đăng đồ mới lên chợ
    const handleNewMarketItem = (data: any) => {
      toast(`🔥 Lên sàn: ${data.itemName} - $${data.price}`, {
        icon: '🛒',
        style: { background: '#1e1b4b', color: '#fff', border: '1px solid #6d28d9' }
      });
    };
    socket.on('new_market_item', handleNewMarketItem);
    
    // Tự động load lại balance khi backend yêu cầu
    const forceBalanceUpdate = () => {
        fetchUser();
    };
    socket.on('force_balance_update', forceBalanceUpdate);
    
    // Khi nạp tiền thành công qua webhook, đóng modal
    socket.on('deposit_success', () => {
        window.dispatchEvent(new Event('deposit-success'));
    });

    // ========================================================
    // PHẦN 2: THÔNG BÁO MẬT (CHỈ ADMIN MỚI THẤY)
    // ========================================================
    if (user.role === 'admin') {
      socket.on('new_withdraw_request', () => toast(' There is a withdrawal request awaiting approval!', { icon: '⚠️' }));
      socket.on('new_deposit_request', () => toast(' There is a new deposit request!', { icon: '⚠️' }));
      socket.on('new_kyc_request', () => toast(' There is a new KYC request!', { icon: '⚠️' }));
    }

    // Dọn dẹp lưới hứng khi tải lại trang để không bị lặp thông báo
    return () => {
      socket.off('notification', handleNotification);
      socket.off('new_market_item', handleNewMarketItem);
      socket.off('new_withdraw_request');
      socket.off('new_deposit_request');
      socket.off('new_kyc_request');
      socket.off('force_balance_update', forceBalanceUpdate);
      socket.off('deposit_success');
    };
  }, [user]);

  return (
    <BrowserRouter>
      {/* Cấu hình màu sắc của Toast cho hợp với giao diện tối/tím */}
      <Toaster 
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#1a1235', // Nền tím đen
            color: '#fff', // Chữ trắng
            border: '1px solid rgba(168, 85, 247, 0.4)', // Viền tím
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
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/buy" element={<BuyPage />} />
        <Route path="/admin" element={<AdminPage />} />
        {/* ĐÃ SỬA: Route này giờ sẽ nhận 2 tham số là ID và WEAR để load đúng list Offers */}
        <Route path="/item/:id/:wear" element={<ItemDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/sell" element={<SellPage />} />
        <Route path="/cart" element={<CartPage />} /> 
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/reviews" element={<ReviewsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
