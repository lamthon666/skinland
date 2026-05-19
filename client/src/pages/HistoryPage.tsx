import { API_BASE } from '../config/api';
// src/pages/HistoryPage.tsx
import React, { useState, useEffect } from 'react';

import { History, ArrowUpRight, PlusCircle, Calendar, Tag, ChevronLeft, ChevronRight, ShieldAlert, ExternalLink, Zap } from 'lucide-react';
import toast from 'react-hot-toast';

const HistoryPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 10; // Số lượng giao dịch mỗi trang

  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'transactions' | 'p2p'>('transactions');
  const [p2pTrades, setP2pTrades] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${API_BASE}/auth/user`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => { if (data.success) setUser(data.user); });
  }, []);

  useEffect(() => {
    setLoading(true);
    if (activeTab === 'transactions') {
      fetch(`${API_BASE}/api/history?page=${currentPage}&limit=${limit}`, { credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data.success) { setTransactions(data.transactions); setTotalPages(data.pagination.totalPages); }
          setLoading(false);
        }).catch(err => { console.error(err); setLoading(false); });
    } else {
      fetch(`${API_BASE}/api/p2p-trades`, { credentials: 'include' })
        .then(res => res.json())
        .then(data => {
          if (data.success) setP2pTrades(data.trades);
          setLoading(false);
        }).catch(err => { console.error(err); setLoading(false); });
    }
  }, [currentPage, activeTab]);

  const handleP2PAction = (id: number, action: 'sent' | 'received' | 'dispute') => {
    if (action === 'dispute' && !window.confirm('Bạn có chắc muốn báo cáo gian lận (Dispute) cho giao dịch này?')) return;
    fetch(`${API_BASE}/api/p2p-trades/${id}/${action}`, { method: 'POST', credentials: 'include' })
      .then(res => res.json())
      .then(data => { 
          if(data.success) {
            toast.success(data.message);
            fetch(`${API_BASE}/api/p2p-trades`, { credentials: 'include' }).then(r=>r.json()).then(d=>setP2pTrades(d.trades));
          } else {
            toast.error(data.message || "Action failed");
          }
      });
  };

  if (loading && currentPage === 1) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-[#00e5ff] animate-pulse">Đang tải lịch sử...</p>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }).format(date);
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white font-sans flex flex-col items-center pb-20">
      <div className="max-w-[1000px] w-full px-8 py-10">
        
        <div className="mb-10 flex flex-col md:flex-row items-start md:items-center justify-between border-b border-white/10 pb-6 gap-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-purple-600/20 rounded-2xl border border-purple-500/30">
              <History size={36} className="text-purple-400" />
            </div>
            <div>
              <h1 className="text-4xl font-black uppercase tracking-tight">Hoạt động</h1>
              {activeTab === 'transactions' && (
                <p className="text-gray-400 font-bold uppercase tracking-widest text-sm mt-1">Trang {currentPage} / {totalPages}</p>
              )}
            </div>
          </div>
          
          <div className="flex bg-[#1a1235] p-1.5 rounded-2xl border border-white/5">
            <button onClick={() => setActiveTab('transactions')} className={`px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs transition-all ${activeTab === 'transactions' ? 'bg-purple-600 text-white shadow-lg' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}>Giao dịch</button>
            <button onClick={() => setActiveTab('p2p')} className={`px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs transition-all ${activeTab === 'p2p' ? 'bg-[#00e5ff] text-black shadow-lg shadow-[#00e5ff]/20' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}>Giao dịch P2P</button>
          </div>
        </div>

        <div className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
          {activeTab === 'transactions' && (
            <>
          {transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] border-b border-white/10 text-[11px] font-black tracking-[0.2em] text-gray-400 uppercase">
                    <th className="p-5 pl-8">Loại</th>
                    <th className="p-5">Món đồ / Mô tả</th>
                    <th className="p-5">Thời gian</th>
                    <th className="p-5 text-right pr-8">Số tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {transactions.map((tx) => {
                    const isDeduction = ['BUY', 'WITHDRAW', 'ADMIN_DEDUCT', 'WITHDRAW_REQUEST'].includes(tx.type);
                    
                    return (
                      <tr key={tx.id} className="hover:bg-white/5 transition-colors group">
                        <td className="p-5 pl-8">
                          <div className={`flex items-center gap-2 w-fit px-3 py-1.5 rounded-lg border ${
                            isDeduction 
                              ? 'text-red-400 bg-red-400/10 border-red-400/20' 
                              : 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/20'
                          }`}>
                            {isDeduction ? <ArrowUpRight size={16} strokeWidth={3} /> : <PlusCircle size={16} strokeWidth={3} />}
                            <span className="font-black text-[11px] tracking-widest uppercase">
                              {tx.type.replace('_', ' ')}
                            </span>
                          </div>
                        </td>

                        <td className="p-5 font-bold text-[14px] text-gray-200">
                          <div className="flex items-center gap-3">
                            <Tag size={16} className="text-gray-500 group-hover:text-purple-400 transition-colors" />
                            {tx.item_name}
                          </div>
                        </td>

                        <td className="p-5 text-gray-500 font-bold text-[13px] whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Calendar size={14} />
                            {formatDate(tx.created_at)}
                          </div>
                        </td>

                        <td className="p-5 text-right pr-8">
                          <span className={`text-lg font-black tracking-tighter ${
                            isDeduction ? 'text-red-400' : 'text-[#00e5ff]'
                          }`}>
                            {isDeduction ? '-' : '+'}${Number(tx.amount).toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* BỘ NÚT CHUYỂN TRANG */}
              <div className="p-4 bg-[#201545] flex items-center justify-center gap-6 border-t border-white/5">
                <button 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => prev - 1)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-purple-500/20 disabled:opacity-10 disabled:cursor-not-allowed transition-all border border-white/10"
                >
                  <ChevronLeft size={24} className="text-purple-400" />
                </button>
                
                <div className="flex flex-col items-center">
                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Trang hiện tại</span>
                    <span className="font-black text-[#00e5ff] tracking-[0.3em] text-lg bg-[#1a1235] px-4 py-1 rounded-lg border border-purple-500/30">
                      {currentPage}
                    </span>
                </div>

                <button 
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-purple-500/20 disabled:opacity-10 disabled:cursor-not-allowed transition-all border border-white/10"
                >
                  <ChevronRight size={24} className="text-purple-400" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-24 text-center flex flex-col items-center justify-center opacity-50">
              <History size={64} className="text-gray-600 mb-4" />
              <p className="text-sm font-black uppercase tracking-[0.3em] text-gray-500">Không có giao dịch nào</p>
            </div>
          )}
          </>
        )}

          {activeTab === 'p2p' && (
            <>
              {p2pTrades.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#201545] border-b border-white/10 text-[11px] font-black tracking-[0.2em] text-gray-400 uppercase">
                        <th className="p-5 pl-8">Vai trò</th>
                        <th className="p-5">Món đồ</th>
                        <th className="p-5">Đối tác</th>
                        <th className="p-5">Trạng thái</th>
                        <th className="p-5 text-right pr-8">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {p2pTrades.map(trade => {
                        const isSeller = trade.seller_id === user?.id;
                        return (
                          <tr key={trade.id} className="hover:bg-white/5 transition-colors group">
                            <td className="p-5 pl-8">
                              <span className={`px-3 py-1.5 rounded-lg border font-black text-[10px] tracking-widest uppercase ${isSeller ? 'text-green-400 bg-green-400/10 border-green-400/20' : 'text-blue-400 bg-blue-400/10 border-blue-400/20'}`}>
                                {isSeller ? 'NGƯỜI BÁN' : 'NGƯỜI MUA'}
                              </span>
                            </td>
                            <td className="p-5 font-bold text-sm text-gray-200">
                              <div className="flex flex-col">
                                <span>{trade.item_name}</span>
                                <span className="text-[#00e5ff] text-xs font-black">${parseFloat(trade.price).toFixed(2)}</span>
                              </div>
                            </td>
                            <td className="p-5">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-purple-400">{isSeller ? trade.buyer_name : trade.seller_name}</span>
                                {isSeller && trade.buyer_trade_url && (
                                  <button onClick={() => window.open(trade.buyer_trade_url, '_blank')} className="p-1.5 bg-white/5 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors" title="Mở Steam Trade">
                                    <ExternalLink size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="p-5">
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                trade.status === 'pending_seller' ? 'bg-yellow-500/10 text-yellow-500' :
                                trade.status === 'pending_buyer' ? 'bg-blue-500/10 text-blue-500' :
                                trade.status === 'completed' ? 'bg-green-500/10 text-green-500' :
                                trade.status === 'disputed' ? 'bg-red-500/10 text-red-500' :
                                'bg-gray-500/10 text-gray-500'
                              }`}>
                                {trade.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="p-5 text-right pr-8 space-x-2">
                              {isSeller && trade.status === 'pending_seller' && (
                                <button onClick={() => handleP2PAction(trade.id, 'sent')} className="bg-blue-500 text-white px-4 py-2 rounded-lg text-[10px] font-black uppercase">Đã gửi Trade</button>
                              )}
                              {!isSeller && trade.status === 'pending_buyer' && (
                                <button onClick={() => handleP2PAction(trade.id, 'received')} className="bg-green-500 text-black px-4 py-2 rounded-lg text-[10px] font-black uppercase">Đã nhận đồ</button>
                              )}
                              {(trade.status === 'pending_seller' || trade.status === 'pending_buyer') && (
                                <button onClick={() => handleP2PAction(trade.id, 'dispute')} className="bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-500 p-2 rounded-lg transition-colors" title="Khiếu nại (Dispute)">
                                  <ShieldAlert size={18} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-24 text-center flex flex-col items-center justify-center opacity-50">
                  <Zap size={64} className="text-gray-600 mb-4" />
                  <p className="text-sm font-black uppercase tracking-[0.3em] text-gray-500">Chưa có giao dịch P2P</p>
                </div>
              )}
            </>
          )}
        </div>

      </div>
    </div>
  );
};

export default HistoryPage;