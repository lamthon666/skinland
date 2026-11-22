import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useApp } from '../context/AppContext';

const ReviewsPage: React.FC = () => {
  const { user } = useApp();
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const stats = [
    { label: 'Skins Traded', value: '125K+', accent: 'text-purple-400' },
    { label: 'Total Volume', value: '$2.5M+', accent: 'text-[#00e5ff]' },
    { label: 'Fast Withdrawal', value: '< 2 mins', accent: 'text-green-400' },
  ];

  const initialReviews = [
    { id: 1, name: 'Alex M.', avatar: 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg', text: 'Super fast withdrawals! Received my payout within 2 minutes straight to my account.', rating: 5, time: '2 hours ago', item: 'AK-47 | Redline' },
    { id: 2, name: 'WhiteHat99', avatar: 'https://avatars.steamstatic.com/6b4e94f8a3794b1559828e833f4a34bbaee24fde_full.jpg', text: 'Prices are much cheaper than the Steam community market. Trade offer arrived instantly. 100% legit.', rating: 5, time: '5 hours ago', item: 'AWP | Asiimov' },
    { id: 3, name: 'CSGO_Rookie', avatar: 'https://avatars.steamstatic.com/95b28d011ce0c9b0e27160350d0322d7301c2262_full.jpg', text: 'Was skeptical at first, but deposited $10 after reading good reviews. Excellent support and flawless trade.', rating: 4, time: '1 day ago', item: 'M4A1-S | Printstream' },
    { id: 4, name: 'SlickTrader', avatar: 'https://avatars.steamstatic.com/d94cb02f1a8e10d2dc01254bf52ea93e3df6a17b_full.jpg', text: 'Great liquidity. Sold my Karambit and withdrew funds via Skrill seamlessly.', rating: 5, time: '2 days ago', item: 'Karambit | Doppler' },
    { id: 5, name: 'SkinCollector', avatar: 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg', text: 'Sleek dark theme UI, buttery smooth transitions. Reasonable fees and instant item delivery.', rating: 4, time: '3 days ago', item: 'Desert Eagle | Blaze' },
    { id: 6, name: 'ProGamerX', avatar: 'https://avatars.steamstatic.com/6b4e94f8a3794b1559828e833f4a34bbaee24fde_full.jpg', text: 'Top notch CS2 market. Can\'t recommend enough!', rating: 5, time: '1 week ago', item: 'Butterfly Knife | Fade' },
  ];

  const [reviewsList, setReviewsList] = useState(initialReviews);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('You must be signed in to submit a review!');
      return;
    }
    if (reviewText.length < 10) {
      toast.error('Review is too short! Minimum 10 characters required.');
      return;
    }
    const newReview = {
      id: Date.now(),
      name: user.username || 'Anonymous User',
      avatar: user.avatar_url || 'https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_full.jpg',
      text: reviewText,
      rating: rating,
      time: 'Just now',
      item: 'Verified Account'
    };
    
    setReviewsList([newReview, ...reviewsList]);

    toast.success('Your review has been submitted! Thank you for your feedback.');
    setReviewText('');
    setRating(5);
  };

  const renderStars = (count: number, size: 'sm' | 'md' | 'lg' = 'md', interactive = false, onSelect?: (i: number) => void) => {
    const sizeClass = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-3xl' : 'text-lg';
    return (
      <div className="flex gap-1">
        {[1,2,3,4,5].map(i => (
          <span
            key={i}
            onClick={interactive && onSelect ? () => onSelect(i) : undefined}
            className={`${sizeClass} transition-all select-none ${interactive ? 'cursor-pointer star-rating' : ''} ${i <= count ? 'text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.5)]' : 'text-gray-600'}`}
          >
            {i <= count ? '★' : '☆'}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0d091d] text-white overflow-hidden pb-20">
      {/* HERO SECTION */}
      <div className="relative pt-20 pb-16 px-10 max-w-[1400px] mx-auto text-center">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-purple-600/20 blur-[120px] rounded-full pointer-events-none"></div>
        <h1 className="text-5xl md:text-7xl font-[900] uppercase tracking-tighter mb-6 relative z-10 text-gradient-animated">Community Reviews</h1>
        
        <div className="flex flex-col items-center justify-center gap-4 relative z-10 mb-12">
          <div className="flex items-center gap-6">
            <span className="text-7xl font-black text-[#00e5ff] tracking-tighter drop-shadow-[0_0_20px_rgba(0,229,255,0.5)]">4.9</span>
            <div className="flex flex-col items-start gap-2">
              {renderStars(5, 'lg')}
              <p className="text-sm text-gray-400 font-bold uppercase tracking-widest">Based on 15,402 reviews</p>
            </div>
          </div>
        </div>

        {/* STATS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto relative z-10">
          {stats.map((s, idx) => (
            <div key={idx} className="bg-[#150d26] border border-white/5 p-6 rounded-2xl flex items-center justify-center gap-4 hover:border-purple-500/50 hover:bg-[#1a113a] transition-all accent-bar-left accent-bar-purple">
              <div className="text-left">
                <p className={`text-2xl font-black ${s.accent}`}>{s.value}</p>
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
            <h3 className="text-2xl font-black uppercase tracking-tighter mb-2">Write a Review</h3>
            <p className="text-xs text-gray-400 font-medium mb-6">Share your trading experience with the SkinLand community and claim rewards!</p>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-3">Service Quality</label>
                {renderStars(rating, 'md', true, setRating)}
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-2">Your Review</label>
                <textarea 
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="w-full bg-[#100a1d] border border-white/5 rounded-xl p-4 text-sm outline-none focus:border-purple-500 transition-all min-h-[120px] custom-scrollbar"
                  placeholder="Smooth trades, awesome UI, fast delivery..."
                ></textarea>
              </div>

              <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 py-4 rounded-xl font-black uppercase tracking-widest transition-all shadow-lg shadow-purple-500/20 btn-glow">
                Submit Review
              </button>
            </form>
          </div>
        </div>

        {/* REVIEWS GRID */}
        <div className="lg:col-span-2">
          <div className="columns-1 md:columns-2 gap-6 space-y-6">
            {reviewsList.map(r => (
              <div key={r.id} className="bg-[#150d26] border border-white/5 p-6 rounded-3xl break-inside-avoid hover:border-purple-500/30 transition-all card-hover-glow">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-4 items-center">
                    <img src={r.avatar} alt="Avatar" className="w-12 h-12 rounded-xl object-cover" />
                    <div>
                      <p className="font-bold text-white flex items-center gap-2">
                        {r.name} 
                        <span className="text-[9px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded font-black uppercase tracking-wider" title="Verified Trader">Verified</span>
                      </p>
                      <p className="text-[10px] text-gray-500 font-bold tracking-widest uppercase">{r.time}</p>
                    </div>
                  </div>
                  {renderStars(r.rating, 'sm')}
                </div>
                
                <p className="text-sm text-gray-300 italic mb-4 leading-relaxed">"{r.text}"</p>
                
                <div className="flex items-center gap-3 bg-[#100a1d] p-3 rounded-xl border border-white/5">
                  <div className="w-8 h-8 bg-black/40 rounded flex items-center justify-center text-lg shadow-inner">🗡️</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">Successful Trade</p>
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
