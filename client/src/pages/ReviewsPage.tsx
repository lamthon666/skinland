import React, { useState, useEffect } from 'react';
import { Star, ShieldCheck, ThumbsUp, Activity, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useApp } from '../context/AppContext';

const ReviewsPage: React.FC = () => {
  const { user } = useApp();
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const stats = [
    { label: 'Skin Giao Dịch', value: '125K+', icon: <ShieldCheck size={24} className="text-purple-500" /> },
    { label: 'Giá Trị Volume', value: '$2.5M+', icon: <Activity size={24} className="text-[#00e5ff]" /> },
    { label: 'Rút Tiền Nhanh', value: '< 2 phút', icon: <ThumbsUp size={24} className="text-green-500" /> },
  ];

  const initialReviews = [
    { id: 1, name: 'Dương Quá', avatar: 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg', text: 'Rút tiền siêu nhanh, vừa ấn rút 1 phút sau tiền tinh tinh về Vietcombank luôn!', rating: 5, time: '2 giờ trước', item: 'AK-47 | Redline' },
    { id: 2, name: 'Hacker Mũ Trắng', avatar: 'https://avatars.steamstatic.com/6b4e94f8a3794b1559828e833f4a34bbaee24fde_full.jpg', text: 'Skin giá rẻ hơn market nhiều, mua xong trade về kho ngay lập tức. Đáng tin cậy 100%.', rating: 5, time: '5 giờ trước', item: 'AWP | Asiimov' },
    { id: 3, name: 'Gà Con CSGO', avatar: 'https://avatars.steamstatic.com/95b28d011ce0c9b0e27160350d0322d7301c2262_full.jpg', text: 'Lúc đầu hơi sợ scam nhưng thấy group nhiều người review nên thử nạp $10. Quá tuyệt vời, support nhiệt tình.', rating: 4, time: '1 ngày trước', item: 'M4A1-S | Printstream' },
    { id: 4, name: 'Tay To', avatar: 'https://avatars.steamstatic.com/d94cb02f1a8e10d2dc01254bf52ea93e3df6a17b_full.jpg', text: 'Thanh khoản cao, bán Karambit xong tiền về ví Skrill cực mượt.', rating: 5, time: '2 ngày trước', item: 'Karambit | Doppler' },
    { id: 5, name: 'Nghiện Skin', avatar: 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg', text: 'Web dark theme đẹp, thao tác mượt, tính phí rút hơi chát xíu nhưng ok, chấp nhận được.', rating: 4, time: '3 ngày trước', item: 'Desert Eagle | Blaze' },
    { id: 6, name: 'Pro Player', avatar: 'https://avatars.steamstatic.com/6b4e94f8a3794b1559828e833f4a34bbaee24fde_full.jpg', text: 'Quá đỉnh, không có gì để chê!', rating: 5, time: '1 tuần trước', item: 'Butterfly Knife | Fade' },
  ];

  const [reviewsList, setReviewsList] = useState(initialReviews);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Bạn cần đăng nhập để đánh giá!');
      return;
    }
    if (reviewText.length < 10) {
      toast.error('Đánh giá quá ngắn! Cần ít nhất 10 ký tự.');
      return;
    }
    const newReview = {
      id: Date.now(),
      name: user.username || 'Người dùng ẩn danh',
      avatar: user.avatar_url || 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg',
      text: reviewText,
      rating: rating,
      time: 'Vừa xong',
      item: 'Tài khoản Đã xác thực'
    };
    
    setReviewsList([newReview, ...reviewsList]);

    toast.success('Đánh giá của bạn đã được ghi nhận! Cảm ơn bạn đã tin tưởng.');
    setReviewText('');
    setRating(5);
  };

  return (
    <div className="min-h-screen bg-[#0d091d] text-white overflow-hidden pb-20">
      {/* HERO SECTION */}
      <div className="relative pt-20 pb-16 px-10 max-w-[1400px] mx-auto text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-purple-600/20 blur-[120px] rounded-full pointer-events-none"></div>
        <h1 className="text-5xl md:text-7xl font-[900] uppercase tracking-tighter mb-6 relative z-10">Đánh Giá Từ Cộng Đồng</h1>
        
        <div className="flex flex-col items-center justify-center gap-4 relative z-10 mb-12">
          <div className="flex items-center gap-6">
            <span className="text-7xl font-black text-[#00e5ff] tracking-tighter drop-shadow-[0_0_20px_rgba(0,229,255,0.5)]">4.9</span>
            <div className="flex flex-col items-start gap-2">
              <div className="flex gap-2">
                {[1,2,3,4,5].map(i => <Star key={i} size={28} className="text-yellow-400 fill-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.6)]" />)}
              </div>
              <p className="text-sm text-gray-400 font-bold uppercase tracking-widest">Dựa trên 15,402 lượt đánh giá</p>
            </div>
          </div>
        </div>

        {/* STATS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto relative z-10">
          {stats.map((s, idx) => (
            <div key={idx} className="bg-[#150d26] border border-white/5 p-6 rounded-2xl flex items-center justify-center gap-4 hover:border-purple-500/50 hover:bg-[#1a113a] transition-all">
              <div className="p-4 bg-black/30 rounded-xl border border-white/5">{s.icon}</div>
              <div className="text-left">
                <p className="text-2xl font-black text-white">{s.value}</p>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-10 grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* REVIEW FORM */}
        <div className="lg:col-span-1">
          <div className="bg-[#150d26] border border-white/5 rounded-3xl p-8 sticky top-32">
            <h3 className="text-2xl font-black uppercase tracking-tighter mb-2">Viết Đánh Giá</h3>
            <p className="text-xs text-gray-400 font-medium mb-6">Chia sẻ trải nghiệm giao dịch của bạn với cộng đồng Skin.Land và nhận ngay quà tặng!</p>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-3">Chất lượng dịch vụ</label>
                <div className="flex gap-3">
                  {[1,2,3,4,5].map(i => (
                    <Star 
                      key={i} 
                      size={24} 
                      onClick={() => setRating(i)}
                      className={`cursor-pointer transition-all ${i <= rating ? 'text-yellow-400 fill-yellow-400 scale-110 drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]' : 'text-gray-600 hover:text-gray-400'}`} 
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-2">Nội dung đánh giá</label>
                <textarea 
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="w-full bg-[#100a1d] border border-white/5 rounded-xl p-4 text-sm outline-none focus:border-purple-500 transition-all min-h-[120px] custom-scrollbar"
                  placeholder="Giao dịch mượt, web siêu đẹp..."
                ></textarea>
              </div>

              <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 py-4 rounded-xl font-black uppercase tracking-widest transition-all shadow-lg shadow-purple-500/20">
                Gửi Đánh Giá
              </button>
            </form>
          </div>
        </div>

        {/* REVIEWS GRID */}
        <div className="lg:col-span-2">
          <div className="columns-1 md:columns-2 gap-6 space-y-6">
            {reviewsList.map(r => (
              <div key={r.id} className="bg-[#150d26] border border-white/5 p-6 rounded-3xl break-inside-avoid hover:border-purple-500/30 transition-all">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-4 items-center">
                    <img src={r.avatar} alt="Avatar" className="w-12 h-12 rounded-xl object-cover" />
                    <div>
                      <p className="font-bold text-white flex items-center gap-1">
                        {r.name} 
                        <span title="Verified Trader"><UserCheck size={14} className="text-green-500" /></span>
                      </p>
                      <p className="text-[10px] text-gray-500 font-bold tracking-widest uppercase">{r.time}</p>
                    </div>
                  </div>
                  <div className="flex">
                    {[1,2,3,4,5].map(i => <Star key={i} size={14} className={i <= r.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600'} />)}
                  </div>
                </div>
                
                <p className="text-sm text-gray-300 italic mb-4 leading-relaxed">"{r.text}"</p>
                
                <div className="flex items-center gap-3 bg-[#100a1d] p-3 rounded-xl border border-white/5">
                  <div className="w-8 h-8 bg-black/40 rounded flex items-center justify-center text-lg shadow-inner">🗡️</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">Giao dịch thành công</p>
                    <p className="text-xs font-black truncate text-[#00e5ff]">{r.item}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewsPage;
