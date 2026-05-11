import { API_BASE } from '../config/api';
// src/components/WithdrawModal.tsx
import React, { useState } from 'react';

import { X, AlertCircle, Landmark, Info } from 'lucide-react';
import toast from 'react-hot-toast';

interface WithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onSuccess: (updatedUser: any) => void;
}

const WithdrawModal: React.FC<WithdrawModalProps> = ({ isOpen, onClose, user, onSuccess }) => {
  const [method, setMethod] = useState<'bank' | 'mastercard' | 'visa' | 'skrill' | 'neteller' | 'crypto'>('bank');
  const [amount, setAmount] = useState('');
  
  // States - Shared
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  
  // States - Bank
  const [bankName, setBankName] = useState('Vietcombank');
  const [accountNumber, setAccountNumber] = useState('');

  // States - Card (Visa/Mastercard)
  const [cardNumber, setCardNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [dob, setDob] = useState('');

  // States - E-Wallet (Skrill/Neteller)
  const [walletEmail, setWalletEmail] = useState('');

  // States - Crypto
  const [cryptoNetwork, setCryptoNetwork] = useState('USDT-TRC20');
  const [cryptoAddress, setCryptoAddress] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !user) return null;

  const withdrawable = parseFloat(user.withdrawable_balance || 0);
  const numAmount = parseFloat(amount) || 0;


  const getMethodConfig = (m: string) => {
    switch (m) {
      case 'visa':
      case 'mastercard':
        return { min: 10.00, feePercent: 0.05 }; 
      case 'skrill':
      case 'neteller':
        return { min: 10.00, feePercent: 0.03 }; 
      case 'crypto':
        return { min: 20.00, feePercent: 0.02 }; 
      case 'bank':
      default:
        return { min: 10.00, feePercent: 0.01 }; 
    }
  };

  const config = getMethodConfig(method);
  const transactionFee = numAmount > 0 ? numAmount * config.feePercent : 0;
  const receiveAmount = numAmount > 0 ? numAmount - transactionFee : 0;

  const isAmountError = numAmount > 0 && numAmount < config.min;
  const isOverBalance = numAmount > withdrawable;

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val === '' || parseFloat(val) >= 0) setAmount(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
    if (e.key === '0' && amount === '') e.preventDefault();
  };

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const onlyNums = e.target.value.replace(/\D/g, '').substring(0, 16);
    const formatted = onlyNums.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '').substring(0, 4);
    if (val.length >= 3) {
      val = val.substring(0, 2) + '/' + val.substring(2, 4);
    }
    setExpiryDate(val);
  };

  const handleDobChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '').substring(0, 8); 
    if (val.length > 4) {
      val = val.substring(0, 2) + '/' + val.substring(2, 4) + '/' + val.substring(4, 8);
    } else if (val.length > 2) {
      val = val.substring(0, 2) + '/' + val.substring(2, 4);
    }
    setDob(val);
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numAmount < config.min) return toast.error(`Minimum is $${config.min.toFixed(2)}`);
    if (numAmount > withdrawable) return toast.error("Insufficient balance");

    let finalDetails = '';
    if (method === 'bank') {
      if (!firstName || !lastName || !accountNumber) return toast.error("Missing fields");
      finalDetails = `BANK: ${bankName} | NAME: ${lastName} ${firstName} | ACC: ${accountNumber}`;
    } else if (method === 'visa' || method === 'mastercard') {
      if (!firstName || !lastName || !cardNumber || !expiryDate || !dob) return toast.error("Missing fields");
      finalDetails = `${method.toUpperCase()} | NAME: ${firstName} ${lastName} | NO: ${cardNumber} | EXP: ${expiryDate} | DOB: ${dob}`;
    } else if (method === 'skrill' || method === 'neteller') {
      if (!walletEmail) return toast.error("Email required");
      finalDetails = `${method.toUpperCase()}: ${walletEmail}`;
    } else {
      if (!cryptoAddress) return toast.error("Wallet address required");
      finalDetails = `CRYPTO: ${cryptoNetwork} | ADDR: ${cryptoAddress}`;
    }

    // ĐÃ CẬP NHẬT: Gắn thông tin thực nhận vào cuối chuỗi details để gửi cho Admin
    finalDetails += ` || DEDUCTED: $${numAmount.toFixed(2)} | PAYOUT: $${receiveAmount.toFixed(2)} (Fee: ${config.feePercent * 100}%)`;

    setIsSubmitting(true);
    try {
      // Đảm bảo ở đây gọi đúng IP server của bạn
      const res = await fetch(`${API_BASE}/api/withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ amount: numAmount, method, bankInfo: finalDetails })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        onSuccess(data.user);
        onClose();
        // Reset states
        setAmount(''); setFirstName(''); setLastName(''); setAccountNumber(''); setCardNumber(''); setExpiryDate(''); setDob(''); setWalletEmail(''); setCryptoAddress('');
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error("Network error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const StatRow = ({ label, value, valueColor = "text-white", hint = "" }: { label: string, value: string, valueColor?: string, hint?: string }) => (
    <div className="flex items-center text-[11px] font-bold mb-3">
      <span className="text-gray-400 uppercase tracking-widest flex items-center gap-1">
        {label} {(label.includes('Fee') || label.includes('Receive')) && <span title={hint}><Info size={10} className="opacity-50 cursor-help"/></span>}
      </span>
      <div className="flex-1 border-b border-dotted border-white/10 mx-3"></div>
      <span className={`${valueColor} font-mono`}>{value}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#17102b] w-full max-w-[900px] rounded-2xl border border-white/10 shadow-2xl flex flex-col md:flex-row overflow-hidden max-h-[90vh]">
        
        {/* SIDEBAR METHODS */}
        <div className="w-full md:w-[320px] bg-[#100a1d] p-6 border-r border-white/5 overflow-y-auto">
          <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4">Payment Method</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'bank', icon: <Landmark size={20}/>, label: 'Bank', fee: '1%' },
              { id: 'visa', icon: <span className="text-xl italic font-black">VISA</span>, label: 'Visa', fee: '5%' },
              { id: 'mastercard', icon: <div className="flex"><div className="w-5 h-5 rounded-full bg-red-500 opacity-80"></div><div className="w-5 h-5 rounded-full bg-yellow-500 opacity-80 -ml-3"></div></div>, label: 'Mastercard', fee: '5%' },
              { id: 'crypto', icon: <span className="text-lg">₿</span>, label: 'Crypto', fee: '2%' },
              { id: 'skrill', icon: <span className="text-lg font-bold">S</span>, label: 'Skrill', fee: '3%' },
              { id: 'neteller', icon: <span className="text-lg font-bold text-[#82c613]">N</span>, label: 'Neteller', fee: '3%' }
            ].map((m) => (
              <button 
                key={m.id} 
                onClick={() => setMethod(m.id as any)}
                className={`relative h-20 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${method === m.id ? 'bg-purple-600/20 border-purple-500 text-white' : 'bg-[#150d26] border-white/5 text-gray-500 hover:text-gray-300'}`}
              >
                {/* Badge báo % phí trên icon */}
                <span className="absolute top-1 right-1 text-[8px] font-black bg-white/10 px-1.5 py-0.5 rounded text-gray-400">Fee {m.fee}</span>
                {m.icon}
                <span className="text-[9px] font-black uppercase tracking-widest">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* FORM CONTENT */}
        <div className="flex-1 flex flex-col bg-[#140b20]">
          <div className="flex justify-between items-center p-6">
            <h2 className="text-xl font-black uppercase tracking-tighter italic">Withdrawal Details</h2>
            <button onClick={onClose} className="text-gray-500 hover:text-white"><X size={24}/></button>
          </div>

          <form onSubmit={handleSubmit} className="p-8 pt-0 overflow-y-auto custom-scrollbar space-y-6">
            <div>
              <label className="block text-[11px] font-black text-gray-500 uppercase mb-2">Amount to Withdraw</label>
              <div className="bg-[#100a1d] rounded-xl p-4 flex items-center border border-white/5 focus-within:border-purple-500 transition-all">
                <span className={`text-3xl font-mono mr-2 ${isOverBalance ? 'text-red-500' : 'text-green-400'}`}>$</span>
                <input 
                  type="number" step="0.01" value={amount} onKeyDown={handleKeyDown} onChange={handleAmountChange} required
                  placeholder="0.00"
                  className={`w-full bg-transparent font-mono text-3xl outline-none ${isOverBalance ? 'text-red-500' : 'text-green-400'}`}
                />
              </div>
              {isOverBalance && <p className="text-red-500 text-[9px] font-black mt-2 uppercase tracking-widest">Exceeds withdrawable balance</p>}
              {isAmountError && <p className="text-red-500 text-[9px] font-black mt-2 uppercase tracking-widest">Minimum withdrawal is ${config.min}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                <StatRow label="Withdrawable" value={`$${withdrawable.toFixed(2)}`} valueColor="text-blue-400"/>
                <StatRow label="Processing Fee" hint={`${config.feePercent * 100}% of withdrawal amount`} value={`$${transactionFee.toFixed(2)}`} valueColor="text-red-400"/>
                <StatRow label="Total Payout" value={`$${receiveAmount.toFixed(2)}`} valueColor="text-green-400"/>
              </div>
              
              <div className="space-y-3">
                {/* FIRST & LAST NAME */}
                {method !== 'crypto' && (
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={firstName} 
                      onChange={e => setFirstName(e.target.value.replace(/\d/g, ''))} 
                      required 
                      placeholder="FIRST NAME" 
                      className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] uppercase outline-none focus:border-purple-500" 
                    />
                    <input 
                      type="text" 
                      value={lastName} 
                      onChange={e => setLastName(e.target.value.replace(/\d/g, ''))} 
                      required 
                      placeholder="LAST NAME" 
                      className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] uppercase outline-none focus:border-purple-500" 
                    />
                  </div>
                )}

                {method === 'bank' && (
                  <>
                    <select value={bankName} onChange={e => setBankName(e.target.value)} className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none focus:border-purple-500 text-gray-300">
                      <option value="Vietcombank">Vietcombank</option>
                      <option value="Techcombank">Techcombank</option>
                      <option value="MBBank">MB Bank</option>
                      <option value="ACB">ACB Bank</option>
                    </select>
                    <input type="text" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} required placeholder="ACCOUNT NUMBER" className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none focus:border-purple-500" />
                  </>
                )}

                {(method === 'visa' || method === 'mastercard') && (
                  <>
                    <input 
                      type="text" 
                      value={cardNumber} 
                      onChange={handleCardNumberChange} 
                      maxLength={19}
                      required 
                      placeholder="CARD NUMBER (16 DIGITS)" 
                      className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] font-mono outline-none focus:border-purple-500" 
                    />
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={expiryDate} 
                        onChange={handleExpiryChange} 
                        maxLength={5} 
                        required 
                        placeholder="MM/YY" 
                        className="flex-1 bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none focus:border-purple-500" 
                      />
                      <input 
                         type="text" 
                         value={dob} 
                         onChange={handleDobChange} 
                         maxLength={10}
                         required 
                         placeholder="DD/MM/YYYY" 
                         className="flex-1 bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none focus:border-purple-500" 
                      />
                    </div>
                  </>
                )}

                {(method === 'skrill' || method === 'neteller') && (
                  <input type="email" value={walletEmail} onChange={e => setWalletEmail(e.target.value)} required placeholder="WALLET EMAIL" className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none focus:border-purple-500" />
                )}

                {method === 'crypto' && (
                  <>
                    <select value={cryptoNetwork} onChange={e => setCryptoNetwork(e.target.value)} className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] outline-none mb-2">
                      <option value="USDT-TRC20">USDT (TRC-20)</option>
                      <option value="BTC">Bitcoin (BTC)</option>
                      <option value="LTC">Litecoin (LTC)</option>
                    </select>
                    <input type="text" value={cryptoAddress} onChange={e => setCryptoAddress(e.target.value)} required placeholder="WALLET ADDRESS" className="w-full bg-[#100a1d] border border-white/5 rounded-lg p-3 text-[11px] font-mono outline-none focus:border-purple-500" />
                  </>
                )}
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting || isAmountError || isOverBalance || !amount}
              className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-500 py-4 rounded-xl font-black uppercase tracking-widest transition-all shadow-lg shadow-purple-500/10"
            >
              {isSubmitting ? 'Processing...' : 'Request Withdrawal'}
            </button>

            <div className="flex gap-2 p-4 bg-orange-500/5 border border-orange-500/10 rounded-xl">
              <AlertCircle size={14} className="text-orange-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-gray-500 font-medium">Please ensure all payment details are correct. Incorrect information may lead to permanent loss of funds.</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default WithdrawModal;