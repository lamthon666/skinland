// src/components/FloatBar.tsx
import React from 'react';

interface FloatBarProps {
  value: number;
}

export const getFloatColor = (float: number) => {
  if (float <= 0.07) return '#4ade80'; // FN
  if (float <= 0.15) return '#84cc16'; // MW
  if (float <= 0.38) return '#eab308'; // FT
  if (float <= 0.45) return '#f97316'; // WW
  return '#ef4444'; // BS
};

const FloatBar: React.FC<FloatBarProps> = ({ value }) => {
  const percentage = value * 100;
  
  return (
    <div className="w-full flex flex-col gap-1">
      {/* Hiển thị số float nhỏ phía trên */}
      <div className="flex justify-between items-center px-1">
         <span className="text-[9px] font-mono text-gray-400">{value.toFixed(15)}</span>
      </div>

      <div className="w-full h-[4px] bg-gray-900 rounded-full relative overflow-hidden flex">
        {/* Dải màu nền phân chia các độ mòn */}
        <div className="h-full bg-green-500" style={{ width: '7%' }}></div>
        <div className="h-full bg-green-400" style={{ width: '8%' }}></div>
        <div className="h-full bg-yellow-500" style={{ width: '23%' }}></div>
        <div className="h-full bg-orange-500" style={{ width: '7%' }}></div>
        <div className="h-full bg-red-500" style={{ width: '55%' }}></div>

        {/* Kim chỉ vị trí Float (Vạch trắng) */}
        <div 
          className="absolute h-full w-[2px] bg-white shadow-[0_0_5px_white] transition-all duration-500"
          style={{ left: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

export default FloatBar;