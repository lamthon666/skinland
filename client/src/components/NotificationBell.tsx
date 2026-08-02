import { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_URL, API_BASE } from '../config/api';
import toast from 'react-hot-toast';

interface Notif {
  id: string;
  title: string;
  message: string;
  time: Date | string;
  read: boolean;
  type?: string;
  actionUrl?: string;
}

const TypeIcon = ({ type }: { type?: string }) => {
  const cls = 'shrink-0 mt-0.5';
  switch (type) {
    case 'success': return <CheckCircle size={14} className={`${cls} text-emerald-400`} />;
    case 'warning': return <AlertTriangle size={14} className={`${cls} text-amber-400`} />;
    default:        return <Info size={14} className={`${cls} text-purple-400`} />;
  }
};

const formatTime = (time: Date | string) => {
  const d = new Date(time);
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'Vừa xong';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} phút trước`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} giờ trước`;
  return d.toLocaleDateString('vi-VN');
};

export default function NotificationBell({ userId }: { userId?: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const hasFetched = useRef(false);

  const unreadCount = notifications.filter(n => !n.read).length;

  const fetchHistory = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/notifications`, { credentials: 'include' });
      const data = await res.json();
      if (data.success && Array.isArray(data.notifications)) {
        setNotifications(prev => {
          // Giữ lại real-time notifs (không có prefix db), merge với lịch sử DB
          const rtNotifs = prev.filter(n =>
            !n.id.startsWith('tx_') && !n.id.startsWith('p2p_') && !n.id.startsWith('bg_')
          );
          const dbNotifs: Notif[] = data.notifications.map((n: any) => ({
            ...n, time: new Date(n.time), read: n.read ?? true,
          }));
          const merged = [...rtNotifs];
          for (const dn of dbNotifs) {
            if (!merged.find(m => m.id === dn.id)) merged.push(dn);
          }
          return merged.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
        });
      }
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => {
    const socket = io(SOCKET_URL, { withCredentials: true });
    socketRef.current = socket;

    if (userId) socket.emit('join_user_room', userId);

    socket.on('notification', (data: any) => {
      const newNotif: Notif = {
        id: `rt_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        title: data.title, message: data.message,
        time: new Date(), read: false,
        type: data.type || 'info', actionUrl: data.actionUrl,
      };
      setNotifications(prev => [newNotif, ...prev]);

      toast.custom(() => (
        <div className="bg-[#201545] border border-purple-500/50 p-4 rounded-xl shadow-2xl flex gap-3 text-white max-w-sm">
          <div className="bg-purple-500/20 p-2 rounded-full h-fit mt-0.5">
            <Bell size={18} className="text-purple-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-sm text-white leading-tight">{data.title}</h4>
            <p className="text-xs text-gray-300 mt-1 leading-relaxed">{data.message}</p>
            {data.actionUrl && (
              <a href={data.actionUrl} className="inline-block mt-2 text-[10px] bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-1.5 rounded uppercase tracking-widest transition-colors">
                Xem ngay
              </a>
            )}
          </div>
        </div>
      ), { duration: 5000, position: 'top-right' });
    });

    socket.on('new_market_item', (data: any) => {
      toast(`${data.itemName} vừa lên chợ với giá $${data.price}!`, {
        icon: '🔥',
        style: { background: '#1a1235', color: '#fff', fontSize: '12px', fontWeight: 'bold' },
      });
      window.dispatchEvent(new Event('refresh-market'));
    });

    socket.on('new_p2p_trade', () => {
      fetchHistory();
    });

    if (userId && !hasFetched.current) {
      hasFetched.current = true;
      fetchHistory();
    }

    return () => { socket.disconnect(); };
  }, [userId]);

  const handleToggle = () => {
    setIsOpen(prev => {
      if (!prev) fetchHistory(); // refresh mỗi lần mở
      return !prev;
    });
  };

  const markAllAsRead = () => setNotifications(prev => prev.map(n => ({ ...n, read: true })));

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        className="relative p-2 rounded-full hover:bg-white/10 transition-colors text-gray-300 hover:text-white"
        aria-label="Thông báo"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-[#130d26] animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full right-0 mt-2 w-96 bg-[#1b1928] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#130d26]">
              <h3 className="font-black text-sm uppercase tracking-widest text-white flex items-center gap-2">
                <Bell size={14} className="text-purple-400" />
                Thông báo
                {loading && <span className="text-[10px] text-gray-500 font-normal normal-case tracking-normal">Đang tải...</span>}
              </h3>
              {unreadCount > 0 && (
                <button onClick={markAllAsRead} className="text-[10px] text-purple-400 font-bold hover:text-white uppercase tracking-widest flex items-center gap-1">
                  <CheckCheck size={12} /> Đọc tất cả
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#4c1d95 transparent' }}>
              {notifications.length === 0 ? (
                <div className="p-10 text-center text-gray-500 font-bold text-xs uppercase tracking-widest">
                  <Bell size={28} className="mx-auto mb-3 opacity-20" />
                  Không có thông báo
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {notifications.map(n => (
                    <div key={n.id} className={`p-4 transition-colors hover:bg-white/5 ${!n.read ? 'bg-purple-500/5' : ''}`}>
                      <div className="flex items-start gap-2.5">
                        <TypeIcon type={n.type} />
                        <div className="flex-1 min-w-0">
                          <h4 className={`text-sm font-bold leading-tight ${n.read ? 'text-gray-400' : 'text-white'}`}>
                            {n.title}
                            {!n.read && <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-purple-400 align-middle" />}
                          </h4>
                          <p className="text-xs text-gray-400 mt-1 leading-relaxed">{n.message}</p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-[10px] text-gray-600 font-medium">{formatTime(n.time)}</span>
                            {n.actionUrl && (
                              <a
                                href={n.actionUrl}
                                onClick={e => { e.stopPropagation(); setIsOpen(false); }}
                                className="text-[10px] text-purple-400 hover:text-purple-300 font-bold uppercase tracking-wider transition-colors"
                              >
                                Xem →
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
