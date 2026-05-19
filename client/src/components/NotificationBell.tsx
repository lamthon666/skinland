import { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config/api';
import toast from 'react-hot-toast';

interface Notif {
  id: string;
  title: string;
  message: string;
  time: Date;
  read: boolean;
  actionUrl?: string;
}

export default function NotificationBell({ userId }: { userId?: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notif[]>([]);

  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    // Kết nối đến Socket Server
    const newSocket = io(SOCKET_URL);

    // Nếu đã đăng nhập, vào phòng nhận thông báo riêng
    if (userId) {
      newSocket.emit('join_user_room', userId);
    }

    // Lắng nghe thông báo cá nhân
    newSocket.on('notification', (data) => {
      const newNotif: Notif = {
        id: Math.random().toString(36).substr(2, 9),
        title: data.title,
        message: data.message,
        time: new Date(),
        read: false,
        actionUrl: data.actionUrl
      };
      setNotifications(prev => [newNotif, ...prev]);
      
      // Hiện cả Popup nháy nháy lên màn hình cho đã
      toast.custom(() => (
        <div className="bg-[#201545] border border-purple-500/50 p-4 rounded-xl shadow-2xl flex gap-3 text-white">
           <div className="bg-purple-500/20 p-2 rounded-full h-fit"><Bell size={20} className="text-purple-400"/></div>
           <div>
             <h4 className="font-black text-sm uppercase tracking-wider">{data.title}</h4>
             <p className="text-xs text-gray-300 mt-1">{data.message}</p>
             {data.actionUrl && (
               <a href={data.actionUrl} target="_blank" rel="noreferrer" className="inline-block mt-2 text-[10px] bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-1.5 rounded uppercase tracking-widest transition-colors pointer-events-auto">
                 Send Trade Offer
               </a>
             )}
           </div>
        </div>
      ), { duration: 5000, position: 'top-right' });
    });

    // Lắng nghe sự kiện có hàng mới (Live Feed)
    newSocket.on('new_market_item', (data) => {
       toast(`${data.itemName} vừa lên chợ với giá $${data.price}!`, {
         icon: '🔥',
         style: { background: '#1a1235', color: '#fff', fontSize: '12px', fontWeight: 'bold' }
       });
       
       // Emit thêm event để báo cho trang BuyPage tự load lại data
       window.dispatchEvent(new Event('refresh-market'));
    });

    return () => { newSocket.disconnect(); };
  }, [userId]);

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-full hover:bg-white/10 transition-colors text-gray-300 hover:text-white"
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
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
          <div className="absolute top-full right-0 mt-2 w-80 bg-[#1b1928] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#130d26]">
              <h3 className="font-black text-sm uppercase tracking-widest text-white">Thông báo</h3>
              {unreadCount > 0 && (
                <button onClick={markAllAsRead} className="text-[10px] text-purple-400 font-bold hover:text-white uppercase tracking-widest">Đánh dấu đã đọc</button>
              )}
            </div>
            
            <div className="max-h-80 overflow-y-auto custom-scrollbar bg-[#1a1235]">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-gray-500 font-bold text-xs uppercase tracking-widest">Không có thông báo mới</div>
              ) : (
                <div className="divide-y divide-white/5">
                  {notifications.map(n => (
                    <div key={n.id} className={`p-4 transition-colors hover:bg-white/5 ${n.read ? 'opacity-60' : 'bg-purple-500/5'}`}>
                      <h4 className={`text-sm font-bold ${n.read ? 'text-gray-400' : 'text-white'}`}>{n.title}</h4>
                      <p className="text-xs text-gray-400 mt-1 leading-relaxed">{n.message}</p>
                      {n.actionUrl && (
                        <a href={n.actionUrl} target="_blank" rel="noreferrer" className="inline-block mt-2 text-[10px] bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-1.5 rounded uppercase tracking-widest transition-colors" onClick={(e) => e.stopPropagation()}>
                          Send Trade Offer
                        </a>
                      )}
                      <p className="text-[9px] text-gray-500 mt-2 font-bold uppercase tracking-widest">{n.time.toLocaleTimeString()}</p>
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