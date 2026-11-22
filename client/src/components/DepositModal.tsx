import { API_BASE } from '../config/api';
// src/components/DepositModal.tsx
import React, { useState, useEffect } from 'react';

import { useApp } from '../context/AppContext';

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DepositModal: React.FC<DepositModalProps> = ({ isOpen, onClose }) => {
  const { user } = useApp();
  const [method, setMethod] = useState<'card' | 'crypto' | 'paypal' | 'bank'>('bank');
  const [amount, setAmount] = useState<string>('');
  const [step, setStep] = useState<'input' | 'bank_instruction' | 'crypto_instruction' | 'success'>('input');
  
  // State copy
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [copiedVnd, setCopiedVnd] = useState(false);
  
  // State for invoice proof upload & memo code
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [memoCode, setMemoCode] = useState<string>('');

  // Dynamic exchange rate
  const [exchangeRate, setExchangeRate] = useState<number>(25500); 
  
  useEffect(() => {
    if (isOpen) {
      fetch(`${API_BASE}/api/settings/exchange-rate`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setExchangeRate(data.rate);
          }
        })
        .catch(err => console.error("Error retrieving exchange rates:", err));
    }
  }, [isOpen]);

  useEffect(() => {
    const handleDepositSuccess = () => {
      setStep('success');
    };
    window.addEventListener('deposit-success', handleDepositSuccess);
    return () => window.removeEventListener('deposit-success', handleDepositSuccess);
  }, []);

  const WALLET_ADDRESS = "TGurT2AXmUnyYExePUEZu9bR66cQBaYc76";
  
  const BANK_DETAILS = {
    bankId: "MB", 
    bank: "MB Bank",
    number: "0374930208",
    name: "TRUONG PHUC LAM"
  };

  if (!isOpen) return null;

  const quickAmounts = [10, 50, 100, 250, 500];

  const handlePayClick = () => {
    if (Number(amount) > 0) {
      if (method === 'crypto') {
        const randomCode = 'SKL' + Math.floor(100000 + Math.random() * 900000);
        setMemoCode(randomCode);
        setStep('crypto_instruction');
      } else {
        setMemoCode(`SKINLAND NAP ${user?.id}`);
        setStep('bank_instruction');
      }
    }
  };

  const handleCopy = (text: string, type: 'address' | 'amount' | 'memo' | 'vnd') => {
    navigator.clipboard.writeText(text);
    if (type === 'address') {
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    } else if (type === 'amount') {
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    } else if (type === 'memo') {
      setCopiedMemo(true);
      setTimeout(() => setCopiedMemo(false), 2000);
    } else if (type === 'vnd') {
      setCopiedVnd(true);
      setTimeout(() => setCopiedVnd(false), 2000);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setProofFile(e.target.files[0]);
    }
  };

  // Validate input on change - prevent negative or paste issues
  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === '') {
      setAmount('');
    } else {
      const num = parseFloat(val);
      // Only update if positive and within bounds (max 1 million)
      if (num > 0 && num < 1000000) {
        setAmount(val);
      }
    }
  };

  // Block forbidden characters on keydown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const forbiddenKeys = ['-', '+', 'e', 'E'];
    if (forbiddenKeys.includes(e.key)) {
      e.preventDefault();
    }
    // Prevent typing 0 as first digit if empty
    if (e.key === '0' && amount === '') {
      e.preventDefault();
    }
  };

  const handleSubmitProof = async () => {
    if (!proofFile) return;
    setIsSubmitting(true);
    
    const formData = new FormData();
    formData.append('proof', proofFile);
    formData.append('amount', amount);
    formData.append('method', method);
    formData.append('memoCode', memoCode);

    try {
      const response = await fetch(`${API_BASE}/api/deposit`, {
        method: 'POST',
        credentials: 'include', 
        body: formData 
      });

      const data = await response.json();
      if (data.success) {
        setStep('success'); 
      } else {
        alert("Error: " + data.message); 
      }
    } catch (error) {
      console.error("Receipt upload error:", error);
      alert("Lost connection to server. Please try again!");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('input');
    setAmount('');
    setProofFile(null);
    setMemoCode('');
    onClose();
  };

  const cryptoAmount = amount ? (Number(amount) + 0.01).toFixed(2) : "0.00";
  const vndAmountRaw = amount ? Number(amount) * exchangeRate : 0;
  const formattedVnd = new Intl.NumberFormat('vi-VN').format(vndAmountRaw);

  const vietQrUrl = `https://img.vietqr.io/image/${BANK_DETAILS.bankId}-${BANK_DETAILS.number}-compact2.png?amount=${Math.round(vndAmountRaw)}&addInfo=${encodeURIComponent(memoCode)}&accountName=${encodeURIComponent(BANK_DETAILS.name)}`;

  const UploadSection = () => (
    <div className="mt-6 space-y-4">
      <div className="h-[1px] bg-white/10 w-full"></div>
      <h3 className="text-white font-black text-sm uppercase tracking-widest text-center">Payment Verification</h3>
      
      <div className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer overflow-hidden
        ${proofFile ? 'border-green-500 bg-green-500/10' : 'border-white/20 bg-black/20 hover:border-purple-500/50 hover:bg-purple-500/5'}`}
      >
        <input 
          type="file" accept="image/*" onChange={handleFileChange} 
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
        />
        {proofFile ? (
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mb-1 text-green-500 text-2xl font-black">✓</div>
            <p className="text-sm font-bold text-white truncate max-w-[200px]">{proofFile.name}</p>
            <p className="text-[10px] text-green-400 font-black uppercase tracking-widest">Receipt selected • Click to change</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mb-1 text-gray-400 text-xl font-bold">↑</div>
            <p className="text-sm font-bold text-gray-300">Upload Receipt / Proof of Transfer</p>
            <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">JPG, PNG screenshots (Max 5MB)</p>
          </div>
        )}
      </div>

      <button
        onClick={handleSubmitProof}
        disabled={!proofFile || isSubmitting}
        className={`w-full flex items-center justify-center gap-2 py-4 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all
          ${!proofFile ? 'bg-[#1a1235] text-gray-600 cursor-not-allowed border border-white/5' : 'bg-[#2eec71] text-black hover:bg-[#25c45e] shadow-[0_0_20px_rgba(46,236,113,0.3)] active:scale-95'}`}
      >
        {isSubmitting ? <><span className="inline-block w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></span> Submitting receipt...</> : 'Submit Receipt for Approval'}
      </button>
    </div>
  );

  const METHODS = [
    { id: 'crypto' as const, label: 'Crypto', symbol: '₿', activeColor: 'text-yellow-500' },
    { id: 'bank' as const, label: 'Bank', symbol: '🏦', activeColor: 'text-green-500' },
    { id: 'card' as const, label: 'Card', symbol: '💳', activeColor: 'text-[#00e5ff]' },
    { id: 'paypal' as const, label: 'E-Wallet', symbol: '👛', activeColor: 'text-[#00e5ff]' },
  ];

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className={`w-full rounded-2xl border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden transition-all max-h-[90vh] flex flex-col
        ${step === 'crypto_instruction' || step === 'bank_instruction' ? 'bg-[#1b1928] max-w-2xl' : 'bg-[#130d26] max-w-md'}`}
      >
        
        {step === 'input' && (
          <div className="overflow-y-auto custom-scrollbar">
            <div className="flex justify-between items-center p-6 border-b border-white/5 sticky top-0 bg-[#130d26] z-10">
              <h2 className="text-2xl font-[900] text-white uppercase tracking-tighter">Deposit Funds</h2>
              <button onClick={resetAndClose} className="text-gray-400 hover:text-white transition-colors text-2xl font-bold leading-none">✕</button>
            </div>

            <div className="p-6 space-y-8">
              <div>
                <p className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-3">Payment Method</p>
                <div className="grid grid-cols-4 gap-3">
                  {METHODS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMethod(m.id)}
                      className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all duration-300
                        ${method === m.id 
                          ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_15px_rgba(168,85,247,0.3)] text-white' 
                          : 'border-white/5 bg-[#1a1235] text-gray-500 hover:border-white/20 hover:text-gray-300'}`}
                    >
                      <span className={`text-2xl ${method === m.id ? m.activeColor : ''}`}>{m.symbol}</span>
                      <span className="text-[9px] font-black uppercase tracking-wider">{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-black text-gray-500 uppercase tracking-widest mb-3">Amount (USD)</p>
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {quickAmounts.map(val => (
                    <button
                      key={val}
                      onClick={() => setAmount(val.toString())}
                      className={`py-2 rounded-lg font-black text-sm transition-colors border
                        ${amount === val.toString() ? 'bg-purple-600 border-purple-500 text-white' : 'bg-[#1a1235] border-white/5 text-gray-400 hover:bg-white/5 hover:text-white'}`}
                    >
                      ${val}
                    </button>
                  ))}
                </div>
                <div className={`relative flex items-center bg-[#1a1235] rounded-xl border-2 overflow-hidden ${amount ? 'border-purple-500' : 'border-white/5'}`}>
                  <span className="absolute left-4 text-gray-400 font-black text-lg">$</span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onKeyDown={handleKeyDown}
                    onChange={handleAmountChange}
                    placeholder="Enter amount"
                    className="w-full bg-transparent text-white font-[900] text-lg pl-10 pr-12 py-4 outline-none placeholder:text-gray-600"
                  />
                </div>
                {amount && method === 'bank' && (
                  <p className="text-right text-xs text-gray-500 font-bold mt-2 tracking-widest">
                    ≈ {new Intl.NumberFormat('vi-VN').format(Number(amount) * exchangeRate)} VND
                  </p>
                )}
              </div>

              <button
                onClick={handlePayClick}
                disabled={!amount || Number(amount) <= 0}
                className={`w-full flex items-center justify-center gap-2 py-4 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all
                  ${!amount || Number(amount) <= 0 ? 'bg-[#1a1235] text-gray-600 cursor-not-allowed border border-white/5' : 'bg-white text-black hover:bg-gray-200 shadow-[0_0_20px_rgba(255,255,255,0.3)] active:scale-95'}`}
              >
                Continue ${amount || '0'} <span className="text-lg">→</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CRYPTO INTERFACE */}
        {step === 'crypto_instruction' && (
          <div className="text-gray-200 flex flex-col h-full overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-white/5 shrink-0 bg-[#1b1928]">
              <button onClick={() => setStep('input')} className="flex items-center gap-2 text-gray-400 hover:text-white font-bold tracking-widest text-sm transition-colors">← BACK</button>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 bg-[#26a17b] rounded-full flex items-center justify-center text-white font-black text-xs relative">T<div className="absolute -bottom-1 -right-1 bg-red-500 w-3.5 h-3.5 rounded-full border border-[#1b1928] flex items-center justify-center"><span className="text-[7px] text-white">♦</span></div></div>
                <h2 className="text-lg font-black tracking-widest uppercase">USDT - TRC-20</h2>
              </div>
              <button onClick={resetAndClose} className="text-gray-400 hover:text-white transition-colors text-2xl font-bold leading-none">✕</button>
            </div>

            <div className="p-6 lg:p-8 space-y-6 overflow-y-auto custom-scrollbar">
              <div>
                <p className="text-sm font-medium text-gray-300 mb-2">Deposit Amount</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-[#12101a] py-4 px-6 rounded-xl border border-white/5 text-center"><span className="text-3xl font-black text-[#2eec71]">${amount}</span></div>
                  <div className="bg-[#242136] rounded-full p-1 border border-white/5"><span className="text-gray-500 text-sm font-bold">→</span></div>
                  <div className="flex-1 bg-[#12101a] py-4 px-6 rounded-xl border border-white/5 flex items-center justify-center gap-2">
                    <div className="w-6 h-6 bg-[#26a17b] rounded-full flex items-center justify-center text-white font-black text-xs">T</div>
                    <span className="text-3xl font-black text-[#2eec71]">≈{cryptoAmount}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <div className="bg-white p-2 rounded-xl shrink-0 self-start mx-auto sm:mx-0">
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${WALLET_ADDRESS}`} alt="QR Code" className="w-[120px] h-[120px]" />
                </div>
                <div className="flex-1 space-y-3">
                  <div className="bg-[#12101a] border border-white/5 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-300 font-bold mb-1">Please transfer exact amount:</p>
                      <span className="text-xl font-black text-[#2eec71]">{cryptoAmount} USDT</span>
                    </div>
                    <button onClick={() => handleCopy(cryptoAmount, 'amount')} className={`px-4 py-2 rounded-lg font-bold text-xs tracking-widest uppercase transition-colors ${copiedAmount ? 'bg-green-500 text-white' : 'bg-white text-[#4c3a6b] hover:bg-gray-200'}`}>
                      {copiedAmount ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="bg-[#12101a] border border-white/5 rounded-xl p-4 flex items-center justify-between">
                    <div className="pr-4 overflow-hidden">
                      <p className="text-xs text-gray-300 font-bold mb-1">to wallet address:</p>
                      <p className="text-sm font-bold text-[#2eec71] truncate">{WALLET_ADDRESS}</p>
                    </div>
                    <button onClick={() => handleCopy(WALLET_ADDRESS, 'address')} className={`px-4 py-2 rounded-lg font-bold text-xs tracking-widest uppercase transition-colors shrink-0 ${copiedAddress ? 'bg-green-500 text-white' : 'bg-white text-[#4c3a6b] hover:bg-gray-200'}`}>
                      {copiedAddress ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>
              <UploadSection />
            </div>
          </div>
        )}

        {/* STEP 2: BANK / CARD INTERFACE */}
        {step === 'bank_instruction' && (
          <div className="flex flex-col h-full overflow-hidden text-gray-200">
            <div className="flex justify-between items-center p-5 border-b border-white/5 shrink-0 bg-[#1b1928]">
              <button onClick={() => setStep('input')} className="flex items-center gap-2 text-gray-400 hover:text-white font-bold tracking-widest text-sm transition-colors">
                ← BACK
              </button>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center text-white font-black text-[10px] uppercase">VN</div>
                <h2 className="text-lg font-black tracking-widest uppercase">VN Bank Transfer</h2>
              </div>
              <button onClick={resetAndClose} className="text-gray-400 hover:text-white transition-colors text-2xl font-bold leading-none">
                ✕
              </button>
            </div>
            
            <div className="p-6 lg:p-8 space-y-6 overflow-y-auto custom-scrollbar">
              <div>
                <p className="text-sm font-medium text-gray-300 mb-2">Total Transfer Amount</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-[#12101a] py-4 px-6 rounded-xl border border-white/5 text-center flex flex-col items-center justify-center">
                    <span className="text-3xl font-black text-[#2eec71]">${amount}</span>
                  </div>
                  <div className="bg-[#242136] rounded-full p-1 border border-white/5"><span className="text-gray-500 text-sm font-bold">→</span></div>
                  <div className="flex-2 bg-[#12101a] py-4 px-6 rounded-xl border border-white/5 flex flex-col items-center justify-center gap-1 relative">
                    <span className="text-3xl font-black text-[#2eec71]">{formattedVnd} ₫</span>
                    <button 
                      onClick={() => handleCopy(vndAmountRaw.toString(), 'vnd')} 
                      className={`absolute right-4 px-3 py-1.5 rounded-lg font-bold text-[10px] tracking-widest uppercase transition-colors
                        ${copiedVnd ? 'bg-green-500 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    >
                      {copiedVnd ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 text-right mt-2 uppercase tracking-widest">Exchange Rate: 1 USD = {exchangeRate.toLocaleString('vi-VN')} ₫</p>
              </div>

              {(method === 'card' || method === 'paypal') ? (
                <div className="bg-yellow-500/10 border border-yellow-500/20 p-6 rounded-xl text-center space-y-3">
                  <span className="text-3xl">⚠️</span>
                  <p className="text-yellow-500 font-bold text-sm leading-relaxed">
                    Card/PayPal deposit is currently under maintenance. <br/> Please contact Admin via Discord to deposit manually.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="bg-white p-2 rounded-xl shrink-0 self-start mx-auto sm:mx-0 flex flex-col items-center">
                      <img 
                        src={vietQrUrl} 
                        alt="VietQR Code" 
                        className="w-[200px] h-[200px] object-contain"
                      />
                      <div className="mt-2 text-center flex items-center justify-center gap-1 text-[#1b1928] font-bold">
                         <span className="text-[10px] uppercase tracking-widest">Scan QR to pay</span>
                      </div>
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="bg-[#12101a] border border-white/5 rounded-xl p-4 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1">Bank & Account Name</p>
                          <p className="text-sm font-black text-white">{BANK_DETAILS.bank.toUpperCase()}</p>
                          <p className="text-xs font-bold text-gray-400">{BANK_DETAILS.name}</p>
                        </div>
                      </div>
                      
                      <div className="bg-[#12101a] border border-white/5 rounded-xl p-4 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1">Account Number</p>
                          <span className="text-xl font-black text-[#2eec71]">{BANK_DETAILS.number}</span>
                        </div>
                        <button onClick={() => handleCopy(BANK_DETAILS.number, 'address')} className={`px-4 py-2 rounded-lg font-bold text-xs tracking-widest uppercase transition-colors ${copiedAddress ? 'bg-green-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}>
                          {copiedAddress ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4 flex flex-col justify-center relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
                        <p className="text-[10px] text-purple-400 font-black uppercase tracking-widest mb-1">Transfer Memo / Note (Required)</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xl font-black text-white tracking-widest">{memoCode}</span>
                          <button onClick={() => handleCopy(memoCode, 'memo')} className={`px-4 py-2 rounded-lg font-bold text-xs tracking-widest uppercase transition-colors ${copiedMemo ? 'bg-green-500 text-white' : 'bg-purple-500 text-white hover:bg-purple-400'}`}>
                            {copiedMemo ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="mt-4 pt-3 border-t border-purple-500/20 text-xs text-purple-300 flex items-center gap-1.5 font-medium">
                          <span>📸</span> After transferring, upload your receipt screenshot below for Admin approval.
                        </div>
                      </div>
                    </div>
                  </div>

                  <UploadSection />
                </>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS SCREEN */}
        {step === 'success' && (
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-6 h-[400px]">
            <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center mb-2 animate-bounce text-green-500 text-5xl font-black shadow-[0_0_30px_rgba(34,197,94,0.4)]">
              ✓
            </div>
            <div>
              <h2 className="text-3xl font-[900] text-white uppercase tracking-tighter mb-2 text-shadow-glow">Deposit Request Submitted!</h2>
              <p className="text-gray-400 font-medium text-sm leading-relaxed max-w-[340px] mx-auto">
                Your deposit request with receipt has been submitted. Admin will verify and credit your balance within a few minutes.
              </p>
            </div>
            <button onClick={resetAndClose} className="w-full bg-white text-black hover:bg-gray-200 py-4 rounded-xl font-black text-sm tracking-[0.2em] uppercase transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] mt-auto">
              Done
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default DepositModal;