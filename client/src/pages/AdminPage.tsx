import { API_BASE } from '../config/api';
// src/pages/AdminPage.tsx
import React, { useState, useEffect } from 'react';

import { 
  Lock, CheckCircle,ExternalLink, Users, Gift, 
  DollarSign, Plus, Trash2, History, X, Settings, Landmark, 
  ShoppingBag, Megaphone, ShieldAlert, Filter, Mail, ShieldCheck,
  ChevronLeft, ChevronRight, LayoutDashboard, ArrowUpRight, ArrowDownRight, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// Initialize socket
const socket = io(`${API_BASE}`, { withCredentials: true });

type AdminTab = 'dashboard' | 'deposits' | 'withdrawals' | 'kyc' | 'bot_trades' | 'p2p_disputes' | 'users' | 'market' | 'giftcodes' | 'broadcast' | 'settings';

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Data states
  const [dashboardStats, setDashboardStats] = useState<any>(null);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [marketItems, setMarketItems] = useState<any[]>([]);
  const [giftcodes, setGiftcodes] = useState<any[]>([]);
  const [kycRequests, setKycRequests] = useState<any[]>([]); 
  const [botTrades, setBotTrades] = useState<any[]>([]);
  const [p2pDisputes, setP2pDisputes] = useState<any[]>([]);
  
  // Pagination states
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [marketPage, setMarketPage] = useState(1);
  const [marketTotalPages, setMarketTotalPages] = useState(1);

  // Filter & UI states
  const [marketMin, setMarketMin] = useState('');
  const [marketMax, setMarketMax] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('1');
  const [exchangeRate, setExchangeRate] = useState<number | string>(25500);

  // User History Modal
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedUserHistory, setSelectedUserHistory] = useState<any[]>([]);
  const [selectedUsername, setSelectedUsername] = useState('');

  // Fetch data
  const fetchAllData = () => {
    if (!isAdmin) return;
    const apiBase = `${API_BASE}/api/admin`;
    
    if (activeTab === 'dashboard') {
        fetch(`${apiBase}/dashboard-stats`, { credentials: 'include' })
            .then(r => r.json())
            .then(d => { if (d.success) setDashboardStats(d.stats); });
    }
    if (activeTab === 'deposits') fetch(`${apiBase}/deposits`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setDeposits(d.deposits));
    if (activeTab === 'withdrawals') fetch(`${apiBase}/withdrawals`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setWithdrawals(d.withdrawals));
    if (activeTab === 'users') {
        fetch(`${apiBase}/users?page=${userPage}&limit=50`, { credentials: 'include' })
            .then(r => r.json())
            .then(d => {
                if(d.success) {
                    setUsers(d.users);
                    setUserTotalPages(d.pagination.totalPages);
                }
            });
    }
    if (activeTab === 'market') {
        let url = `${apiBase}/market-items?page=${marketPage}&limit=20`;
        if (marketMin) url += `&minPrice=${marketMin}`;
        if (marketMax) url += `&maxPrice=${marketMax}`;
        fetch(url, { credentials: 'include' })
            .then(r => r.json())
            .then(d => {
                if(d.success) {
                    setMarketItems(d.items);
                    setMarketTotalPages(d.pagination.totalPages);
                }
            });
    }
    if (activeTab === 'giftcodes') fetch(`${apiBase}/giftcodes`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setGiftcodes(d.codes));
    if (activeTab === 'kyc') fetch(`${apiBase}/kyc`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setKycRequests(d.requests));
    if (activeTab === 'bot_trades') fetch(`${apiBase}/bot-trades`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setBotTrades(d.botTrades));
    if (activeTab === 'p2p_disputes') fetch(`${apiBase}/p2p-disputes`, { credentials: 'include' }).then(r => r.json()).then(d => d.success && setP2pDisputes(d.disputes));
  };

  const fetchExchangeRate = () => {
    fetch(`${API_BASE}/api/settings/exchange-rate`).then(r => r.json()).then(data => { if(data.success) setExchangeRate(data.rate); });
  };

  // Auth check
  useEffect(() => {
    fetch(`${API_BASE}/api/admin/check`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setIsAdmin(data.isAdmin);
        setLoading(false);
      });
  }, []);

  // Fetch on tab change OR page change
  useEffect(() => {
    if (isAdmin) {
      fetchAllData();
      fetchExchangeRate();
    }
  }, [isAdmin, activeTab, userPage, marketPage, marketMin, marketMax]);

  // Real-time sockets
  useEffect(() => {
    if (isAdmin) {
      socket.on('new_deposit_request', () => {
        toast('New Deposit Pending!', { icon: '💰', style: { background: '#1a1235', color: '#fff' } });
        fetchAllData(); 
      });
      socket.on('new_withdraw_request', () => {
        toast('New Withdrawal Request!', { icon: '💸', style: { background: '#1a1235', color: '#fff' } });
        fetchAllData();
      });
      socket.on('new_market_item', (data) => {
        toast(`New Skin Listed: ${data.itemName}`, { icon: '🔫', style: { background: '#1a1235', color: '#fff' } });
        fetchAllData();
      });
      socket.on('new_kyc_request', () => {
        toast('New KYC Submission!', { icon: '🆔', style: { background: '#1a1235', color: '#fff' } });
        fetchAllData();
      });
      socket.on('new_bot_trade_request', () => {
        toast('New Bot Trade Pending!', { icon: '🤖', style: { background: '#1a1235', color: '#fff' } });
        fetchAllData();
      });
    }
    return () => {
      socket.off('new_deposit_request');
      socket.off('new_withdraw_request');
      socket.off('new_market_item');
      socket.off('new_kyc_request');
      socket.off('new_bot_trade_request');
    };
  }, [isAdmin, activeTab]);

  const blockBadKeys = (e: React.KeyboardEvent) => {
    if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
  };

  const validatePositive = (val: string, setter: (v: string) => void) => {
    if (val === '') { setter(''); return; }
    if (Number(val) > 0) setter(val);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ password })
    }).then(res => res.json()).then(data => {
      if (data.success) { setIsAdmin(true); fetchAllData(); } else toast.error('Access Denied!');
    });
  };

  // Actions
  const handleActionDeposit = (id: number, action: 'approve' | 'reject') => {
    fetch(`${API_BASE}/api/admin/deposits/${id}/${action}`, { method: 'POST', credentials: 'include' }).then(res => res.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };
  
  const handleActionWithdraw = (id: number, action: 'approve' | 'reject') => {
    fetch(`${API_BASE}/api/admin/withdrawals/${id}/${action}`, { method: 'POST', credentials: 'include' }).then(res => res.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };
  
  const handleActionBotTrade = (id: number, action: 'approve' | 'reject') => {
    fetch(`${API_BASE}/api/admin/bot-trades/${id}/${action}`, { method: 'POST', credentials: 'include' }).then(res => res.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };
  
  const handleResolveDispute = (id: number, action: 'refund_buyer' | 'force_payout_seller') => {
    fetch(`${API_BASE}/api/admin/p2p-disputes/${id}/resolve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ action }) })
      .then(res => res.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };
  
  const handleDelistMarket = (id: number) => {
    if (!window.confirm("Remove item from market?")) return;
    fetch(`${API_BASE}/api/admin/market-items/${id}`, { method: 'DELETE', credentials: 'include' }).then(res => res.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };

  const handleKycAction = (id: number, action: 'approve' | 'reject') => {
    if (!window.confirm(`Are you sure you want to ${action.toUpperCase()} this identity document?`)) return;
    fetch(`${API_BASE}/api/admin/kyc/${id}/${action}`, { method: 'POST', credentials: 'include' })
      .then(r => r.json())
      .then(data => {
        toast.success(data.message, { style: { background: '#1a1235', color: '#fff' } });
        fetchAllData();
      });
  };

  const handleCreateCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(newValue) <= 0) return toast.error("Amount must be > 0");
    if (parseInt(newMaxUses) <= 0) return toast.error("Max uses must be > 0");
    fetch(`${API_BASE}/api/admin/giftcodes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ code: newCode, value: parseFloat(newValue), maxUses: parseInt(newMaxUses) || 1 })
    }).then(r => r.json()).then(data => {
      if (data.success) { toast.success("Code Created!"); setNewCode(''); setNewValue(''); setNewMaxUses('1'); fetchAllData(); } else toast.error(data.message);
    });
  };

  const handleDeleteCode = (id: number) => {
    if (!window.confirm("Delete this code?")) return;
    fetch(`${API_BASE}/api/admin/giftcodes/${id}`, { method: 'DELETE', credentials: 'include' }).then(r => r.json()).then(d => { toast.success(d.message); fetchAllData(); });
  };

  const sendBroadcast = async () => {
    if(!broadcastMsg.trim()) return;
    const res = await fetch(`${API_BASE}/api/admin/broadcast`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ message: broadcastMsg })
    });
    if ((await res.json()).success) { toast.success("Broadcast deployed!"); setBroadcastMsg(''); }
  };

  const handleUpdateExchangeRate = (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number(exchangeRate);
    if (!rateNum || rateNum <= 0) return toast.error("Invalid rate!");
    fetch(`${API_BASE}/api/admin/settings/exchange-rate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ rate: rateNum })
    }).then(r => r.json()).then(data => { toast.success(data.message); fetchExchangeRate(); });
  };

  const handleEditBalance = (userId: number, currentUsername: string) => {
    const amountStr = window.prompt(`Modify balance for ${currentUsername}: (Support negative for deduct)`);
    if (!amountStr) return;
    const val = parseFloat(amountStr);
    if (isNaN(val)) return toast.error("Invalid number");
    fetch(`${API_BASE}/api/admin/users/${userId}/balance`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ amount: val })
    }).then(r => r.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };

  const handleToggleBan = (userId: number, currentUsername: string) => {
    if (!window.confirm(`Are you sure you want to change ban status for ${currentUsername}?`)) return;
    fetch(`${API_BASE}/api/admin/users/${userId}/ban`, { method: 'POST', credentials: 'include' })
    .then(r => r.json()).then(data => { toast.success(data.message); fetchAllData(); });
  };

  const handleViewHistory = (userId: number, username: string) => {
    setSelectedUsername(username);
    fetch(`${API_BASE}/api/admin/users/${userId}/history`, { credentials: 'include' })
      .then(r => r.json())
      .then(data => { if (data.success) { setSelectedUserHistory(data.history); setIsHistoryModalOpen(true); } });
  };

  const filteredMarketItems = marketItems;

  if (loading) return <div className="min-h-screen bg-[#130d26] text-white flex items-center justify-center font-black animate-pulse uppercase tracking-[0.2em]">Đang xác thực...</div>;

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="bg-[#1a1235] p-10 rounded-2xl border border-white/10 w-full max-sm text-center shadow-2xl">
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/20"><Lock className="text-red-500" size={36} /></div>
          <h2 className="text-3xl font-[900] uppercase tracking-tighter mb-8 italic">Quyền Admin</h2>
          <input type="password" placeholder="MẬT KHẨU" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-[#130d26] border border-white/10 rounded-xl px-4 py-4 text-center text-white font-black mb-6 outline-none focus:border-purple-500 transition-all" />
          <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 py-4 rounded-xl font-black uppercase tracking-widest transition-all">Đăng nhập</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex">
      
      {/* SIDEBAR */}
      <aside className="w-72 shrink-0 bg-[#0d091d] border-r border-white/5 flex flex-col p-6 overflow-y-auto">
        <div className="mb-10 px-2 flex items-center gap-3">
          <div className="bg-purple-500/20 p-2.5 rounded-xl border border-purple-500/30"><ShieldAlert size={24} className="text-purple-500"/></div>
          <h1 className="text-xl font-[900] uppercase tracking-tighter italic">Trung tâm Điều hành</h1>
        </div>
        <div className="space-y-1.5 flex-1">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Bảng Điều khiển' },
            { id: 'deposits', icon: DollarSign, label: 'Nạp tiền' },
            { id: 'withdrawals', icon: Landmark, label: 'Rút tiền' },
            { id: 'kyc', icon: ShieldCheck, label: 'Duyệt KYC' },
            { id: 'bot_trades', icon: Zap, label: 'Giao dịch Bot' },
            { id: 'p2p_disputes', icon: ShieldAlert, label: 'Tranh chấp P2P' },
            { id: 'users', icon: Users, label: 'Người chơi' },
            { id: 'market', icon: ShoppingBag, label: 'Chợ' },
            { id: 'giftcodes', icon: Gift, label: 'Mã quà tặng' },
            { id: 'broadcast', icon: Megaphone, label: 'Thông báo' },
            { id: 'settings', icon: Settings, label: 'Cài đặt' },
          ].map(btn => (
            <button key={btn.id} onClick={() => setActiveTab(btn.id as AdminTab)} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl font-bold text-[12px] tracking-widest uppercase transition-all ${activeTab === btn.id ? 'bg-purple-600 text-white shadow-lg' : 'text-gray-500 hover:bg-white/5 hover:text-gray-300'}`}>
              <btn.icon size={18} /> {btn.label}
              {btn.id === 'kyc' && kycRequests.length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{kycRequests.length}</span>
              )}
              {btn.id === 'bot_trades' && botTrades.filter(b => b.status === 'pending').length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{botTrades.filter(b => b.status === 'pending').length}</span>
              )}
              {btn.id === 'p2p_disputes' && p2pDisputes.length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{p2pDisputes.length}</span>
              )}
            </button>
          ))}
        </div>
      </aside>

      <main className="flex-1 p-10 overflow-y-auto custom-scrollbar">
        <header className="mb-10 flex justify-between items-center">
          <h2 className="text-4xl font-black uppercase tracking-tighter italic leading-none">{activeTab}</h2>
          
          {activeTab === 'market' && (
            <div className="flex gap-4 items-center bg-[#1a1235] p-2 rounded-xl border border-white/5 shadow-xl">
              <Filter size={14} className="text-gray-500 ml-2" />
              <input type="number" onKeyDown={blockBadKeys} placeholder="Giá tối thiểu" value={marketMin} onChange={e => { validatePositive(e.target.value, setMarketMin); setMarketPage(1); }} className="w-24 bg-[#0d091d] border border-white/5 rounded-lg px-3 py-2 text-xs font-bold outline-none" />
              <input type="number" onKeyDown={blockBadKeys} placeholder="Giá tối đa" value={marketMax} onChange={e => { validatePositive(e.target.value, setMarketMax); setMarketPage(1); }} className="w-24 bg-[#0d091d] border border-white/5 rounded-lg px-3 py-2 text-xs font-bold outline-none" />
              <button onClick={() => {setMarketMin(''); setMarketMax(''); setMarketPage(1);}} className="p-2 text-gray-500 hover:text-white"><X size={16}/></button>
            </div>
          )}
        </header>

        <div className="bg-[#1a1235] rounded-3xl border border-white/5 shadow-2xl overflow-hidden min-h-[600px] animate-in fade-in duration-300">
            
            {/* 0. DASHBOARD */}
            {activeTab === 'dashboard' && dashboardStats && (
              <div className="p-8 space-y-8">
                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 flex flex-col gap-2 relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 p-4 opacity-5"><Users size={64} /></div>
                    <span className="text-gray-400 font-black uppercase text-[10px] tracking-widest z-10">Tổng người chơi</span>
                    <span className="text-4xl font-black text-white z-10">{dashboardStats.totalUsers}</span>
                  </div>
                  <div className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 flex flex-col gap-2 relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 p-4 opacity-5"><DollarSign size={64} /></div>
                    <span className="text-gray-400 font-black uppercase text-[10px] tracking-widest z-10">Tổng doanh thu</span>
                    <span className="text-4xl font-black text-green-400 z-10">${parseFloat(dashboardStats.totalDeposits).toFixed(2)}</span>
                  </div>
                  <div className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 flex flex-col gap-2 relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 p-4 opacity-5"><Landmark size={64} /></div>
                    <span className="text-gray-400 font-black uppercase text-[10px] tracking-widest z-10">Tổng rút tiền</span>
                    <span className="text-4xl font-black text-red-400 z-10">${parseFloat(dashboardStats.totalWithdrawals).toFixed(2)}</span>
                  </div>
                  <div className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 flex flex-col gap-2 relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 p-4 opacity-5"><History size={64} /></div>
                    <span className="text-gray-400 font-black uppercase text-[10px] tracking-widest z-10">Yêu cầu chờ duyệt</span>
                    <div className="flex items-center gap-4 mt-1 z-10">
                      <div className="flex items-center gap-1.5 text-yellow-500"><ArrowDownRight size={20}/> <span className="font-black text-2xl">{dashboardStats.pendingDeposits}</span></div>
                      <div className="flex items-center gap-1.5 text-orange-500"><ArrowUpRight size={20}/> <span className="font-black text-2xl">{dashboardStats.pendingWithdrawals}</span></div>
                    </div>
                  </div>
                </div>

                {/* Chart Area */}
                <div className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 shadow-xl">
                  <h3 className="text-xl font-black uppercase italic tracking-tighter mb-6">Tổng quan doanh thu (7 ngày qua)</h3>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dashboardStats.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="date" stroke="#4b5563" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="#4b5563" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val}`} />
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1a1235', borderColor: '#8b5cf6', borderRadius: '8px' }}
                          itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                        />
                        <Area type="monotone" dataKey="amount" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorAmount)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* 1. DEPOSITS */}
            {activeTab === 'deposits' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] text-[10px] uppercase tracking-widest text-gray-400 font-black">
                    <th className="p-5">Người dùng</th><th className="p-5">Số tiền</th><th className="p-5">Phương thức</th><th className="p-5">Bằng chứng</th><th className="p-5">Trạng thái</th><th className="p-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-bold">
                  {deposits.map(dep => (
                    <tr key={dep.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-5 flex items-center gap-3">
                        <img src={dep.avatar_url} className="w-10 h-10 rounded-lg border border-white/10" alt="" />
                        <div><p className="text-sm">{dep.username}</p><p className="text-[10px] text-gray-500 font-mono">{dep.steam_id}</p></div>
                      </td>
                      <td className="p-5 text-green-400 font-black text-lg">${dep.amount}</td>
                      <td className="p-5 text-xs text-purple-400 uppercase">{dep.method}</td>
                      <td className="p-5"><a href={`${API_BASE}${dep.proof_url}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-400 text-xs font-black uppercase"><ExternalLink size={14}/> XEM</a></td>
                      <td className="p-5"><span className={`text-[10px] px-3 py-1 rounded-full uppercase ${dep.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' : dep.status === 'approved' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{dep.status}</span></td>
                      <td className="p-5 text-right space-x-2">
                        {dep.status === 'pending' && (
                          <><button onClick={() => handleActionDeposit(dep.id, 'approve')} className="bg-green-500 text-black px-4 py-2 rounded-lg text-[10px] font-black">Duyệt</button>
                          <button onClick={() => handleActionDeposit(dep.id, 'reject')} className="bg-red-500 text-white px-4 py-2 rounded-lg text-[10px] font-black">Từ chối</button></>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 2. WITHDRAWALS */}
            {activeTab === 'withdrawals' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] text-[10px] uppercase tracking-widest text-gray-400">
                    <th className="p-5">Người dùng</th><th className="p-5">Số tiền</th><th className="p-5">Chi tiết tài khoản</th><th className="p-5">Trạng thái</th><th className="p-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-bold">
                  {withdrawals.map(w => (
                    <tr key={w.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-5 flex items-center gap-3"><img src={w.avatar_url} className="w-10 h-10 rounded-lg" alt="" /><p className="text-sm">{w.username}</p></td>
                      <td className="p-5 text-red-400 font-black text-lg">-${parseFloat(w.amount).toFixed(2)}</td>
                      <td className="p-5 text-xs text-gray-400 max-w-sm font-medium">{w.details}</td>
                      <td className="p-5"><span className={`text-[10px] px-3 py-1 rounded-full uppercase ${w.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' : w.status === 'approved' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{w.status}</span></td>
                      <td className="p-5 text-right">
                        {w.status === 'pending' && (
                          <><button onClick={() => handleActionWithdraw(w.id, 'approve')} className="bg-green-500 text-black px-4 py-2 rounded-lg text-[10px] font-black mr-2 uppercase">Đã trả</button>
                          <button onClick={() => handleActionWithdraw(w.id, 'reject')} className="bg-red-500 text-white px-4 py-2 rounded-lg text-[10px] font-black uppercase">Từ chối</button></>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 3. KYC APPROVALS */}
            {activeTab === 'kyc' && (
              <div className="p-8 grid grid-cols-1 xl:grid-cols-2 gap-6">
                {kycRequests.map(req => (
                  <div key={req.id} className="bg-[#0d091d] p-6 rounded-2xl border border-white/5 shadow-xl flex flex-col">
                    <div className="flex items-center gap-4 mb-4">
                      <img src={req.avatar_url} className="w-12 h-12 rounded-xl border border-white/10" alt="" />
                      <div>
                        <h4 className="font-bold text-white text-lg">{req.username}</h4>
                        <span className="text-[9px] bg-yellow-500/20 text-yellow-500 px-2 py-0.5 rounded uppercase font-black tracking-widest border border-yellow-500/30">CHỜ DUYỆT</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-4 mb-6">
                      {/* Front Image */}
                      <div className="flex-1 h-32 bg-[#130d26] rounded-xl border border-white/10 flex items-center justify-center overflow-hidden relative group">
                        <img src={`${API_BASE}${req.kyc_document_url}`} className="max-h-full object-contain" alt="Front" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <a href={`${API_BASE}${req.kyc_document_url}`} target="_blank" rel="noreferrer" className="bg-purple-600 text-white px-3 py-1.5 rounded font-bold text-[10px] uppercase flex items-center gap-1">
                            <ExternalLink size={12} /> Mặt trước
                          </a>
                        </div>
                      </div>

                      {/* Back Image */}
                      <div className="flex-1 h-32 bg-[#130d26] rounded-xl border border-white/10 flex items-center justify-center overflow-hidden relative group">
                        <img src={`${API_BASE}${req.kyc_document_back_url}`} className="max-h-full object-contain" alt="Back" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <a href={`${API_BASE}${req.kyc_document_back_url}`} target="_blank" rel="noreferrer" className="bg-purple-600 text-white px-3 py-1.5 rounded font-bold text-[10px] uppercase flex items-center gap-1">
                            <ExternalLink size={12} /> Mặt sau
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3 mt-auto">
                      <button 
                        onClick={() => handleKycAction(req.id, 'approve')}
                        className="flex-1 bg-green-600/20 text-green-500 hover:bg-green-600 hover:text-white py-3 rounded-xl font-black uppercase text-xs transition-all border border-green-500/30 shadow-[0_0_15px_rgba(34,197,94,0.1)] hover:shadow-green-500/30"
                      >
                        Xác minh danh tính
                      </button>
                      <button 
                        onClick={() => handleKycAction(req.id, 'reject')}
                        className="flex-1 bg-red-600/20 text-red-500 hover:bg-red-600 hover:text-white py-3 rounded-xl font-black uppercase text-xs transition-all border border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.1)] hover:shadow-red-500/30"
                      >
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))}
                {kycRequests.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-500">
                    <ShieldCheck size={48} className="mb-4 opacity-50" />
                    <p className="font-bold uppercase tracking-[0.2em]">Không có yêu cầu KYC nào</p>
                  </div>
                )}
              </div>
            )}

            {/* 4. USERS (Players) */}
            {activeTab === 'users' && (
              <>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] text-[10px] uppercase tracking-widest text-gray-400">
                    <th className="p-5">Người chơi</th>
                    <th className="p-5">Thông tin liên hệ</th>
                    <th className="p-5">Số dư</th>
                    <th className="p-5 text-right">Điều khiển</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-bold">
                  {users.map(u => (
                    <tr key={u.id} className="hover:bg-white/5">
                      <td className="p-5 flex items-center gap-3">
                        <div className="relative">
                          <img src={u.avatar_url} className={`w-10 h-10 rounded-xl ${u.is_banned ? 'grayscale opacity-50' : ''}`} alt="" />
                          {u.kyc_status === 'verified' && (
                            <div className="absolute -bottom-1 -right-1 bg-[#1a1235] rounded-full p-0.5">
                              <CheckCircle className="text-green-500" size={12} />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={u.is_banned ? 'text-gray-600 line-through font-medium' : 'font-bold text-white'}>
                              {u.username}
                            </span>
                            
                            {u.trade_url ? (
                              <div className="flex items-center gap-1.5">
                                <button 
                                  onClick={() => {
                                    const textArea = document.createElement("textarea");
                                    textArea.value = u.trade_url;
                                    textArea.style.position = "fixed";
                                    document.body.appendChild(textArea);
                                    textArea.focus();
                                    textArea.select();
                                    try {
                                      document.execCommand('copy');
                                      toast.success(`Copied Trade URL for ${u.username}`, { style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' } });
                                    } catch (err) {
                                      toast.error('Browser blocked clipboard access!');
                                    }
                                    document.body.removeChild(textArea);
                                  }}
                                  title="Copy Trade URL"
                                  className="px-2 py-1 bg-purple-500/10 text-purple-400 rounded hover:bg-purple-500 hover:text-white transition-all flex items-center"
                                >
                                  <span className="text-[9px] font-black uppercase tracking-widest">Copy</span>
                                </button>
                                <button 
                                  onClick={() => window.open(u.trade_url, '_blank')}
                                  title="Open Trade Link"
                                  className="px-2 py-1 bg-blue-500/10 text-blue-400 rounded hover:bg-blue-500 hover:text-white transition-all flex items-center gap-1"
                                >
                                  <ExternalLink size={10} /> 
                                  <span className="text-[9px] font-black uppercase tracking-widest">Trade</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[9px] text-red-400 font-bold border border-red-500/30 px-1.5 py-0.5 rounded bg-red-500/10 uppercase mt-0.5">No URL</span>
                            )}
                          </div>
                        </div>
                      </td>
                      
                      <td className="p-5">
                        <div className="flex flex-col gap-1.5">
                          <span className="text-xs font-mono text-gray-500 tracking-tighter">ID: {u.steam_id}</span>
                          
                          {u.email ? (
                            <div className="flex items-center gap-1.5">
                              <Mail size={12} className="text-gray-400" />
                              <span className="text-[10px] text-gray-300 font-mono tracking-tight">{u.email}</span>
                              {u.is_email_verified ? (
                                <span title="Verified"><CheckCircle size={12} className="text-green-500" /></span>
                              ) : (
                                  <span className="text-[8px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded uppercase tracking-tighter" title="Unverified">Chưa xác minh</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[9px] text-gray-600 font-bold uppercase tracking-widest border border-gray-800 rounded px-1.5 py-0.5 w-max">Không có Email</span>
                          )}
                        </div>
                      </td>

                      <td className="p-5 text-[#00e5ff] text-lg font-black">${parseFloat(u.balance).toFixed(2)}</td>
                      <td className="p-5 text-right space-x-2">
                         <button onClick={() => handleViewHistory(u.id, u.username)} className="p-2 bg-white/5 text-gray-400 rounded-lg hover:text-white transition-colors"><History size={18}/></button>
                         {u.role === 'admin' ? (
                           <span className="inline-block text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-3 py-1.5 rounded-lg font-black uppercase tracking-widest select-none">ADMIN</span>
                         ) : (
                           <>
                             <button onClick={() => handleEditBalance(u.id, u.username)} className="p-2 bg-white/5 text-gray-400 text-[10px] font-black uppercase px-3 rounded-lg hover:text-white transition-colors tracking-widest">Sửa</button>
                             <button onClick={() => handleToggleBan(u.id, u.username)} className={`${u.is_banned ? 'text-green-500 bg-green-500/10' : 'text-red-500 bg-red-500/10'} p-2 rounded-lg text-[10px] font-black px-4 uppercase tracking-widest transition-all`}>{u.is_banned ? 'Bỏ cấm' : 'Cấm'}</button>
                           </>
                         )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* USER PAGINATION */}
              <div className="p-6 bg-[#201545] flex items-center justify-between border-t border-white/5">
                <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Page {userPage} / {userTotalPages}</p>
                <div className="flex gap-3">
                  <button 
                    disabled={userPage === 1}
                    onClick={() => setUserPage(prev => prev - 1)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-10 disabled:cursor-not-allowed transition-all border border-white/5"
                  >
                    <ChevronLeft size={20} className="text-purple-400" />
                  </button>
                  <button 
                    disabled={userPage === userTotalPages}
                    onClick={() => setUserPage(prev => prev + 1)}
                    className="p-2 rounded-xl bg-purple-600/20 hover:bg-purple-600 disabled:opacity-10 disabled:cursor-not-allowed transition-all border border-purple-500/30"
                  >
                    <ChevronRight size={20} className="text-white" />
                  </button>
                </div>
              </div>
              </>
            )}

            {/* 5. MARKET */}
            {activeTab === 'market' && (
              <div className="flex flex-col min-h-full">
                <div className="p-8 grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-6 flex-1">
                  {filteredMarketItems.map(item => (
                    <div key={item.id} className="bg-[#0d091d] p-5 rounded-2xl border border-white/5 flex items-center gap-5 shadow-xl hover:border-purple-500/30 transition-all">
                      <img src={item.image_url} className="w-28 h-20 object-contain" alt="" />
                      <div className="flex-1 overflow-hidden">
                        <h4 className="font-bold text-white text-[12px] truncate uppercase italic">{item.name}</h4>
                        <p className="text-sm font-black text-purple-400 mt-1">${item.price}</p>
                        <p className="text-[9px] text-gray-500 uppercase mt-1 tracking-widest">Seller: {item.seller_name}</p>
                      </div>
                      <button onClick={() => handleDelistMarket(item.id)} className="bg-red-500/10 text-red-500 p-3 rounded-xl hover:bg-red-500 hover:text-white transition-all"><Trash2 size={20}/></button>
                    </div>
                  ))}
                </div>

                {/* MARKET PAGINATION */}
                <div className="p-8 bg-[#201545] flex items-center justify-between border-t border-white/5">
                  <div className="flex flex-col">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-[0.2em] mb-1">Navigation Console</p>
                    <p className="text-[#00e5ff] text-xs font-black uppercase tracking-widest">Page {marketPage} of {marketTotalPages}</p>
                  </div>
                  <div className="flex gap-4 items-center">
                    <div className="flex items-center gap-2 bg-[#0d091d] border border-white/5 rounded-xl px-2 py-1 h-[42px]">
                       <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest pl-2">Go to:</span>
                       <input 
                          type="number" 
                          min="1" 
                          max={marketTotalPages || 1}
                          value={marketPage}
                          onChange={(e) => {
                             let p = parseInt(e.target.value);
                             if (!isNaN(p)) setMarketPage(p);
                          }}
                          onBlur={() => {
                             if (marketPage < 1) setMarketPage(1);
                             if (marketPage > marketTotalPages) setMarketPage(marketTotalPages);
                          }}
                          className="w-12 bg-transparent text-white text-xs font-black outline-none text-center"
                       />
                    </div>
                    <button 
                      disabled={marketPage === 1}
                      onClick={() => setMarketPage(prev => prev - 1)}
                      className="flex items-center gap-2 bg-white/5 text-gray-400 px-6 py-3 rounded-2xl font-black text-[10px] uppercase hover:bg-white/10 hover:text-white disabled:opacity-10 transition-all border border-white/5"
                    >
                      <ChevronLeft size={18} /> Trước
                    </button>
                    <button 
                      disabled={marketPage === marketTotalPages}
                      onClick={() => setMarketPage(prev => prev + 1)}
                      className="flex items-center gap-2 bg-purple-600 text-white px-6 py-3 rounded-2xl font-black text-[10px] uppercase hover:bg-purple-500 disabled:opacity-10 transition-all shadow-lg shadow-purple-500/20"
                    >
                      Sau <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 6. GIFTCODES */}
            {activeTab === 'giftcodes' && (
              <div className="p-8 space-y-8">
                <form onSubmit={handleCreateCode} className="bg-[#0d091d] p-8 rounded-2xl border border-white/5 flex gap-4 items-end shadow-2xl">
                  <div className="flex-1">
                    <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block tracking-widest">Code Key</label>
                    <input required type="text" value={newCode} onChange={e => setNewCode(e.target.value.toUpperCase())} placeholder="E.G. FREE50" className="w-full bg-[#130d26] border border-white/10 rounded-xl px-4 py-3.5 text-white font-black uppercase outline-none focus:border-purple-500" />
                  </div>
                  <div className="w-32">
                    <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block tracking-widest">Lượt dùng tối đa</label>
                    <input 
                      required type="number" step="1" min="1"
                      value={newMaxUses} 
                      onChange={e => setNewMaxUses(e.target.value)} 
                      placeholder="1" 
                      className="w-full bg-[#130d26] border border-white/10 rounded-xl px-4 py-3.5 text-white font-black outline-none focus:border-purple-500" 
                    />
                  </div>
                  <div className="w-48">
                    <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block tracking-widest">Số tiền ($)</label>
                    <input 
                      required type="number" step="0.01" 
                      onKeyDown={blockBadKeys} 
                      value={newValue} 
                      onChange={e => validatePositive(e.target.value, setNewValue)} 
                      placeholder="5.00" 
                      className="w-full bg-[#130d26] border border-white/10 rounded-xl px-4 py-3.5 text-white font-black outline-none focus:border-purple-500" 
                    />
                  </div>
                  <button type="submit" className="bg-purple-600 hover:bg-purple-500 px-8 py-3.5 rounded-xl font-black uppercase text-xs tracking-[0.2em] transition-all flex items-center gap-2"><Plus size={18}/> Tạo mới</button>
                </form>

                <div className="bg-[#0d091d] rounded-2xl border border-white/5 overflow-hidden shadow-2xl">
                  <table className="w-full text-left font-bold">
                    <thead>
                      <tr className="bg-[#201545] text-[10px] uppercase tracking-[0.2em] text-gray-400 font-black">
                        <th className="p-5">Mã khuyến mãi</th><th className="p-5">Giá trị</th><th className="p-5">Trạng thái</th><th className="p-5 text-right font-black">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {giftcodes.map(g => (
                        <tr key={g.id} className="hover:bg-white/5 transition-colors">
                          <td className="p-5 font-mono text-lg text-white font-black uppercase tracking-widest">{g.code}</td>
                          <td className="p-5 text-yellow-500 font-black text-lg">${parseFloat(g.value).toFixed(2)}</td>
                          <td className="p-5">
                            {g.current_uses >= g.max_uses ? (
                              <div className="flex flex-col"><span className="text-gray-500 text-[9px] font-black uppercase">Hết hạn</span><span className="text-red-400 text-xs font-black">{g.current_uses} / {g.max_uses}</span></div>
                            ) : (
                              <div className="flex flex-col"><span className="text-green-500 text-[10px] font-black uppercase tracking-tighter">Hoạt động</span><span className="text-gray-300 text-xs font-black">{g.current_uses} / {g.max_uses} uses</span></div>
                            )}
                          </td>
                          <td className="p-5 text-right"><button onClick={() => handleDeleteCode(g.id)} className="text-gray-500 hover:text-red-500 p-2"><Trash2 size={20}/></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 7. BROADCAST */}
            {activeTab === 'broadcast' && (
              <div className="p-10 max-w-2xl mx-auto">
                <div className="flex items-center gap-4 mb-8 bg-purple-500/5 p-6 rounded-2xl border border-purple-500/10">
                  <Megaphone className="text-purple-500" size={40} />
                  <div>
                    <h3 className="text-2xl font-[900] uppercase italic tracking-tighter">Cảnh báo hệ thống</h3>
                    <p className="text-gray-500 text-xs font-black uppercase tracking-widest">Mục tiêu: Tất cả tài khoản online</p>
                  </div>
                </div>
                <textarea value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)} placeholder="Nhập nội dung thông báo..." className="w-full h-44 bg-[#0d091d] border border-white/10 rounded-2xl p-6 text-white outline-none focus:border-purple-500 transition-all mb-8 font-medium" />
                <button onClick={sendBroadcast} className="w-full bg-purple-600 hover:bg-purple-500 py-5 rounded-2xl font-black uppercase tracking-[0.3em] active:scale-95 transition-all shadow-xl shadow-purple-500/20">Phát thông báo</button>
              </div>
            )}

            {/* BOT TRADES */}
            {activeTab === 'bot_trades' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] text-[10px] uppercase tracking-widest text-gray-400 font-black">
                    <th className="p-5">Người dùng</th><th className="p-5">Số tiền trả</th><th className="p-5">Món đồ</th><th className="p-5">Trạng thái</th><th className="p-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-bold">
                  {botTrades.map(bt => {
                      const items = typeof bt.items === 'string' ? JSON.parse(bt.items) : bt.items;
                      return (
                    <tr key={bt.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-5 flex items-center gap-3">
                        <img src={bt.avatar_url} className="w-10 h-10 rounded-lg border border-white/10" alt="" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">
                              {bt.username}
                            </span>
                            {bt.trade_url ? (
                              <div className="flex items-center gap-1">
                                <button 
                                  onClick={() => {
                                    const textArea = document.createElement("textarea");
                                    textArea.value = bt.trade_url;
                                    textArea.style.position = "fixed";
                                    document.body.appendChild(textArea);
                                    textArea.focus();
                                    textArea.select();
                                    try {
                                      document.execCommand('copy');
                                      toast.success(`Copied Trade URL for ${bt.username}`, { style: { background: '#1a1235', color: '#fff', border: '1px solid rgba(168,85,247,0.5)' } });
                                    } catch (err) {
                                      toast.error('Browser blocked clipboard access!');
                                    }
                                    document.body.removeChild(textArea);
                                  }}
                                  title="Copy Trade URL"
                                  className="px-1.5 py-0.5 bg-purple-500/10 text-purple-400 rounded hover:bg-purple-500 hover:text-white transition-all text-[8px] uppercase tracking-widest font-black"
                                >
                                  Copy
                                </button>
                                <button 
                                  onClick={() => window.open(bt.trade_url, '_blank')}
                                  title="Open Trade Link"
                                  className="px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded hover:bg-blue-500 hover:text-white transition-all text-[8px] uppercase tracking-widest font-black flex items-center gap-0.5"
                                >
                                  <ExternalLink size={8} /> Trade
                                </button>
                              </div>
                            ) : (
                              <span className="text-[8px] text-red-400 font-bold border border-red-500/30 px-1 py-0.5 rounded bg-red-500/10 uppercase">No URL</span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-500 font-mono">{bt.steam_id}</p>
                        </div>
                      </td>
                      <td className="p-5 text-green-400 font-black text-lg">${parseFloat(bt.payout_amount).toFixed(2)}</td>
                      <td className="p-5 text-xs text-gray-300">
                          {items.length} item(s)
                      </td>
                      <td className="p-5"><span className={`text-[10px] px-3 py-1 rounded-full uppercase ${bt.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' : bt.status === 'completed' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{bt.status}</span></td>
                      <td className="p-5 text-right space-x-2">
                        {bt.status === 'pending' && (
                          <><button onClick={() => handleActionBotTrade(bt.id, 'approve')} className="bg-green-500 text-black px-4 py-2 rounded-lg text-[10px] font-black mr-2 uppercase">Đã giao (Thanh toán)</button>
                          <button onClick={() => handleActionBotTrade(bt.id, 'reject')} className="bg-red-500 text-white px-4 py-2 rounded-lg text-[10px] font-black uppercase">Từ chối</button></>
                        )}
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            )}

            {/* P2P DISPUTES */}
            {activeTab === 'p2p_disputes' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] text-[10px] uppercase tracking-widest text-gray-400 font-black">
                    <th className="p-5">Mã giao dịch</th><th className="p-5">Món đồ</th><th className="p-5">Người bán</th><th className="p-5">Người mua</th><th className="p-5">Giá</th><th className="p-5 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-bold">
                  {p2pDisputes.map(d => (
                    <tr key={d.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-5 text-xs text-gray-500 font-mono">#{d.id}</td>
                      <td className="p-5 text-sm">{d.item_name}</td>
                      <td className="p-5 text-xs text-purple-400">{d.seller_name}</td>
                      <td className="p-5 text-xs text-blue-400">{d.buyer_name}</td>
                      <td className="p-5 text-green-400 font-black">${parseFloat(d.price).toFixed(2)}</td>
                      <td className="p-5 text-right space-x-2">
                          <button onClick={() => handleResolveDispute(d.id, 'refund_buyer')} className="bg-blue-500 text-white px-4 py-2 rounded-lg text-[10px] font-black mr-2 uppercase">Hoàn tiền Người mua</button>
                          <button onClick={() => handleResolveDispute(d.id, 'force_payout_seller')} className="bg-purple-500 text-white px-4 py-2 rounded-lg text-[10px] font-black uppercase">Thanh toán Người bán</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* 8. SETTINGS */}
            {activeTab === 'settings' && (
               <div className="p-10 max-w-md mx-auto">
                  <h3 className="text-2xl font-black uppercase italic tracking-tighter mb-8 text-center">Thông số hệ thống</h3>
                  <form onSubmit={handleUpdateExchangeRate} className="space-y-8">
                    <div className="bg-[#0d091d] p-8 rounded-3xl border border-white/10">
                      <label className="block text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4 text-center">Tỷ giá (1 USD = ? VNĐ)</label>
                      <div className="relative flex items-center justify-center">
                        <span className="text-gray-500 font-black text-4xl mr-3">₫</span>
                        <input 
                          type="number" onKeyDown={blockBadKeys}
                          value={exchangeRate} 
                          onChange={e => validatePositive(e.target.value, setExchangeRate)} 
                          className="w-full bg-transparent text-white font-black text-5xl outline-none text-center" 
                        />
                      </div>
                    </div>
                    <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 py-5 rounded-2xl font-black uppercase tracking-[0.2em] shadow-lg shadow-purple-500/20 active:scale-95 transition-all">Lưu cài đặt</button>
                  </form>
               </div>
            )}
        </div>
      </main>

      {/* MODAL HISTORY */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300">
           <div className="bg-[#1b1928] w-full max-w-2xl rounded-3xl border border-white/10 shadow-[0_0_80px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-8 border-b border-white/5 bg-[#130d26] flex justify-between items-center">
                 <div className="flex items-center gap-4">
                    <History className="text-blue-500" size={28}/>
                    <div><h3 className="text-2xl font-black tracking-tight uppercase leading-none">{selectedUsername}</h3><p className="text-[10px] text-gray-500 font-black uppercase tracking-widest mt-1">Audit Log Repository</p></div>
                 </div>
                 <button onClick={() => setIsHistoryModalOpen(false)} className="bg-white/5 text-white p-3 rounded-2xl hover:bg-white/10"><X size={24}/></button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 space-y-4 custom-scrollbar bg-[#0d091d]">
                {selectedUserHistory.map(tx => {
                    const isAddition = ['DEPOSIT', 'SELL', 'PROMO_CODE', 'ADMIN_ADD', 'WITHDRAW_REJECT', 'P2P_SOLD', 'INSTANT_SELL'].includes(tx.type);
                    return (
                      <div key={tx.id} className="bg-[#1a1235] border border-white/5 p-6 rounded-2xl flex justify-between items-center transition-all hover:border-white/10">
                        <div>
                          <p className="text-[10px] font-black text-gray-600 uppercase mb-1 font-mono">{new Date(tx.created_at).toLocaleString()}</p>
                          <div className="flex items-center gap-2"><span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${isAddition ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{tx.type}</span><p className="text-sm font-bold truncate max-w-xs">{tx.item_name}</p></div>
                        </div>
                        <span className={`text-2xl font-black italic ${isAddition ? 'text-green-400' : 'text-red-500'}`}>{isAddition ? '+' : '-'}${parseFloat(tx.amount).toFixed(2)}</span>
                      </div>
                    );
                })}
              </div>
           </div>
        </div>
      )}
    </div>
  );
}