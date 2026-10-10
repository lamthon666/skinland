import { API_BASE } from '../config/api';
// src/pages/BuyPage.tsx
import React, { useState, useEffect, useMemo, useRef } from 'react';

import { useNavigate } from 'react-router-dom';
import { Pagination, ConfigProvider, theme } from 'antd';

const WEAPON_CATEGORIES = [
  { name: 'KNIFE', items: ['Karambit', 'Butterfly Knife', 'M9 Bayonet', 'Skeleton Knife', 'Talon Knife', 'Flip Knife', 'Bayonet', 'Bowie Knife', 'Falchion Knife', 'Gut Knife', 'Huntsman Knife', 'Navaja Knife', 'Paracord Knife', 'Shadow Daggers', 'Stiletto Knife', 'Survival Knife', 'Ursus Knife'] },
  { name: 'PISTOL', items: ['CZ75-Auto', 'Desert Eagle', 'Dual Berettas', 'Five-SeveN', 'Glock-18', 'P2000', 'USP-S', 'Tec-9', 'R8 Revolver'] },
  { name: 'RIFLE', items: ['AK-47', 'M4A4', 'M4A1-S', 'FAMAS', 'Galil AR', 'AUG', 'SG 553'] },
  { name: 'SNIPER RIFLE', items: ['AWP', 'SSG 08', 'G3SG1', 'SCAR-20'] },
  { name: 'SMG', items: ['MAC-10', 'MP9', 'MP7', 'UMP-45', 'P90', 'PP-Bizon', 'MP5-SD'] },
  { name: 'SHOTGUN', items: ['MAG-7', 'Nova', 'Sawed-Off', 'XM1014'] },
  { name: 'MACHINE GUN', items: ['M249', 'Negev'] },
  { name: 'GLOVES', items: ['Sport Gloves', 'Specialist Gloves', 'Moto Gloves', 'Hand Wraps', 'Hydra Gloves', 'Bloodhound Gloves'] },
  { name: 'OTHER', items: ['Agent', 'Music Kit', 'Sticker', 'Key', 'Container', 'Patch', 'Graffiti'] },
];

const SPECIAL_TYPES = [
  { label: 'StatTrak™', value: 'StatTrak', color: '#cf6a32', bg: 'rgba(207,106,50,0.15)' },
  { label: 'Souvenir', value: 'Souvenir', color: '#ffd700', bg: 'rgba(255,215,0,0.15)' },
  { label: 'Thường (Normal)', value: 'Normal', color: '#00e5ff', bg: 'rgba(0,229,255,0.1)' },
];

const EXTERIORS = [
  { label: 'Factory New', abbr: 'FN', color: '#4ade80' },
  { label: 'Minimal Wear', abbr: 'MW', color: '#86efac' },
  { label: 'Field-Tested', abbr: 'FT', color: '#facc15' },
  { label: 'Well-Worn', abbr: 'WW', color: '#fb923c' },
  { label: 'Battle-Scarred', abbr: 'BS', color: '#f87171' },
  { label: 'Not Painted', abbr: 'NP', color: '#94a3b8' },
];

const QUICK_PRICES = [
  { label: 'Dưới $5', min: 0, max: 5 },
  { label: '$5 - $50', min: 5, max: 50 },
  { label: '$50 - $500', min: 50, max: 500 },
  { label: 'Trên $500', min: 500, max: 99999 },
];

const SORT_OPTIONS = [
  { label: 'Giá: Thấp → Cao', value: 'price_asc', symbol: '↑' },
  { label: 'Giá: Cao → Thấp', value: 'price_desc', symbol: '↓' },
  { label: 'Mới niêm yết nhất', value: 'newest', symbol: '🔥' },
];

const ITEMS_PER_PAGE = 24;

const BuyPage: React.FC = () => {
  const navigate = useNavigate();

  const [marketItems, setMarketItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Helper function to read from sessionStorage
  const initFromStorage = (key: string, defaultVal: any) => {
    try {
      const saved = sessionStorage.getItem(key);
      return saved ? JSON.parse(saved) : defaultVal;
    } catch {
      return defaultVal;
    }
  };

  // Filter States
  const [searchQuery, setSearchQuery] = useState<string>(() => initFromStorage('bp_searchQuery', ''));
  const [selectedExteriors, setSelectedExteriors] = useState<string[]>(() => initFromStorage('bp_selectedExteriors', []));
  const [isExteriorOpen, setIsExteriorOpen] = useState(true);
  const [selectedSpecialTypes, setSelectedSpecialTypes] = useState<string[]>(() => initFromStorage('bp_selectedSpecialTypes', []));
  const [isTypeOpen, setIsTypeOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [selectedSubWeapons, setSelectedSubWeapons] = useState<string[]>(() => initFromStorage('bp_selectedSubWeapons', []));
  const [minPrice, setMinPrice] = useState<number | ''>(() => initFromStorage('bp_minPrice', ''));
  const [maxPrice, setMaxPrice] = useState<number | ''>(() => initFromStorage('bp_maxPrice', ''));
  const [isPriceOpen, setIsPriceOpen] = useState(true);
  const [sortOrder, setSortOrder] = useState<string>(() => initFromStorage('bp_sortOrder', 'price_asc'));
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isWeaponOpen, setIsWeaponOpen] = useState(true);
  const [activeWeaponCategory, setActiveWeaponCategory] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [currentPage, setCurrentPage] = useState<number>(() => initFromStorage('bp_currentPage', 1));

  // Reset to page 1 on filter change, but skip the first render
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setCurrentPage(1);
  }, [searchQuery, selectedExteriors, selectedSpecialTypes, selectedSubWeapons, minPrice, maxPrice, sortOrder]);

  // Save state to sessionStorage whenever it changes
  useEffect(() => {
    sessionStorage.setItem('bp_searchQuery', JSON.stringify(searchQuery));
    sessionStorage.setItem('bp_selectedExteriors', JSON.stringify(selectedExteriors));
    sessionStorage.setItem('bp_selectedSpecialTypes', JSON.stringify(selectedSpecialTypes));
    sessionStorage.setItem('bp_selectedSubWeapons', JSON.stringify(selectedSubWeapons));
    sessionStorage.setItem('bp_minPrice', JSON.stringify(minPrice));
    sessionStorage.setItem('bp_maxPrice', JSON.stringify(maxPrice));
    sessionStorage.setItem('bp_sortOrder', JSON.stringify(sortOrder));
    sessionStorage.setItem('bp_currentPage', JSON.stringify(currentPage));
  }, [searchQuery, selectedExteriors, selectedSpecialTypes, selectedSubWeapons, minPrice, maxPrice, sortOrder, currentPage]);


  const fetchMarketData = () => {
    fetch(`${API_BASE}/api/market`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const formattedItems = data.items.map((item: any, idx: number) => ({
            id: item.skin_id.toString(),
            name: item.name,
            weaponType: item.weapon_type,
            wearTier: item.wear_tier,
            price: parseFloat(item.starting_price),
            imageUrl: item.image_url.startsWith('http') ? item.image_url : `${API_BASE}${item.image_url}`,
            stock: item.quantity,
            cheapestSellerName: item.cheapest_seller_name || null,
            cheapestSellerAvatar: item.cheapest_seller_avatar || null,
            isStatTrak: item.name.toLowerCase().includes('stattrak') || item.name.includes('ST™'),
            isSouvenir: item.name.toLowerCase().includes('souvenir') || item.name.includes('SO™'),
            listedAt: idx, // proxy for "newest"
          }));
          setMarketItems(formattedItems);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchMarketData();
    window.addEventListener('refresh-market', fetchMarketData);
    return () => window.removeEventListener('refresh-market', fetchMarketData);
  }, []);

  // Compute per-category counts
  const categoryCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    WEAPON_CATEGORIES.forEach(cat => {
      map[cat.name] = marketItems.filter(skin =>
        cat.items.some(w => skin.name.toLowerCase().includes(w.toLowerCase()))
      ).length;
    });
    return map;
  }, [marketItems]);

  const toggleExterior = (ext: string) => {
    setSelectedExteriors(prev => prev.includes(ext) ? prev.filter(e => e !== ext) : [...prev, ext]);
  };
  const toggleSpecialType = (typeVal: string) => {
    setSelectedSpecialTypes(prev => prev.includes(typeVal) ? prev.filter(t => t !== typeVal) : [...prev, typeVal]);
  };
  const toggleSubWeapon = (weapon: string) => {
    setSelectedSubWeapons(prev => prev.includes(weapon) ? prev.filter(w => w !== weapon) : [...prev, weapon]);
  };
  const handleSelectAllInCategory = (categoryItems: string[]) => {
    const allSelected = categoryItems.every(item => selectedSubWeapons.includes(item));
    if (allSelected) {
      setSelectedSubWeapons(prev => prev.filter(w => !categoryItems.includes(w)));
    } else {
      setSelectedSubWeapons(prev => Array.from(new Set([...prev, ...categoryItems])));
    }
  };

  const applyQuickPrice = (min: number, max: number) => {
    setMinPrice(min === 0 ? '' : min);
    setMaxPrice(max === 99999 ? '' : max);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedExteriors([]);
    setSelectedSpecialTypes([]);
    setSelectedSubWeapons([]);
    setMinPrice('');
    setMaxPrice('');
    setSortOrder('price_asc');
  };

  // Active filter tags
  const activeFilterTags = useMemo(() => {
    const tags: { label: string; onRemove: () => void }[] = [];
    selectedExteriors.forEach(ext => tags.push({
      label: ext,
      onRemove: () => setSelectedExteriors(prev => prev.filter(e => e !== ext)),
    }));
    selectedSpecialTypes.forEach(t => tags.push({
      label: SPECIAL_TYPES.find(s => s.value === t)?.label || t,
      onRemove: () => setSelectedSpecialTypes(prev => prev.filter(x => x !== t)),
    }));
    selectedSubWeapons.forEach(w => tags.push({
      label: w,
      onRemove: () => setSelectedSubWeapons(prev => prev.filter(x => x !== w)),
    }));
    if (minPrice !== '' || maxPrice !== '') tags.push({
      label: `$${minPrice || 0} - $${maxPrice || '∞'}`,
      onRemove: () => { setMinPrice(''); setMaxPrice(''); },
    });
    return tags;
  }, [selectedExteriors, selectedSpecialTypes, selectedSubWeapons, minPrice, maxPrice]);

  const filteredAndSortedSkins = useMemo(() => {
    const filtered = marketItems.filter(skin => {
      const matchSearch = skin.name.toLowerCase().includes(searchQuery.toLowerCase());
      const skinExt = (skin.wearTier || '').replace(/-/g, ' ').toLowerCase();
      const matchExt = selectedExteriors.length === 0 ||
        selectedExteriors.some(e => e.replace(/-/g, ' ').toLowerCase() === skinExt);
      const matchType = selectedSpecialTypes.length === 0 ||
        (selectedSpecialTypes.includes('StatTrak') && skin.isStatTrak) ||
        (selectedSpecialTypes.includes('Souvenir') && skin.isSouvenir) ||
        (selectedSpecialTypes.includes('Normal') && !skin.isStatTrak && !skin.isSouvenir);
      const matchSubWeapon = selectedSubWeapons.length === 0 ||
        selectedSubWeapons.some(w =>
          skin.name.toLowerCase().includes(w.toLowerCase()) ||
          (skin.weaponType && skin.weaponType.toLowerCase() === w.toLowerCase())
        );
      const isAboveMin = minPrice === '' || skin.price >= Number(minPrice);
      const isBelowMax = maxPrice === '' || skin.price <= Number(maxPrice);
      return matchSearch && matchExt && matchType && matchSubWeapon && isAboveMin && isBelowMax;
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'price_asc') return a.price - b.price;
      if (sortOrder === 'price_desc') return b.price - a.price;
      if (sortOrder === 'newest') return b.listedAt - a.listedAt;
      return 0;
    });
  }, [marketItems, searchQuery, selectedExteriors, selectedSpecialTypes, selectedSubWeapons, minPrice, maxPrice, sortOrder]);

  const totalPages = Math.ceil(filteredAndSortedSkins.length / ITEMS_PER_PAGE);
  const currentSkins = filteredAndSortedSkins.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentSortLabel = SORT_OPTIONS.find(s => s.value === sortOrder)?.label || 'Sắp xếp';
  const currentSortSymbol = SORT_OPTIONS.find(s => s.value === sortOrder)?.symbol || '';

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-purple-400 animate-pulse">Đang tải chợ...</p>
      </div>
    );
  }

  const handleCardClick = (skin: any) => {
    navigate(`/item/${skin.id}/${skin.wearTier || 'null'}`);
  };

  return (
    <div className="min-h-screen bg-[#130d26] text-white font-sans">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-8 py-6">

        {/* ── Top bar: search + sort ── */}
        <div className="flex items-center gap-3 mb-6">
          {/* Sidebar toggle */}
          <button
            onClick={() => setIsSidebarOpen(v => !v)}
            title={isSidebarOpen ? 'Ẩn bộ lọc' : 'Hiện bộ lọc'}
            className="hidden lg:flex items-center justify-center w-11 h-11 bg-[#1a1235] border border-white/10 rounded-lg hover:bg-[#221844] hover:border-purple-500/40 transition-all flex-shrink-0 text-[11px] font-black text-gray-400 uppercase tracking-widest"
          >
            ☰
          </button>

          {/* Search */}
          <div className="flex-grow bg-[#1a1235] border border-white/10 rounded-lg flex items-center px-4 py-3 focus-within:border-purple-500/60 focus-within:shadow-[0_0_0_2px_rgba(107,33,168,0.2)] transition-all">
            <span className="text-gray-500 mr-3 flex-shrink-0 text-sm">🔍</span>
            <input
              type="text"
              placeholder="Tìm kiếm theo tên skin, agent, sticker..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-[15px] font-medium text-white w-full placeholder:text-gray-600"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-gray-500 hover:text-white transition-colors ml-2 text-lg font-bold leading-none">
                ✕
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setIsSortOpen(v => !v)}
              className="bg-[#1a1235] border border-white/10 hover:bg-[#221844] hover:border-purple-500/40 rounded-lg px-4 py-3 flex items-center gap-2 w-[200px] transition-all"
            >
              <span className="text-purple-400 flex-shrink-0">{currentSortSymbol}</span>
              <span className="text-[13px] font-bold text-white truncate flex-grow">{currentSortLabel}</span>
              <span className={`text-gray-400 flex-shrink-0 text-xs transition-transform ${isSortOpen ? 'rotate-180' : ''}`}>▼</span>
            </button>
            {isSortOpen && (
              <div className="absolute top-[calc(100%+6px)] right-0 w-[220px] bg-[#1a1235] border border-purple-500/20 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden z-50 animate-fadeInUp">
                {SORT_OPTIONS.map((opt, i) => {
                  const isActive = sortOrder === opt.value;
                  return (
                    <div
                      key={opt.value}
                      onClick={() => { setSortOrder(opt.value); setIsSortOpen(false); }}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${i > 0 ? 'border-t border-white/5' : ''} ${isActive ? 'bg-purple-900/30 text-purple-300' : 'text-gray-300 hover:bg-white/5 hover:text-white'}`}
                    >
                      <span className={`text-sm ${isActive ? 'text-purple-400' : 'text-gray-500'}`}>{opt.symbol}</span>
                      <span className="text-[13px] font-bold">{opt.label}</span>
                      {isActive && <span className="text-purple-400 ml-auto font-bold">✓</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Active filter tags ── */}
        {activeFilterTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">Đang lọc:</span>
            {activeFilterTags.map((tag, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 bg-purple-900/40 border border-purple-500/30 text-purple-200 text-[12px] font-bold px-3 py-1 rounded-full hover:border-purple-500/60 transition-colors"
              >
                {tag.label}
                <button onClick={tag.onRemove} className="text-purple-400 hover:text-white transition-colors font-bold">
                  ✕
                </button>
              </span>
            ))}
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-red-400 hover:text-red-300 transition-colors px-2 py-1 rounded-full hover:bg-red-500/10"
            >
              Xóa tất cả
            </button>
          </div>
        )}

        <div className="flex gap-6 items-start">

          {/* ── Sidebar ── */}
          {isSidebarOpen && (
            <aside className="hidden lg:flex flex-col w-[260px] flex-shrink-0 gap-3 sticky top-[90px]">

              {/* Weapon type */}
              <div className="bg-[#1a1235] rounded-xl border border-white/5 overflow-hidden">
                <button
                  onClick={() => setIsWeaponOpen(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-[11px] font-black tracking-[0.15em] uppercase text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <span>Loại vũ khí</span>
                  <span className={`text-xs transition-transform ${isWeaponOpen ? 'rotate-180' : ''}`}>▼</span>
                </button>
                {isWeaponOpen && (
                  <div className="px-2 pb-2 space-y-0.5">
                    {WEAPON_CATEGORIES.map(cat => {
                      const count = categoryCountMap[cat.name] || 0;
                      const isActive = activeWeaponCategory === cat.name;
                      const selected = cat.items.filter(i => selectedSubWeapons.includes(i));
                      return (
                        <div key={cat.name}>
                          <button
                            onClick={() => setActiveWeaponCategory(isActive ? null : cat.name)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[11px] font-black tracking-widest uppercase transition-colors ${isActive ? 'bg-purple-900/40 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
                          >
                            <div className="flex items-center gap-2">
                              <span>{cat.name}</span>
                              {selected.length > 0 && (
                                <span className="text-[10px] bg-purple-600 text-white px-1.5 py-0.5 rounded-full font-black">{selected.length}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-gray-600 font-bold">{count}</span>
                              <span className={`text-[10px] transition-transform ${isActive ? 'rotate-180 text-purple-400' : 'text-gray-600'}`}>▼</span>
                            </div>
                          </button>
                          {isActive && cat.items.length > 0 && (
                            <div className="ml-2 mt-1 mb-1 bg-[#130d26] rounded-lg border border-white/5 overflow-hidden">
                              <button
                                onClick={() => handleSelectAllInCategory(cat.items)}
                                className="w-full flex items-center justify-between px-3 py-2 border-b border-white/5 hover:bg-white/5 transition-colors"
                              >
                                <span className="text-[11px] font-black text-[#00e5ff] uppercase tracking-wider">Chọn tất cả</span>
                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors text-[10px] font-black ${cat.items.every(i => selectedSubWeapons.includes(i)) ? 'border-[#00e5ff] bg-[#00e5ff]/20 text-[#00e5ff]' : 'border-gray-600'}`}>
                                  {cat.items.every(i => selectedSubWeapons.includes(i)) && '✓'}
                                </div>
                              </button>
                              <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
                                {cat.items.map(item => {
                                  const isChecked = selectedSubWeapons.includes(item);
                                  return (
                                    <div
                                      key={item}
                                      onClick={() => toggleSubWeapon(item)}
                                      className={`flex items-center justify-between px-3 py-2 cursor-pointer transition-colors hover:bg-white/5 ${isChecked ? 'text-white' : 'text-gray-400'}`}
                                    >
                                      <span className="text-[12px] font-semibold">{item}</span>
                                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0 text-[9px] font-black ${isChecked ? 'border-purple-500 bg-purple-600 text-white' : 'border-gray-600'}`}>
                                        {isChecked && '✓'}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Special type */}
              <div className="bg-[#1a1235] rounded-xl border border-white/5 overflow-hidden">
                <button
                  onClick={() => setIsTypeOpen(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-[11px] font-black tracking-[0.15em] uppercase text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <span>Phân loại</span>
                  <span className={`text-xs transition-transform ${isTypeOpen ? 'rotate-180' : ''}`}>▼</span>
                </button>
                {isTypeOpen && (
                  <div className="px-3 pb-3 space-y-1.5">
                    {SPECIAL_TYPES.map(typeObj => {
                      const isChecked = selectedSpecialTypes.includes(typeObj.value);
                      return (
                        <div
                          key={typeObj.value}
                          onClick={() => toggleSpecialType(typeObj.value)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all border ${isChecked ? 'border-opacity-50 bg-opacity-10' : 'border-transparent hover:bg-white/5'}`}
                          style={isChecked ? { borderColor: typeObj.color, backgroundColor: typeObj.bg } : {}}
                        >
                          <div
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all text-[11px] font-black`}
                            style={isChecked ? { borderColor: typeObj.color, backgroundColor: typeObj.bg, color: typeObj.color } : { borderColor: '#4a3a77' }}
                          >
                            {isChecked && '✓'}
                          </div>
                          <span className="text-[13px] font-bold" style={{ color: isChecked ? typeObj.color : '#9ca3af' }}>{typeObj.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Exterior */}
              <div className="bg-[#1a1235] rounded-xl border border-white/5 overflow-hidden">
                <button
                  onClick={() => setIsExteriorOpen(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-[11px] font-black tracking-[0.15em] uppercase text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <span>Ngoại thất</span>
                  <span className={`text-xs transition-transform ${isExteriorOpen ? 'rotate-180' : ''}`}>▼</span>
                </button>
                {isExteriorOpen && (
                  <div className="px-3 pb-3 space-y-1">
                    {EXTERIORS.map(ext => {
                      const isChecked = selectedExteriors.includes(ext.label);
                      return (
                        <div
                          key={ext.label}
                          onClick={() => toggleExterior(ext.label)}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all ${isChecked ? 'bg-white/5' : 'hover:bg-white/5'}`}
                        >
                          <div
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all text-[11px] font-black`}
                            style={isChecked ? { borderColor: ext.color, backgroundColor: `${ext.color}22`, color: ext.color } : { borderColor: '#4a3a77' }}
                          >
                            {isChecked && '✓'}
                          </div>
                          <span className="text-[13px] font-semibold text-gray-300 flex-grow">{ext.label}</span>
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded font-mono" style={{ color: ext.color, backgroundColor: `${ext.color}18` }}>{ext.abbr}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Price */}
              <div className="bg-[#1a1235] rounded-xl border border-white/5 overflow-hidden">
                <button
                  onClick={() => setIsPriceOpen(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-[11px] font-black tracking-[0.15em] uppercase text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <span>Giá (USD)</span>
                  <span className={`text-xs transition-transform ${isPriceOpen ? 'rotate-180' : ''}`}>▼</span>
                </button>
                {isPriceOpen && (
                  <div className="px-3 pb-3 space-y-3">
                    {/* Quick price buttons */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {QUICK_PRICES.map(qp => {
                        const isActive = minPrice === (qp.min === 0 ? '' : qp.min) && maxPrice === (qp.max === 99999 ? '' : qp.max);
                        return (
                          <button
                            key={qp.label}
                            onClick={() => applyQuickPrice(qp.min, qp.max)}
                            className={`px-2 py-2 text-[11px] font-bold rounded-lg border transition-all ${isActive ? 'bg-purple-700/40 border-purple-500/60 text-purple-200' : 'bg-[#130d26] border-white/5 text-gray-400 hover:border-purple-500/30 hover:text-white'}`}
                          >
                            {qp.label}
                          </button>
                        );
                      })}
                    </div>
                    {/* Manual input */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 text-[13px] font-bold">$</span>
                        <input
                          type="number" min="0" placeholder="Min"
                          value={minPrice}
                          onKeyDown={e => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                          onChange={e => { const v = e.target.value; setMinPrice(v === '' ? '' : Number(v) >= 0 ? Number(v) : minPrice); }}
                          className="w-full bg-[#130d26] border border-white/10 rounded-lg py-2 pl-6 pr-2 text-[13px] font-bold text-white focus:outline-none focus:border-purple-500/60 transition-colors"
                        />
                      </div>
                      <span className="text-gray-600 font-bold text-lg">–</span>
                      <div className="relative flex-1">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 text-[13px] font-bold">$</span>
                        <input
                          type="number" min="0" placeholder="Max"
                          value={maxPrice}
                          onKeyDown={e => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                          onChange={e => { const v = e.target.value; setMaxPrice(v === '' ? '' : Number(v) >= 0 ? Number(v) : maxPrice); }}
                          className="w-full bg-[#130d26] border border-white/10 rounded-lg py-2 pl-6 pr-2 text-[13px] font-bold text-white focus:outline-none focus:border-purple-500/60 transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Clear all */}
              {activeFilterTags.length > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10 hover:border-red-500/40 transition-all text-[12px] font-bold uppercase tracking-wider"
                >
                  Xóa tất cả bộ lọc
                </button>
              )}
            </aside>
          )}

          {/* ── Main grid ── */}
          <div className="flex-grow flex flex-col gap-4 min-w-0">

            {/* Category tab bar */}
            <div className="flex items-center gap-1 flex-wrap">
              {WEAPON_CATEGORIES.map(category => (
                <div
                  key={category.name}
                  className="relative flex-shrink-0"
                  onMouseEnter={() => setActiveCategory(category.name)}
                  onMouseLeave={() => setActiveCategory(null)}
                >
                  <button className={`flex items-center gap-1.5 px-3 py-2.5 text-[12px] xl:text-[13px] font-bold text-gray-300 uppercase tracking-widest transition-colors rounded-t-lg
                    ${activeCategory === category.name ? 'bg-[#150e2a] text-white border-x border-t border-purple-500/20 shadow-[0_-5px_20px_rgba(0,0,0,0.5)]' : 'hover:text-white hover:bg-white/5 rounded-b-lg'}`}
                  >
                    {category.name}
                    <span className={`text-[10px] transition-transform ${activeCategory === category.name ? 'rotate-180 text-purple-400' : 'text-gray-500'}`}>▼</span>
                  </button>

                  {activeCategory === category.name && category.items.length > 0 && (
                    <div className="absolute top-full left-0 mt-1 w-[240px] bg-[#1a1235] border border-purple-500/20 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden z-50 animate-fadeInUp">
                      <div
                        onClick={() => handleSelectAllInCategory(category.items)}
                        className="flex items-center justify-between px-4 py-3 border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors"
                      >
                        <span className="text-[12px] font-black text-[#00e5ff] uppercase tracking-wider">Chọn tất cả ({category.items.length})</span>
                        <div className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] font-black ${category.items.every(i => selectedSubWeapons.includes(i)) ? 'border-[#00e5ff] bg-[#00e5ff]/20 text-[#00e5ff]' : 'border-gray-600'}`}>
                          {category.items.every(i => selectedSubWeapons.includes(i)) && '✓'}
                        </div>
                      </div>
                      <div className="max-h-[300px] overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
                        {category.items.map(item => {
                          const isChecked = selectedSubWeapons.includes(item);
                          return (
                            <div
                              key={item}
                              onClick={() => toggleSubWeapon(item)}
                              className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${isChecked ? 'bg-purple-900/30 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
                            >
                              <span className="text-[13px] font-semibold">{item}</span>
                              <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 text-[9px] font-black ${isChecked ? 'border-purple-500 bg-purple-600 text-white' : 'border-gray-600'}`}>
                                {isChecked && '✓'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Result count */}
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">
                <span className="text-white font-black text-[14px]">{filteredAndSortedSkins.length}</span> món đồ
              </p>
            </div>

            {/* Item grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {currentSkins.length > 0 ? (
                currentSkins.map((skin, index) => (
                  <div
                    key={`${skin.id}-${skin.wearTier || 'static'}-${index}`}
                    onClick={() => handleCardClick(skin)}
                    className="group relative bg-[#1c1236] rounded-xl border border-transparent hover:border-purple-500/30 hover:bg-[#231744] card-hover-glow transition-all duration-300 p-4 cursor-pointer flex flex-col overflow-hidden"
                  >
                    {/* Badges */}
                    <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1">
                      {skin.isStatTrak && (
                        <span className="bg-[#cf6a32]/20 border border-[#cf6a32]/50 text-[#cf6a32] text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded">ST™</span>
                      )}
                      {skin.isSouvenir && (
                        <span className="bg-[#ffd700]/20 border border-[#ffd700]/50 text-[#ffd700] text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded">SV</span>
                      )}
                    </div>

                    {/* Background logo */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                      <svg viewBox="0 0 200 200" className="w-44 h-44 text-purple-500 opacity-[0.04] group-hover:opacity-[0.08] transition-opacity duration-500" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M20 170 L100 30 L180 170 M60 170 L100 100 L140 170" strokeLinejoin="round" strokeLinecap="round" />
                      </svg>
                    </div>

                    {/* Image */}
                    <div className="h-28 w-full flex items-center justify-center mb-3 z-10 relative">
                      <div className="absolute inset-0 bg-[#00e5ff]/0 blur-2xl rounded-full group-hover:bg-[#00e5ff]/8 transition-all duration-500" />
                      <img
                        src={skin.imageUrl}
                        alt={skin.name}
                        className="max-h-full max-w-full object-contain drop-shadow-xl group-hover:scale-110 transition-transform duration-400 relative z-10"
                      />
                    </div>

                    {/* Info */}
                    <div className="flex flex-col flex-grow z-10">
                      <h3 className="text-[13px] font-bold text-white mb-1 line-clamp-2 leading-tight">{skin.name}</h3>
                      <p className={`text-[10px] font-bold tracking-wider uppercase mb-3 ${skin.isStatTrak ? 'text-[#cf6a32]' : skin.isSouvenir ? 'text-[#ffd700]' : 'text-[#00e5ff]'}`}>
                        {skin.wearTier || skin.weaponType || 'Standard'}
                      </p>
                      <div className="mt-auto">
                        <p className="text-[9px] text-gray-600 font-bold uppercase mb-0.5">{skin.stock} đang bán từ</p>
                        <p className="text-[22px] font-black text-[#00e5ff] tracking-tight">${skin.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                        {skin.cheapestSellerName && (
                          <div className="flex items-center gap-1 mt-1.5">
                            <img src={skin.cheapestSellerAvatar || ''} className="w-4 h-4 rounded-full border border-white/10 object-cover flex-shrink-0" alt="" onError={e => (e.currentTarget.style.display = 'none')} />
                            <span className="text-[10px] font-bold text-gray-500 truncate">{skin.cheapestSellerName}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Hover CTA */}
                    <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-20">
                      <button
                        onClick={e => { e.stopPropagation(); handleCardClick(skin); }}
                        className="w-full h-9 bg-purple-700 hover:bg-purple-600 rounded-lg flex items-center justify-center text-white text-[11px] font-black uppercase tracking-wider transition-colors shadow-lg"
                      >
                        Xem {skin.stock} offer
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-full py-24 text-center">
                  <div className="text-5xl mb-4">🔍</div>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-sm">Không tìm thấy món đồ nào.</p>
                  <button onClick={clearAllFilters} className="mt-4 text-purple-400 hover:text-purple-300 text-sm font-bold underline transition-colors">
                    Xóa bộ lọc?
                  </button>
                </div>
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center mt-8">
                <ConfigProvider
                  theme={{
                    algorithm: theme.darkAlgorithm,
                    token: { colorPrimary: '#a855f7', colorBgContainer: '#1a1235' },
                  }}
                >
                  <Pagination
                    current={currentPage}
                    total={filteredAndSortedSkins.length}
                    pageSize={ITEMS_PER_PAGE}
                    onChange={handlePageChange}
                    showSizeChanger={false}
                    showQuickJumper
                    showLessItems
                  />
                </ConfigProvider>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BuyPage;