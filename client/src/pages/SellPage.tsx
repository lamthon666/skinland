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

  // Fetch inventory function
  const fetchInventory = () => {
    setLoading(true);
    fetch(`${API_BASE}/api/inventory`, { credentials: 'include' })
      .then(res => {
        if (!res.ok) throw new Error('Unable to fetch data from server');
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
        console.error("API error:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const toggleSelect = (id: string, isListed?: boolean) => {
    if (isListed) return; // Prevent selection if item is listed on market
    setSelectedIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const filteredInventory = inventory.filter(item => item.name.toLowerCase().includes(searchQuery.toLowerCase()));

  // Reset to page 1 on search change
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
  // API: LIST ON P2P MARKET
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
        await fetchInventory();
        toast.success(`Successfully listed ${successCount} items on the Market!`, {
          icon: '🏪', style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' }
        });
      }
    } catch (_err) {
      toast.error("Server connection error!");
    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================
  // API: CANCEL LISTING (DELIST FROM MARKET)
  // ==========================================
  const handleCancelListing = async (e: React.MouseEvent, assetId: string) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delist this item from the market?")) return;
    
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
        toast.success("Item removed from market successfully!");
        setInventory(prev => prev.map(i => i.id === assetId ? { ...i, isListed: false } : i));
        await fetchInventory();
      } else {
        toast.error(data.message);
      }
    } catch (_err) {
      toast.error("Server connection error!");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportJson = async () => {
    if (!jsonInput.trim()) {
      toast.error("Please paste the Steam JSON content!");
      return;
    }
    setIsProcessing(true);
    try {
      let rawJson;
      try {
        rawJson = JSON.parse(jsonInput);
      } catch {
        toast.error("Invalid JSON format! Please check and try again.");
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
        toast.success(data.message || "Inventory imported successfully!", {
          icon: '🎉',
          style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' }
        });
        setIsJsonModalOpen(false);
        setJsonInput('');
        fetchInventory();
      } else {
        toast.error(data.message || "Unable to import inventory JSON");
      }
    } catch (_err) {
      toast.error("Server connection error!");
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-purple-400 animate-pulse">Scanning Steam inventory...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white font-sans flex flex-col items-center pb-20">
      <div className="max-w-[1440px] w-full px-8 py-8 flex flex-col lg:flex-row gap-8 items-start">
        
        {/* LEFT COLUMN: INVENTORY */}
        <div className="flex-grow w-full">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-[900] uppercase tracking-tighter mb-1">Select Items to Sell</h1>
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                Inventory: <span className="text-purple-400">Found {inventory.length} items</span>
              </p>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <button
                onClick={() => setIsJsonModalOpen(true)}
                className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-400 hover:text-white transition-colors bg-[#1a1235] px-4 py-3 rounded-lg border border-purple-500/30 hover:border-purple-500"
              >
                📥 Import Real JSON
              </button>
              <button onClick={handleSelectAll} className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff] hover:text-white transition-colors bg-[#1a1235] px-5 py-3 rounded-lg border border-white/5">
                {selectedIds.length === filteredInventory.filter(i => !i.isListed).length && filteredInventory.filter(i => !i.isListed).length > 0 ? 'Deselect All' : 'Select All'}
              </button>
              
              <div className="bg-[#1a1235] border border-white/5 rounded-lg flex items-center px-4 py-2.5 focus-within:border-purple-500/50 w-[280px]">
                <span className="text-gray-400 mr-2 text-sm">🔍</span>
                <input type="text" placeholder="Search item name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-transparent border-none outline-none text-[13px] font-bold text-white w-full placeholder:text-gray-500" />
              </div>
            </div>
          </div>

          {isMock && (
            <div className="mb-6 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-2xl">⚠️</span>
                <div>
                  <h4 className="text-yellow-400 font-bold text-sm">Displaying Mock Inventory</h4>
                  <p className="text-gray-300 text-xs mt-0.5">
                    {steamErrorMessage || "Steam rate limit reached or your inventory is set to private."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => setIsJsonModalOpen(true)}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs uppercase tracking-wider px-4 py-2 rounded-lg transition-colors whitespace-nowrap shadow-lg shadow-purple-600/30"
                >
                  📥 Import Real JSON (Bypass)
                </button>
                <button
                  onClick={fetchInventory}
                  className="bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xs uppercase tracking-wider px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
                >
                  🔄 Retry Real Inventory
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
                    
                    {/* OVERLAY WHEN LISTED ON MARKET */}
                    {item.isListed && (
                       <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/60 rounded-xl backdrop-blur-[2px]">
                          <div className="bg-yellow-500/20 text-yellow-500 border border-yellow-500 px-3 py-1.5 rounded-lg font-black tracking-widest text-[10px] uppercase shadow-[0_0_15px_rgba(234,179,8,0.3)] mb-4">
                             Listed on Market
                          </div>
                          <button 
                            onClick={(e) => handleCancelListing(e, item.id)} 
                            disabled={isProcessing}
                            className="bg-red-500/20 text-red-500 border border-red-500/50 hover:bg-red-500 hover:text-white px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-widest transition-all z-50 flex items-center gap-1.5"
                          >
                             <span className="font-bold text-sm">✕</span> Cancel
                          </button>
                       </div>
                    )}

                    {/* CHECKBOX */}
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
              <div className="col-span-full py-32 text-center text-gray-600 font-black uppercase tracking-[0.4em] opacity-50">Inventory is empty or private</div>
            )}
          </div>

          {/* PAGINATION */}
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

        {/* RIGHT COLUMN: SELL OPTIONS */}
        <aside className="w-full lg:w-[420px] flex-shrink-0 lg:sticky lg:top-[100px] z-10">
          <div className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 bg-[#201545]">
              <h2 className="text-xl font-[900] uppercase tracking-tight flex items-center gap-3">
                <span className="text-purple-400 text-2xl">👛</span> Transaction Summary
              </h2>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                <span>Selected</span>
                <span>{selectedIds.length} item{selectedIds.length === 1 ? '' : 's'}</span>
              </div>
              <div className="flex justify-between items-center text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
                <span>Steam Base Price</span>
                <span className="text-gray-300">${totalBaseValue.toFixed(2)}</span>
              </div>

              {/* PRICING BLOCK WHEN ITEMS ARE SELECTED */}
              {selectedItems.length > 0 && (
                <div className="mb-6 bg-[#130d26] border border-purple-500/20 rounded-xl p-4 space-y-4">
                  {/* GLOBAL SLIDER */}
                  <div className="border-b border-white/5 pb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[11px] font-black text-[#00e5ff] uppercase tracking-widest">Global Pricing</span>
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
                      <span onClick={() => handleGlobalPercentChange(80)} className="cursor-pointer hover:text-white">80% (Quick Sell)</span>
                      <span onClick={() => handleGlobalPercentChange(100)} className="cursor-pointer hover:text-white">100% (Base)</span>
                      <span onClick={() => handleGlobalPercentChange(120)} className="cursor-pointer hover:text-white">120% (High)</span>
                    </div>
                  </div>

                  {/* ITEM LIST & INDIVIDUAL SLIDERS */}
                  <div className="max-h-[300px] overflow-y-auto pr-1 space-y-3 custom-scrollbar">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Custom price per item:</p>
                    {selectedItems.map((item) => {
                      const basePrice = item.price || 0;
                      const percent = getItemPercent(item.id);
                      const finalPrice = parseFloat((basePrice * (percent / 100)).toFixed(2));
                      
                      return (
                        <div key={item.id} className="bg-[#1a1235] border border-white/5 rounded-lg p-3 space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-black text-white uppercase truncate">{item.name}</p>
                              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{item.wearTier || 'Standard'} • Base: ${basePrice.toFixed(2)}</p>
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

              {/* P2P MARKET LISTING */}
              <div>
                <div className="flex justify-between items-end mb-3">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#00e5ff]">Total Listed Value</span>
                  <span className="text-3xl font-[900] text-[#00e5ff] tracking-tighter">
                    ${totalListedValue.toFixed(2)}
                  </span>
                </div>
                <button 
                  onClick={handleP2PSell}
                  disabled={selectedIds.length === 0 || isProcessing}
                  className="w-full flex items-center justify-center gap-3 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-600 text-white py-4 rounded-xl font-black text-[14px] tracking-[0.1em] uppercase transition-all shadow-lg active:scale-95"
                >
                  {isProcessing ? 'Processing...' : <><span className="text-lg">🏪</span> List on Market (${totalListedValue.toFixed(2)})</>}
                </button>
                <p className="text-[10px] text-gray-400 text-center mt-4 font-bold uppercase tracking-widest leading-relaxed">
                  100% P2P Trading: Items remain in your Steam inventory. When purchased, you deliver them directly via Trade Offer.
                </p>
              </div>

              <div className="mt-8 flex items-center justify-center gap-6 text-[9px] font-black text-gray-500 uppercase tracking-widest">
                <span className="flex items-center gap-1.5"><span className="text-green-500 font-black text-sm">✓</span> SSL Secure</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* STEAM INVENTORY JSON IMPORT MODAL */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#1b1928] border border-purple-500/30 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-4 mb-4 border-b border-white/10">
              <h3 className="text-sm font-black uppercase tracking-widest text-white flex items-center gap-2">
                📥 Import Real Steam Inventory (Bypass 429)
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
                💡 Quick 3-Step Guide:
              </p>
              <ol className="list-decimal list-inside space-y-2 text-gray-300">
                <li>
                  Open your Steam inventory JSON page in a new tab (where your browser passes Cloudflare automatically):{' '}
                  <a
                    href={`https://steamcommunity.com/inventory/${user?.steam_id || '76561198000000000'}/730/2?l=english&count=2000`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1 text-[#00e5ff] font-mono underline font-bold hover:text-white"
                  >
                    Click to open your Steam inventory JSON →
                  </a>
                </li>
                <li>
                  Press <span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + A</span> (select all) then <span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + C</span> (copy) all content on that page.
                </li>
                <li>
                  Paste (<span className="text-white font-mono bg-white/10 px-1.5 py-0.5 rounded">Ctrl + V</span>) into the box below and click <strong>Confirm Import</strong>.
                </li>
              </ol>
            </div>

            <textarea
              rows={6}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder='Paste the Steam JSON here... (e.g., {"assets": [...], "descriptions": [...]})'
              className="w-full flex-grow bg-[#130d26] border border-white/10 rounded-xl p-3 text-xs font-mono text-gray-200 outline-none focus:border-purple-500 transition-colors placeholder:text-gray-600 resize-none mb-4 min-h-[140px]"
              style={{ scrollbarWidth: 'thin', scrollbarColor: '#4c1d95 transparent' }}
            />

            <div className="flex justify-end gap-3 flex-shrink-0">
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs uppercase tracking-widest transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleImportJson}
                disabled={isProcessing || !jsonInput.trim()}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-purple-600/30"
              >
                {isProcessing ? 'Processing...' : 'Confirm Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellPage;
