import { API_BASE } from '../config/api';
// src/pages/BuyPage.tsx
import React, { useState, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';
import { Search, ChevronDown, ChevronUp, Check, SlidersHorizontal } from 'lucide-react';
import { Pagination, ConfigProvider, theme } from 'antd';

const WEAPON_CATEGORIES = [
  { name: 'KNIFE', items: ['Karambit', 'Butterfly Knife', 'M9 Bayonet', 'Skeleton Knife', 'Talon Knife', 'Flip Knife'] },
  { name: 'PISTOL', items: ['CZ75-Auto', 'Desert Eagle', 'Dual Berettas', 'Five-SeveN', 'Glock-18', 'P2000', 'USP-S', 'Tec-9', 'R8 Revolver'] },
  { name: 'RIFLE', items: ['AK-47', 'M4A4', 'M4A1-S',  'FAMAS', 'Galil AR', 'AUG', 'SG 553'] },
  { name: 'SNIPER RIFLE', items: ['AWP', 'SSG 08', 'G3SG1', 'SCAR-20'] },
  { name: 'SMG', items: ['MAC-10', 'MP9', 'MP7', 'UMP-45', 'P90', 'PP-Bizon', 'MP5-SD'] },
  { name: 'SHOTGUN', items: ['MAG-7', 'Nova', 'Sawed-Off', 'XM1014'] },
  { name: 'MACHINE GUN', items: ['M249', 'Negev'] },
  { name: 'GLOVES', items: ['Sport Gloves', 'Specialist Gloves', 'Moto Gloves', 'Hand Wraps'] },
  { name: 'OTHER', items: ['Agent', 'Music Kit', 'Sticker', 'Key', 'Container'] },
];

const SPECIAL_TYPES = [
  { label: 'StatTrak™', value: 'StatTrak' },
  { label: 'Souvenir', value: 'Souvenir' },
  { label: 'Thường (Normal)', value: 'Normal' }
];

const EXTERIORS = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred', 'Not Painted'];
const ITEMS_PER_PAGE = 24;

const BuyPage: React.FC = () => {
  const navigate = useNavigate();
  
  const [marketItems, setMarketItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExteriors, setSelectedExteriors] = useState<string[]>([]);
  const [isExteriorOpen, setIsExteriorOpen] = useState(true);
  const [selectedSpecialTypes, setSelectedSpecialTypes] = useState<string[]>([]);
  const [isTypeOpen, setIsTypeOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [selectedSubWeapons, setSelectedSubWeapons] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [isPriceOpen, setIsPriceOpen] = useState(true);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>('desc'); 
  const [isSortOpen, setIsSortOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  // Tự động quay về trang 1 nếu thay đổi bộ lọc
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedExteriors, selectedSpecialTypes, selectedSubWeapons, minPrice, maxPrice, sortOrder]);

  // [MỚI] Tách hàm tải dữ liệu để dùng chung cho Socket.io
  const fetchMarketData = () => {
    fetch(`${API_BASE}/api/market`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const formattedItems = data.items.map((item: any) => ({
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
            isSouvenir: item.name.toLowerCase().includes('souvenir') || item.name.includes('SO™')
          }));
          setMarketItems(formattedItems);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Lỗi tải Market:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchMarketData();

    // [MỚI] Lắng nghe sự kiện từ Socket.io ở NotificationBell để tự động refresh chợ
    window.addEventListener('refresh-market', fetchMarketData);
    return () => {
      window.removeEventListener('refresh-market', fetchMarketData);
    };
  }, []);

  const toggleExterior = (ext: string) => {
    setSelectedExteriors(prev => prev.includes(ext) ? prev.filter(e => e !== ext) : [...prev, ext]);
  };

  const toggleSpecialType = (typeVal: string) => {
    setSelectedSpecialTypes(prev => prev.includes(typeVal) ? prev.filter(t => t !== typeVal) : [...prev, typeVal]);
  };

  const toggleSubWeapon = (weapon: string) => {
    setSelectedSubWeapons(prev => prev.includes(weapon) ? prev.filter(w => w !== weapon) : [...prev, weapon]);
  };

  const handleSelectAll = (categoryItems: string[]) => {
    const allSelected = categoryItems.every(item => selectedSubWeapons.includes(item));
    if (allSelected) {
      setSelectedSubWeapons(prev => prev.filter(w => !categoryItems.includes(w)));
    } else {
      const newSelection = new Set([...selectedSubWeapons, ...categoryItems]);
      setSelectedSubWeapons(Array.from(newSelection));
    }
  };

  const filteredAndSortedSkins = marketItems.filter(skin => {
    const matchSearch = skin.name.toLowerCase().includes(searchQuery.toLowerCase());
    const skinExt = (skin.wearTier || '').replace('-', ' ').toLowerCase(); 
    const matchExt = selectedExteriors.length === 0 || 
                     (skin.wearTier && selectedExteriors.some(e => e.replace('-', ' ').toLowerCase() === skinExt));
    
    const matchType = selectedSpecialTypes.length === 0 ||
                      (selectedSpecialTypes.includes('StatTrak') && skin.isStatTrak) ||
                      (selectedSpecialTypes.includes('Souvenir') && skin.isSouvenir) ||
                      (selectedSpecialTypes.includes('Normal') && !skin.isStatTrak && !skin.isSouvenir);

    const matchSubWeapon = selectedSubWeapons.length === 0 || 
                           selectedSubWeapons.some(w => {
                             if (w === 'StatTrak') return skin.isStatTrak;
                             if (w === 'Souvenir') return skin.isSouvenir;
                             return skin.name.toLowerCase().includes(w.toLowerCase()) || 
                              (skin.weaponType && skin.weaponType.toLowerCase() === w.toLowerCase());
                           });
    const isAboveMin = minPrice === '' || skin.price >= Number(minPrice);
    const isBelowMax = maxPrice === '' || skin.price <= Number(maxPrice);
    const matchPrice = isAboveMin && isBelowMax;

    return matchSearch && matchExt && matchType && matchSubWeapon && matchPrice;
  }).sort((a, b) => {
    if (sortOrder === 'asc') return a.price - b.price;
    if (sortOrder === 'desc') return b.price - a.price;
    return 0;
  });

  // TÍNH TOÁN PHÂN TRANG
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

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-purple-400 animate-pulse">Đang tải chợ...</p>
      </div>
    );
  }

  const handleCardClick = (skin: any) => {
    const wearParam = skin.wearTier || 'null';
    navigate(`/item/${skin.id}/${wearParam}`);
  };

  return (
    <div className="min-h-screen bg-[#130d26] text-white font-sans flex flex-col items-center pb-12">
      <div className="max-w-[1440px] w-full px-8 py-8 flex gap-8 items-start">
        
        <aside className="w-[260px] flex-shrink-0 space-y-4 sticky top-[100px] z-10">
          <div className="bg-[#1a1235] rounded-lg border border-white/5 overflow-hidden shadow-lg">
            <button 
              onClick={() => setIsTypeOpen(!isTypeOpen)}
              className="w-full flex items-center justify-between p-4 text-[13px] font-bold tracking-widest uppercase text-gray-300 hover:bg-white/5 transition-colors"
            >
              PHÂN LOẠI
              {isTypeOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {isTypeOpen && (
              <div className="p-4 pt-0 space-y-3">
                {SPECIAL_TYPES.map((typeObj) => {
                  const isChecked = selectedSpecialTypes.includes(typeObj.value);
                  return (
                    <div key={typeObj.value} onClick={() => toggleSpecialType(typeObj.value)} className="flex items-center gap-3 cursor-pointer group">
                      <div className={`w-[22px] h-[22px] rounded-md border flex items-center justify-center transition-colors ${isChecked ? 'bg-[#6b21a8] border-[#6b21a8]' : 'bg-transparent border-[#4a3a77] group-hover:border-[#6b21a8]'}`}>
                        {isChecked && <Check size={14} strokeWidth={4} className="text-white" />}
                      </div>
                      <span className={`text-[15px] font-medium transition-colors ${isChecked ? 'text-purple-300' : 'text-gray-300 group-hover:text-white'}`}>{typeObj.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#1a1235] rounded-lg border border-white/5 overflow-hidden shadow-lg">
            <button 
              onClick={() => setIsExteriorOpen(!isExteriorOpen)}
              className="w-full flex items-center justify-between p-4 text-[13px] font-bold tracking-widest uppercase text-gray-300 hover:bg-white/5 transition-colors"
            >
              NGOẠI THẤT
              {isExteriorOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {isExteriorOpen && (
              <div className="p-4 pt-0 space-y-3">
                {EXTERIORS.map((ext) => {
                  const isChecked = selectedExteriors.includes(ext);
                  return (
                    <div key={ext} onClick={() => toggleExterior(ext)} className="flex items-center gap-3 cursor-pointer group">
                      <div className={`w-[22px] h-[22px] rounded-md border flex items-center justify-center transition-colors ${isChecked ? 'bg-[#6b21a8] border-[#6b21a8]' : 'bg-transparent border-[#4a3a77] group-hover:border-[#6b21a8]'}`}>
                        {isChecked && <Check size={14} strokeWidth={4} className="text-white" />}
                      </div>
                      <span className={`text-[15px] font-medium transition-colors ${isChecked ? 'text-purple-300' : 'text-gray-300 group-hover:text-white'}`}>{ext}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#1a1235] rounded-lg border border-white/5 overflow-hidden shadow-lg">
            <button 
              onClick={() => setIsPriceOpen(!isPriceOpen)}
              className="w-full flex items-center justify-between p-4 text-[13px] font-bold tracking-widest uppercase text-gray-300 hover:bg-white/5 transition-colors"
            >
              GIÁ
              {isPriceOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {isPriceOpen && (
              <div className="p-4 pt-0 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">$</span>
                    <input 
                        type="number" 
                        min="0.01"
                        placeholder="Min" 
                        value={minPrice} 
                        onKeyDown={(e) => {
                          // Chặn gõ dấu trừ và chữ e
                          if (e.key === '-' || e.key === 'e') e.preventDefault();
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') setMinPrice(''); // Cho phép xóa rỗng
                          else if (Number(val) > 0) setMinPrice(Number(val)); // Chỉ nhận số lớn hơn 0
                        }}
                        className="w-full bg-[#130d26] border border-white/5 rounded-md py-2.5 pl-7 pr-3 text-sm font-bold text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                      />
                  </div>
                  <span className="text-gray-500 font-bold">-</span>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">$</span>
                    <input 
                      type="number" 
                        min="0.01"
                        placeholder="Max" 
                        value={maxPrice} 
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e') e.preventDefault();
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') setMaxPrice('');
                          else if (Number(val) > 0) setMaxPrice(Number(val));
                        }}
                        className="w-full bg-[#130d26] border border-white/5 rounded-md py-2.5 pl-7 pr-3 text-sm font-bold text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                      />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        <div className="flex-grow flex flex-col gap-5 min-w-0">
          
          <div className="flex items-center gap-1 lg:gap-3 px-1 py-1 z-50 w-full whitespace-nowrap overflow-visible">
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
                  {category.name} <ChevronDown size={14} className={activeCategory === category.name ? 'text-purple-400' : 'text-gray-500'} />
                </button>

                {activeCategory === category.name && category.items.length > 0 && (
                  <div className="absolute top-full left-0 w-[260px] bg-[#150e2a] border border-purple-500/20 border-t-0 rounded-b-lg shadow-[0_20px_40px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    <div 
                      onClick={() => handleSelectAll(category.items)}
                      className="flex items-center justify-between p-3.5 border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors"
                    >
                      <span className="text-[#00e5ff] font-bold text-[14px]">Chọn tất cả</span>
                      <div className={`w-[20px] h-[20px] rounded border flex items-center justify-center transition-colors 
                        ${category.items.every(i => selectedSubWeapons.includes(i)) ? 'bg-transparent border-[#00e5ff]' : 'border-gray-600'}`}>
                        {category.items.every(i => selectedSubWeapons.includes(i)) && <Check size={12} strokeWidth={3} className="text-[#00e5ff]" />}
                      </div>
                    </div>
                    <div className="max-h-[350px] overflow-y-auto scrollbar-thin scrollbar-thumb-purple-500/20 p-2 space-y-1">
                      {category.items.map(item => {
                        const isChecked = selectedSubWeapons.includes(item);
                        return (
                          <div 
                            key={item} 
                            onClick={() => toggleSubWeapon(item)}
                            className="flex items-center justify-between p-2 rounded-md hover:bg-white/5 cursor-pointer group transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-white font-bold text-[13px]">{item}</span>
                            </div>
                            <div className={`w-[20px] h-[20px] rounded border flex items-center justify-center transition-colors 
                              ${isChecked ? 'bg-transparent border-[#a175ff]' : 'border-gray-600 group-hover:border-[#a175ff]'}`}>
                              {isChecked && <Check size={12} strokeWidth={3} className="text-[#a175ff]" />}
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

          <div className="flex flex-col sm:flex-row items-center gap-4 mt-2 z-40 relative">
            <div className="flex-grow bg-[#1a1235] border border-white/5 rounded-lg flex items-center px-4 py-3.5 focus-within:border-purple-500/50 transition-colors shadow-inner w-full">
              <Search size={20} className="text-gray-400 mr-3" />
              <input 
                type="text" 
                placeholder="Tìm kiếm skin, agent, hòm..." 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
                className="bg-transparent border-none outline-none text-[15px] font-medium text-white w-full placeholder:text-gray-500" 
              />
            </div>
            
            <div className="relative flex-shrink-0 w-full sm:w-auto">
              <button 
                onClick={() => setIsSortOpen(!isSortOpen)}
                className="bg-[#1a1235] border border-white/5 hover:bg-[#221844] rounded-lg px-5 py-3.5 flex items-center justify-between w-full sm:w-[220px] transition-colors shadow-inner"
              >
                <div className="flex items-center gap-2 text-[15px] font-bold text-white">
                  <SlidersHorizontal size={18} className="text-gray-400" /> 
                  <span className="truncate">
                    {sortOrder === 'asc' ? 'Thấp đến Cao' : sortOrder === 'desc' ? 'Cao đến Thấp' : 'Giá'}
                  </span>
                </div>
                {isSortOpen ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
              </button>

              {isSortOpen && (
                <div className="absolute top-[calc(100%+8px)] right-0 w-full sm:w-[220px] bg-[#1a1235] border border-purple-500/20 rounded-lg shadow-[0_20px_40px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50">
                  <div 
                    onClick={() => { setSortOrder('asc'); setIsSortOpen(false); }}
                    className={`px-4 py-3.5 text-[14px] font-bold cursor-pointer transition-colors hover:bg-white/5
                      ${sortOrder === 'asc' ? 'text-[#00e5ff] bg-white/5' : 'text-gray-300'}`}
                  >
                    Giá: Thấp đến Cao
                  </div>
                  <div 
                    onClick={() => { setSortOrder('desc'); setIsSortOpen(false); }}
                    className={`px-4 py-3.5 text-[14px] font-bold cursor-pointer transition-colors border-t border-white/5 hover:bg-white/5
                      ${sortOrder === 'desc' ? 'text-[#00e5ff] bg-white/5' : 'text-gray-300'}`}
                  >
                    Giá: Cao đến Thấp
                  </div>
                  {sortOrder && (
                    <div 
                      onClick={() => { setSortOrder(null); setIsSortOpen(false); }}
                      className="px-4 py-3.5 text-[14px] font-bold text-red-400 hover:bg-red-500/10 cursor-pointer transition-colors border-t border-white/5"
                    >
                      Bỏ sắp xếp
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mt-2">
            Hiển thị {filteredAndSortedSkins.length} món đồ
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-2">
            {currentSkins.length > 0 ? (
              currentSkins.map((skin, index) => (
                <div 
                  key={`${skin.id}-${skin.wearTier || 'static'}-${index}`} 
                  onClick={() => handleCardClick(skin)} 
                  className="group relative bg-[#1c1236] rounded-xl border border-transparent hover:border-purple-500/30 hover:bg-[#231744] hover:shadow-[0_0_20px_rgba(107,33,168,0.2)] transition-all duration-300 p-5 cursor-pointer flex flex-col h-[380px] overflow-hidden"
                >
                  <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-1">
                    {skin.isStatTrak && (
                      <span className="bg-[#cf6a32]/20 border border-[#cf6a32]/50 text-[#cf6a32] text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded shadow">
                        StatTrak™
                      </span>
                    )}
                    {skin.isSouvenir && (
                      <span className="bg-[#ffd700]/20 border border-[#ffd700]/50 text-[#ffd700] text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded shadow">
                        Souvenir
                      </span>
                    )}
                  </div>
                  
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
                    <svg viewBox="0 0 200 200" className="w-56 h-56 text-red-500 opacity-[0.15] group-hover:opacity-30 transition-opacity duration-500" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M20 170 L100 30 L180 170 M60 170 L100 100 L140 170" strokeLinejoin="round" strokeLinecap="round" />
                    </svg>
                  </div>

                  <div className="h-32 w-full flex items-center justify-center mb-6 z-10 mt-2 relative">
                     <div className="absolute inset-0 bg-[#00e5ff]/0 blur-2xl rounded-full group-hover:bg-[#00e5ff]/10 transition-all duration-500"></div>
                    <img src={skin.imageUrl} alt={skin.name} className="max-h-full max-w-full object-contain drop-shadow-2xl group-hover:scale-110 transition-transform duration-500 relative z-20" />
                  </div>
                  
                  <div className="flex flex-col flex-grow z-10">
                    <h3 className="text-lg font-bold text-white mb-2 truncate uppercase tracking-tight">{skin.name}</h3>
                    <p className={`text-[11px] font-bold tracking-widest uppercase mb-4 ${
                      skin.isStatTrak ? 'text-[#cf6a32]' : skin.isSouvenir ? 'text-[#ffd700]' : 'text-[#00e5ff]'
                    }`}>
                      {skin.isStatTrak ? 'STATTRAK™ • ' : skin.isSouvenir ? 'SOUVENIR • ' : ''}
                      {skin.wearTier ? skin.wearTier : (skin.weaponType || 'Standard Item')}
                    </p>

                    <div className="mt-auto">
                      <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">{skin.stock} ĐANG BÁN TỪ</p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-3xl font-bold text-[#00e5ff]">${skin.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                        {skin.cheapestSellerName && (
                          <div className="flex items-center gap-1.5 bg-black/40 border border-white/5 px-2.5 py-1 rounded-md max-w-[120px]" title={`Người bán rẻ nhất: ${skin.cheapestSellerName}`}>
                            <img src={skin.cheapestSellerAvatar || 'https://via.placeholder.com/20'} className="w-4 h-4 rounded-full border border-white/10 shrink-0 object-cover" alt="" />
                            <span className="text-[10px] font-black uppercase tracking-wider text-gray-300 truncate">{skin.cheapestSellerName}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="absolute bottom-5 left-5 right-5 flex gap-2 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-20">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleCardClick(skin); }} 
                      className="w-full h-10 bg-[#6b21a8] hover:bg-[#7e22ce] rounded-md flex items-center justify-center text-white font-bold transition-colors shadow-lg uppercase text-sm tracking-widest"
                    >
                      Xem {skin.stock} đang bán
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-20 text-center text-gray-500 font-bold uppercase tracking-widest">
                Không tìm thấy món đồ nào phù hợp.
              </div>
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
  );
};

export default BuyPage;