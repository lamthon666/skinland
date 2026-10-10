import { API_BASE } from '../config/api';
// src/pages/SellPage.tsx
import React, { useState, useEffect } from 'react';

import toast from 'react-hot-toast';
import { Pagination, ConfigProvider, theme } from 'antd';
import { type SkinItem } from '../types';
import { useAppContext } from '../context/AppContext';

interface ExtendedSkinItem extends SkinItem {
  isListed?: boolean;
}

const SellPage: React.FC = () => {
  const { user } = useAppContext();
  const [inventory, setInventory] = useState<ExtendedSkinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMock, setIsMock] = useState(false);
  const [steamErrorMessage, setSteamErrorMessage] = useState<string | null>(null);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pricePercents, setPricePercents] = useState<Record<string, number>>({});
  const [globalPercent, setGlobalPercent] = useState<number>(100);
  const ITEMS_PER_PAGE = 24;

  const getItemPercent = (id: string) => {
    return pricePercents[id] ?? globalPercent;
  };

  const handlePercentChange = (id: string, percent: number) => {
    setPricePercents(prev => ({ ...prev, [id]: percent }));
  };

  const handleGlobalPercentChange = (percent: number) => {
    setGlobalPercent(percent);
    const updated: Record<string, number> = {};
    selectedIds.forEach(id => {
      updated[id] = percent;
    });
    setPricePercents(prev => ({ ...prev, ...updated }));
  };

  // Tách hàm fetch riêng để có thể gọi lại sau khi Bán/Hủy bán
  const fetchInventory = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/inventory`, { credentials: 'include' })
      .then(res => {
        if (!res.ok) throw new Error('Không thể lấy dữ liệu từ server');
        return res.json();
      })
      .then(data => {
        if (data.success) {
          setInventory(data.inventory);
          setIsMock(Boolean(data.isMock));
          setSteamErrorMessage(data.steamErrorMessage || null);
        }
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
  const totalBaseValue = selectedItems.reduce((sum, item) => sum + (item.price || 0), 0);
  const totalListedValue = selectedItems.reduce((sum, item) => {
    const basePrice = item.price || 0;
    const percent = getItemPercent(item.id);
    return sum + parseFloat((basePrice * (percent / 100)).toFixed(2));
  }, 0);

  // ==========================================
  // API: TREO CHỢ P2P (Giao dịch 100% P2P)
  // ==========================================
  const handleP2PSell = async () => {
    if (selectedIds.length === 0) return;
    setIsProcessing(true);
    let successCount = 0;

    try {
      for (const item of selectedItems) {
        const basePrice = item.price || 0;
        const percent = getItemPercent(item.id);
        const finalPrice = parseFloat((basePrice * (percent / 100)).toFixed(2));

        const res = await fetch(`${API_BASE}/api/sell/p2p`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ 
            item: {
              id: item.id,
              name: item.name, 
              wear_tier: item.wearTier,
              price: finalPrice,
              sellPrice: finalPrice,
              image_url: item.imageUrl || '' 
            }
          })
        });
        const data = await res.json();
        if (data.success) successCount++;
      }

      if (successCount > 0) {
        setInventory(prev => prev.map(i => selectedIds.includes(i.id) ? { ...i, isListed: true } : i));
        setSelectedIds([]);
        setPricePercents({});
        setGlobalPercent(100);
        await fetchInventory(); // Load lại kho đồ để cập nhật trạng thái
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
        setInventory(prev => prev.map(i => i.id === assetId ? { ...i, isListed: false } : i));
        await fetchInventory(); // Load lại kho đồ (Mất cờ Pending)
      } else {
        toast.error(data.message);
      }
    } catch (err) {
      toast.error("Lỗi kết nối đến máy chủ!");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportJson = async () => {
    if (!jsonInput.trim()) {
      toast.error("Vui lòng dán nội dung JSON từ Steam!");
      return;
    }
    setIsProcessing(true);
    try {
      let rawJson;
      try {
        rawJson = JSON.parse(jsonInput);
      } catch {
        toast.error("Định dạng JSON không hợp lệ! Vui lòng kiểm tra lại.");
        setIsProcessing(false);
        return;
      }

      const res = await fetch(`${API_BASE}/api/inventory/import-json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ rawJson })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || "Nhập kho đồ thành công!", {
          icon: '🎉',
          style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' }
        });
        setIsJsonModalOpen(false);
        setJsonInput('');
        fetchInventory();
      } else {
        toast.error(data.message || "Không thể import JSON kho đồ");
      }
    } catch (err) {
      toast.error("Lỗi kết nối máy chủ!");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-purple-400 animate-pulse">Đang quét kho đồ Steam...</p>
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
              <h1 className="text-3xl font-[900] uppercase tracking-tighter mb-1">Chọn đồ để bán</h1>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                Kho đồ: <span className="text-purple-400">Tìm thấy {inventory.length} món</span>
              </p>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <button
                onClick={() => setIsJsonModalOpen(true)}
                className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-400 hover:text-white transition-colors bg-[#1a1235] px-4 py-3 rounded-lg border border-purple-500/30 hover:border-purple-500"
              >
                📥 Nhập JSON đồ thật
              </button>
              <button onClick={handleSelectAll} className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff] hover:text-white transition-colors bg-[#1a1235] px-5 py-3 rounded-lg border border-white/5">
                {selectedIds.length === filteredInventory.filter(i => !i.isListed).length && filteredInventory.filter(i => !i.isListed).length > 0 ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              </button>
              
              <div className="bg-[#1a1235] border border-white/5 rounded-lg flex items-center px-4 py-2.5 focus-within:border-purple-500/50 w-[280px]">
                <span className="text-gray-400 mr-2 text-sm">🔍</span>
                <input type="text" placeholder="Tìm tên đồ..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent border-none outline-none text-[13px] font-bold text-white w-full placeholder:text-gray-500" />
              </div>
            </div>
          </div>

          {isMock && (
            <div className="mb-6 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-2xl">⚠️</span>
                <div>
                  <h4 className="text-yellow-400 font-bold text-sm">Đang hiển thị vật phẩm mẫu (Mock Inventory)</h4>
                  <p className="text-gray-300 text-xs mt-0.5">
                    {steamErrorMessage || "Steam đang giới hạn lượt truy cập hoặc kho đồ của bạn đang ở chế độ riêng tư."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => setIsJsonModalOpen(true)}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase tracking-wider px-4 py-2 rounded-lg transition-colors whitespace-nowrap shadow-lg shadow-purple-600/30"
                >
                  📥 Nhập JSON đồ thật (Bypass)
                </button>
                <button
                  onClick={fetchInventory}
                  className="bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xs uppercase tracking-wider px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
                >
                  🔄 Thử tải lại kho thật
                </button>
              </div>
            </div>
          )}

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
                             Đang treo chợ
                          </div>
                          <button 
                            onClick={(e) => handleCancelListing(e, item.id)} 
                            disabled={isProcessing}
                            className="bg-red-500/20 text-red-500 border border-red-500/50 hover:bg-red-500 hover:text-white px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-widest transition-all z-50 flex items-center gap-1.5"
                          >
                             <span className="font-bold text-sm">✕</span> Hủy
                          </button>
                       </div>
                    )}

                    {/* CHECKBOX (Ẩn đi nếu đang treo chợ) */}
                    {!item.isListed && (
                      <div className={`absolute top-3 left-3 w-6 h-6 rounded-md border-2 flex items-center justify-center z-20 transition-all ${isSelected ? 'bg-purple-500 border-purple-500' : 'border-gray-600 bg-black/40'}`}>
                        {isSelected && <span className="text-white font-black text-sm leading-none">✓</span>}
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
              <div className="col-span-full py-32 text-center text-gray-600 font-black uppercase tracking-[0.4em] opacity-50">Kho đồ trống hoặc đang bị ẩn</div>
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
        <aside className="w-full lg:w-[420px] flex-shrink-0 lg:sticky lg:top-[100px] z-10">
          <div className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 bg-[#201545]">
              <h2 className="text-xl font-[900] uppercase tracking-tight flex items-center gap-3">
                <span className="text-purple-400 text-2xl">👛</span> Tóm tắt giao dịch
              </h2>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                <span>Đã chọn</span>
                <span>{selectedIds.length} vật phẩm</span>
              </div>
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
                <span>Giá gốc (Steam)</span>
                <span className="text-gray-300">${totalBaseValue.toFixed(2)}</span>
              </div>

              {/* KHỐI ĐỊNH GIÁ KHI CÓ VẬT PHẨM ĐƯỢC CHỌN */}
              {selectedItems.length > 0 && (
                <div className="mb-6 bg-[#130d26] border border-purple-500/20 rounded-xl p-4 space-y-4">
                  {/* THANH TRƯỢT TẤT CẢ (GLOBAL SLIDER) */}
                  <div className="border-b border-white/5 pb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[11px] font-black text-[#00e5ff] uppercase tracking-widest">Định giá chung tất cả</span>
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded border ${
                        globalPercent < 100 ? 'text-green-400 bg-green-500/10 border-green-500/20' : 
                        globalPercent > 100 ? 'text-purple-400 bg-purple-500/10 border-purple-500/20' : 
                        'text-gray-300 bg-white/5 border-white/10'
                      }`}>
                        {globalPercent}%
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="80" 
                      max="120" 
                      step="1" 
                      value={globalPercent} 
                      onChange={(e) => handleGlobalPercentChange(Number(e.target.value))}
                      className="w-full accent-[#00e5ff] bg-[#1a1235] h-2 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1.5">
                      <span onClick={() => handleGlobalPercentChange(80)} className="cursor-pointer hover:text-white">80% (Siêu rẻ)</span>
                      <span onClick={() => handleGlobalPercentChange(100)} className="cursor-pointer hover:text-white">100% (Gốc)</span>
                      <span onClick={() => handleGlobalPercentChange(120)} className="cursor-pointer hover:text-white">120% (Cao)</span>
                    </div>
                  </div>

                  {/* DANH SÁCH CHI TIẾT TỪNG VẬT PHẨM & THANH TRƯỢT RIÊNG */}
                  <div className="max-h-[300px] overflow-y-auto pr-1 space-y-3 custom-scrollbar">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tùy chỉnh riêng từng món:</p>
                    {selectedItems.map((item) => {
                      const basePrice = item.price || 0;
                      const percent = getItemPercent(item.id);
                      const finalPrice = parseFloat((basePrice * (percent / 100)).toFixed(2));
                      
                      return (
                        <div key={item.id} className="bg-[#1a1235] border border-white/5 rounded-lg p-3 space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-black text-white uppercase truncate">{item.name}</p>
                              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{item.wearTier || 'Standard'} • Gốc: ${basePrice.toFixed(2)}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${
                                percent < 100 ? 'text-green-400 bg-green-500/10 border-green-500/20' : 
                                percent > 100 ? 'text-purple-400 bg-purple-500/10 border-purple-500/20' : 
                                'text-gray-300 bg-white/5 border-white/10'
                              }`}>
                                {percent}%
                              </span>
                              <p className="text-[13px] font-black text-[#00e5ff] mt-0.5">${finalPrice.toFixed(2)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-bold text-gray-500">80%</span>
                            <input 
                              type="range" 
                              min="80" 
                              max="120" 
                              step="1" 
                              value={percent} 
                              onChange={(e) => handlePercentChange(item.id, Number(e.target.value))}
                              className="w-full accent-purple-500 bg-[#130d26] h-1.5 rounded-lg appearance-none cursor-pointer"
                            />
                            <span className="text-[9px] font-bold text-gray-500">120%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="h-[1px] w-full bg-white/5 mb-6"></div>

              {/* TREO CHỢ P2P */}
              <div>
                <div className="flex justify-between items-end mb-3">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff]">Tổng tiền bán niêm yết</span>
                  <span className="text-3xl font-[900] text-[#00e5ff] tracking-tighter">
                    ${totalListedValue.toFixed(2)}
                  </span>
                </div>
                <button 
                  onClick={handleP2PSell}
                  disabled={selectedIds.length === 0 || isProcessing}
                  className="w-full flex items-center justify-center gap-3 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white py-4 rounded-xl font-black text-[14px] tracking-[0.1em] uppercase transition-all shadow-lg active:scale-95"
                >
                  {isProcessing ? 'Đang xử lý...' : <><span className="text-lg">🏪</span> Treo bán ngay (${totalListedValue.toFixed(2)})</>}
                </button>
                <p className="text-[10px] text-gray-400 text-center mt-4 font-bold uppercase tracking-widest leading-relaxed">
                  Giao dịch 100% P2P: Vật phẩm ở lại trong kho Steam của bạn. Khi có người mua, bạn sẽ gửi trực tiếp qua Trade Offer.
                </p>
              </div>

              <div className="mt-8 flex items-center justify-center gap-6 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                <span className="flex items-center gap-1.5"><span className="text-green-500 font-black text-sm">✓</span> Bảo mật SSL</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL NHẬP JSON KHO ĐỒ STEAM */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#1b1928] border border-purple-500/30 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-4 mb-4 border-b border-white/10">
              <h3 className="text-sm font-black uppercase tracking-widest text-white flex items-center gap-2">
                📥 Nhập kho đồ thật từ Steam (Bypass 429)
              </h3>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="text-gray-400 hover:text-white p-1 rounded-lg transition-colors"
              >
                <span className="font-black text-lg leading-none">✕</span>
              </button>
            </div>

            <div className="text-xs text-gray-300 space-y-3 mb-4 leading-relaxed bg-[#130d26] p-4 rounded-xl border border-white/5 flex-shrink-0">
              <p className="font-bold text-purple-400 uppercase tracking-wider">
                💡 Hướng dẫn 3 bước nhanh:
              </p>
              <ol className="list-decimal list-inside space-y-2 text-gray-300">
                <li>
                  Mở trang JSON kho đồ của bạn trên trình duyệt mới (nơi trình duyệt của bạn đi qua Cloudflare tự động):{' '}
                  <a
                    href={`https://steamcommunity.com/inventory/${user?.steam_id || '76561198000000000'}/730/2?l=english&count=2000`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1 text-[#00e5ff] font-mono underline font-bold hover:text-white"
                  >
                    Bấm để mở JSON kho Steam của bạn →
                  </a>
                </li>
                <li>
                  Bấm <span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + A</span> (chọn tất cả) rồi <span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + C</span> (copy) toàn bộ nội dung trên trang đó.
                </li>
                <li>
                  Dán (<span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + V</span>) vào ô bên dưới và bấm nút <strong>Xác nhận nhập kho</strong>.
                </li>
              </ol>
            </div>

            <textarea
              rows={6}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='Dán đoạn JSON từ Steam vào đây... (ví dụ: {"assets": [...], "descriptions": [...]})'
              className="w-full flex-grow bg-[#130d26] border border-white/10 rounded-xl p-3 text-xs font-mono text-gray-200 outline-none focus:border-purple-500 transition-colors placeholder:text-gray-600 resize-none mb-4 min-h-[140px]"
              style={{ scrollbarWidth: 'thin', scrollbarColor: '#4c1d95 transparent' }}
            />

            <div className="flex justify-end gap-3 flex-shrink-0">
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs uppercase tracking-widest transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={handleImportJson}
                disabled={isProcessing || !jsonInput.trim()}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-purple-600/30"
              >
                {isProcessing ? 'Đang xử lý...' : 'Xác nhận nhập kho'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellPage;