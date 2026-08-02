// src/context/AppContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { API_BASE } from '../config/api';
import toast from 'react-hot-toast';

export interface User {
  id: number;
  steam_id: string;
  username: string;
  avatar_url: string;
  balance: number;
  withdrawable_balance: number;
  role: 'user' | 'admin';
  kyc_status: 'unverified' | 'pending' | 'verified' | 'rejected';
  trade_url?: string;
  email?: string;
  is_email_verified?: boolean;
}

export interface CartItem {
  id: string; // offer id
  skinId: string;
  name: string;
  wearTier: string;
  price: number;
  imageUrl: string;
  float: number | null;
  cartId: string;
}

interface AppContextType {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  isLoggedIn: boolean;
  isLoadingUser: boolean;
  fetchUser: () => Promise<void>;
  logout: () => void;
  cartItems: CartItem[];
  addToCart: (offer: any, skinInfo: any) => boolean;
  removeFromCart: (cartId: string) => void;
  clearCart: () => void;
  cartTotal: number;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // 1. Tải thông tin người dùng
  const fetchUser = async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/user?t=${Date.now()}`, { credentials: 'include' });
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Error fetching user:', error);
      setUser(null);
    } finally {
      setIsLoadingUser(false);
    }
  };

  // 2. Đăng xuất
  const logout = () => {
    setUser(null);
    window.location.href = `${API_BASE}/auth/logout`;
  };

  // 3. Tải giỏ hàng từ localStorage khi khởi động
  useEffect(() => {
    fetchUser();
    
    const savedCart = JSON.parse(localStorage.getItem('cart') || '[]');
    // Loại bỏ trùng lặp nếu có
    const uniqueCart = Array.from(
      new Map(savedCart.map((item: any) => [item.id, item])).values()
    ) as CartItem[];
    setCartItems(uniqueCart);
  }, []);

  // 4. Các hàm thao tác Giỏ hàng
  const addToCart = (offer: any, skinInfo: any): boolean => {
    const isAlreadyInCart = cartItems.some((item) => item.id === offer.id);

    if (isAlreadyInCart) {
      toast.error(`Bạn đã thêm món đồ này vào giỏ rồi!`, {
        style: { background: '#1a1235', color: '#ff4444', border: '1px solid rgba(255,68,68,0.5)' }
      });
      return false;
    }

    const cartItem: CartItem = {
      id: offer.id,
      skinId: skinInfo.id,
      name: skinInfo.name,
      wearTier: offer.wear_tier || skinInfo.weapon_type || 'Standard',
      price: parseFloat(offer.price),
      imageUrl: skinInfo.image_url,
      float: offer.float_value,
      cartId: Date.now().toString()
    };

    const newCart = [...cartItems, cartItem];
    setCartItems(newCart);
    localStorage.setItem('cart', JSON.stringify(newCart));

    // Đồng bộ ngược ra bên ngoài bằng CustomEvent
    window.dispatchEvent(new Event('cart-updated'));

    toast.success(`Đã thêm ${skinInfo.name} vào giỏ!`, {
      style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(0,229,255,0.2)' }
    });

    return true;
  };

  const removeFromCart = (cartId: string) => {
    const newCart = cartItems.filter((item) => item.cartId !== cartId);
    setCartItems(newCart);
    localStorage.setItem('cart', JSON.stringify(newCart));
    window.dispatchEvent(new Event('cart-updated'));

    toast.success('Đã xóa khỏi giỏ hàng', {
      style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }
    });
  };

  const clearCart = () => {
    setCartItems([]);
    localStorage.removeItem('cart');
    window.dispatchEvent(new Event('cart-updated'));
  };

  const cartTotal = cartItems.reduce((sum, item) => sum + (item.price || 0), 0);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        isLoggedIn: !!user,
        isLoadingUser,
        fetchUser,
        logout,
        cartItems,
        addToCart,
        removeFromCart,
        clearCart,
        cartTotal
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const useAppContext = useApp;
