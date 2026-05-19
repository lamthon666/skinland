import { API_BASE } from '../config/api';
// src/pages/SellPage.tsx
import React, { useState, useEffect } from 'react';

import { Search, Check, Wallet,ShieldCheck, Zap, Store, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { Pagination, ConfigProvider, theme } from 'antd';
import { type SkinItem } from '../types';

interface ExtendedSkinItem extends SkinItem {
  isListed?: boolean;
}

const SellPage: React.FC = () => {
  const [inventory, setInventory] = useState<ExtendedSkinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 24;

  // Tách hàm fetch riêng để có thể gọi lại sau khi Bán/Hủy bán
  const fetchInventory = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/inventory`, { credentials: 'include' })
      .then(res => {
        if (!res.ok) throw new Error('Không thể lấy dữ liệu từ server');
        return res.json();
      })
      .then(data => {
        if (data.success) setInventory(data.inventory);
        setLoading(false);
      })
      .catch(err => {
        console.error("Lỗi gọi API:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const toggleSelect = (id: string, isListed?: boolean) => {
    if (isListed) return; // Chặn không cho chọn nếu đồ đang treo chợ
    setSelectedIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const filteredInventory = inventory.filter(item => item.name.toLowerCase().includes(searchQuery.toLowerCase()));

  // Lắng nghe thay đổi tìm kiếm thì reset về trang 1
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredInventory.length / ITEMS_PER_PAGE);
  const currentItems = filteredInventory.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const handleSelectAll = () => {
    const selectableItems = filteredInventory.filter(item => !item.isListed);
    if (selectedIds.length === selectableItems.length && selectableItems.length > 0) {
      setSelectedIds([]); 
    } else {
      setSelectedIds(selectableItems.map(item => item.id)); 
    }
  };

  const selectedItems = inventory.filter(item => selectedIds.includes(item.id));
  const totalMarketValue = selectedItems.reduce((sum, item) => sum + (item.price || 0), 0);
  const instantPayoutValue = totalMarketValue * 0.65; 

  // ==========================================
  // API: BÁN NHANH (Xóa khỏi kho hoàn toàn)
  // ==========================================
  const handleInstantSell = async () => {
    if (selectedIds.length === 0) return;
    setIsProcessing(true);

    try {
      const res = await fetch(`${API_BASE}/api/sell/instant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ items: selectedItems }) 
      });
      const data = await res.json();

      if (data.success) {
        setSelectedIds([]);
        fetchInventory(); // Load lại kho đồ
        toast.success(data.message, {
          duration: 5000,
          style: { background: '#1a1235', color: '#00e5ff', border: '1px solid rgba(0,229,255,0.5)' }
        });
      } else {
        toast.error(data.message || "Lỗi xử lý!");
      }
    } catch (err) {
      toast.error("Lỗi kết nối máy chủ!");
    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================
  // API: TREO CHỢ (Chuyển sang trạng thái Pending)
  // ==========================================
  const handleP2PSell = async () => {
    if (selectedIds.length === 0) return;
    setIsProcessing(true);
    let successCount = 0;

    try {
      for (const item of selectedItems) {
        const res = await fetch(`${API_BASE}/api/sell/p2p`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ 
            item: {
              id: item.id,
              name: item.name, 
              wear_tier: item.wearTier,
              price: item.price,
              image_url: item.imageUrl || '' 
            }
          })
        });
        const data = await res.json();
        if (data.success) successCount++;
      }

      if (successCount > 0) {
        setSelectedIds([]);
        fetchInventory(); // Load lại kho đồ để cập nhật trạng thái Pending
        toast.success(`Đã treo ${successCount} món đồ lên Chợ thành công!`, {
          icon: '🏪', style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' }
        });
      }
    } catch (err) {
      toast.error("Lỗi kết nối máy chủ!");
    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================
  // API: RÚT ĐỒ TỪ CHỢ VỀ KHO (Hủy bán)
  // ==========================================
  const handleCancelListing = async (e: React.MouseEvent, assetId: string) => {
    e.stopPropagation(); // Chặn sự kiện click chọn đồ
    if (!window.confirm("Bạn có chắc chắn muốn rút vật phẩm này khỏi chợ?")) return;
    
    setIsProcessing(true);
    try {
      const res = await fetch(`${API_BASE}/api/market/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ assetId })
      });
      const data = await res.json();
      
      if (data.success) {
        toast.success("Đã rút đồ về kho thành công!");
        fetchInventory(); // Load lại kho đồ (Mất cờ Pending)
      } else {
        toast.error(data.message);
      }
    } catch (err) {
      toast.error("Lỗi kết nối đến máy chủ!");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-purple-400 animate-pulse">Scanning Steam Inventory...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white font-sans flex flex-col items-center pb-20">
      <div className="max-w-[1440px] w-full px-8 py-8 flex flex-col lg:flex-row gap-8 items-start">
        
        {/* CỘT TRÁI: INVENTORY */}
        <div className="flex-grow w-full">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-[900] uppercase tracking-tighter mb-1">Select items to sell</h1>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                Real Inventory: <span className="text-purple-400">{inventory.length} items found</span>
              </p>
            </div>

            <div className="flex items-center gap-4">
              <button onClick={handleSelectAll} className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff] hover:text-white transition-colors bg-[#1a1235] px-5 py-3 rounded-lg border border-white/5">
                {selectedIds.length === filteredInventory.filter(i => !i.isListed).length && filteredInventory.filter(i => !i.isListed).length > 0 ? 'Deselect All' : 'Select All'}
              </button>
              
              <div className="bg-[#1a1235] border border-white/5 rounded-lg flex items-center px-4 py-2.5 focus-within:border-purple-500/50 w-[280px]">
                <Search size={16} className="text-gray-400 mr-2" />
                <input type="text" placeholder="Search item name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent border-none outline-none text-[13px] font-bold text-white w-full placeholder:text-gray-500" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {currentItems.length > 0 ? (
              currentItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div 
                    key={item.id} 
                    onClick={() => toggleSelect(item.id, item.isListed)} 
                    className={`relative bg-[#1c1236] rounded-xl border-2 p-4 cursor-pointer flex flex-col h-[270px] transition-all duration-300 
                      ${item.isListed ? 'border-yellow-500/30 grayscale opacity-70' : isSelected ? 'border-purple-500 bg-[#251846] shadow-[0_0_20px_rgba(168,85,247,0.2)]' : 'border-white/5 hover:border-purple-500/30'}`}
                  >
                    
                    {/* OVERLAY KHI ĐANG TREO CHỢ */}
                    {item.isListed && (
                       <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/60 rounded-xl backdrop-blur-[2px]">
                          <div className="bg-yellow-500/20 text-yellow-500 border border-yellow-500 px-3 py-1.5 rounded-lg font-black tracking-widest text-[10px] uppercase shadow-[0_0_15px_rgba(234,179,8,0.3)] mb-4">
                             Pending Market
                          </div>
                          <button 
                            onClick={(e) => handleCancelListing(e, item.id)} 
                            disabled={isProcessing}
                            className="bg-red-500/20 text-red-500 border border-red-500/50 hover:bg-red-500 hover:text-white px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-widest transition-all z-50 flex items-center gap-1.5"
                          >
                             <XCircle size={14} /> Cancel
                          </button>
                       </div>
                    )}

                    {/* CHECKBOX (Ẩn đi nếu đang treo chợ) */}
                    {!item.isListed && (
                      <div className={`absolute top-3 left-3 w-6 h-6 rounded-md border-2 flex items-center justify-center z-20 transition-all ${isSelected ? 'bg-purple-500 border-purple-500' : 'border-gray-600 bg-black/40'}`}>
                        {isSelected && <Check size={14} strokeWidth={4} className="text-white" />}
                      </div>
                    )}

                    <div className="h-28 w-full flex items-center justify-center mb-4 mt-4">
                      <img src={item.imageUrl || 'https://via.placeholder.com/150'} alt={item.name} className="max-h-full max-w-full object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] transform hover:scale-110 transition-transform duration-500" />
                    </div>
                    <div className="flex flex-col flex-grow text-center mt-auto">
                      <p className="text-[9px] font-black tracking-[0.2em] text-[#00e5ff] uppercase mb-1">{item.wearTier || 'Standard'}</p>
                      <h3 className="text-[12px] font-bold text-white mb-2 line-clamp-2 leading-tight">{item.name}</h3>
                      <p className="text-xl font-[900] text-gray-400 mt-auto">
                        ${(item.price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full py-32 text-center text-gray-600 font-black uppercase tracking-[0.4em] opacity-50">Inventory is empty or private</div>
            )}
            )}
          </div>

          {/* HIỂN THỊ NÚT PHÂN TRANG */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center mt-10 w-full mb-8">
              <ConfigProvider
                theme={{
                  algorithm: theme.darkAlgorithm,
                  token: {
                    colorPrimary: '#00e5ff',
                    colorBgContainer: '#1a1235',
                  },
                }}
              >
                <Pagination 
                  current={currentPage} 
                  total={filteredInventory.length} 
                  pageSize={ITEMS_PER_PAGE} 
                  onChange={(page) => { setCurrentPage(page); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  showSizeChanger={false}
                  showQuickJumper
                  showLessItems
                />
              </ConfigProvider>
            </div>
          )}
        </div>

        {/* CỘT PHẢI: TÙY CHỌN BÁN */}
        <aside className="w-full lg:w-[380px] flex-shrink-0 lg:sticky lg:top-[100px] z-10">
          <div className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 bg-[#201545]">
              <h2 className="text-xl font-[900] uppercase tracking-tight flex items-center gap-3">
                <Wallet className="text-purple-400" size={24} /> Trade Summary
              </h2>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                <span>Selected Items</span>
                <span>{selectedIds.length}</span>
              </div>
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-6">
                <span>Total Market Value</span>
                <span className="text-white">${totalMarketValue.toFixed(2)}</span>
              </div>

              <div className="h-[1px] w-full bg-white/5 mb-6"></div>

              {/* BÁN NHANH */}
              <div className="mb-4">
                <div className="flex justify-between items-end mb-3">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff]">Instant Payout (65%)</span>
                  <span className="text-4xl font-[900] text-[#00e5ff] tracking-tighter">
                    ${instantPayoutValue.toFixed(2)}
                  </span>
                </div>
                <button 
                  onClick={handleInstantSell}
                  disabled={selectedIds.length === 0 || isProcessing}
                  className="w-full flex items-center justify-center gap-3 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white py-4 rounded-xl font-black text-[14px] tracking-[0.1em] uppercase transition-all shadow-lg active:scale-95"
                >
                  {isProcessing ? 'Processing...' : <><Zap size={18} className="fill-white"/> Get Cash Now</>}
                </button>
              </div>

              <div className="flex items-center gap-4 my-6 opacity-50">
                <div className="h-[1px] flex-1 bg-gray-400"></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">OR</span>
                <div className="h-[1px] flex-1 bg-gray-400"></div>
              </div>

              {/* TREO CHỢ */}
              <div>
                <div className="flex justify-between items-end mb-3">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400">Market Listing</span>
                  <span className="text-2xl font-[900] text-white tracking-tighter">
                    ${totalMarketValue.toFixed(2)}
                  </span>
                </div>
                <button 
                  onClick={handleP2PSell}
                  disabled={selectedIds.length === 0 || isProcessing}
                  className="w-full flex items-center justify-center gap-3 bg-transparent border-2 border-white/20 hover:border-purple-500 hover:bg-purple-500/10 disabled:border-white/5 disabled:text-gray-600 text-white py-4 rounded-xl font-black text-[14px] tracking-[0.1em] uppercase transition-all active:scale-95"
                >
                  {isProcessing ? 'Processing...' : <><Store size={18}/> List on Market</>}
                </button>
                <p className="text-[9px] text-gray-500 text-center mt-3 font-bold uppercase tracking-widest">
                  Items will remain in your inventory as "Pending" until sold.
                </p>
              </div>

              <div className="mt-8 flex items-center justify-center gap-6 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-green-500"/> SSL Secure</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SellPage;