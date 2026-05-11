import { API_BASE } from '../config/api';
// src/pages/HistoryPage.tsx
import React, { useState, useEffect } from 'react';

import { History, ArrowUpRight, PlusCircle, Calendar, Tag, ChevronLeft, ChevronRight } from 'lucide-react';

const HistoryPage: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 10; // Số lượng giao dịch mỗi trang

  useEffect(() => {
    setLoading(true);
    // Gọi API kèm theo tham số phân trang
    fetch(`${API_BASE}/api/history?page=${currentPage}&limit=${limit}`, { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setTransactions(data.transactions);
          setTotalPages(data.pagination.totalPages);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Lỗi tải lịch sử:", err);
        setLoading(false);
      });
  }, [currentPage]); // Chạy lại mỗi khi đổi trang

  if (loading && currentPage === 1) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#130d26] text-white flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-black uppercase tracking-[0.3em] text-[#00e5ff] animate-pulse">Loading History...</p>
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
        
        <div className="mb-10 flex items-center gap-4 border-b border-white/10 pb-6">
          <div className="p-4 bg-purple-600/20 rounded-2xl border border-purple-500/30">
            <History size={36} className="text-purple-400" />
          </div>
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tight">Transaction History</h1>
            <p className="text-gray-400 font-bold uppercase tracking-widest text-sm mt-1">
              Page {currentPage} of {totalPages}
            </p>
          </div>
        </div>

        <div className="bg-[#1a1235] rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
          {transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#201545] border-b border-white/10 text-[11px] font-black tracking-[0.2em] text-gray-400 uppercase">
                    <th className="p-5 pl-8">Type</th>
                    <th className="p-5">Item / Description</th>
                    <th className="p-5">Date</th>
                    <th className="p-5 text-right pr-8">Amount</th>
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
                    <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Current Page</span>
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
              <p className="text-sm font-black uppercase tracking-[0.3em] text-gray-500">No transactions found</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default HistoryPage;