import React from 'react';
import { Clock, User, LogOut, ShieldCheck } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onUserClick: () => void;
}

export default function Header({ isAdmin, onUserClick }: HeaderProps) {
  // Mock date for UI consistency with screenshot
  const currentDate = "22 ก.ค. 2569";

  return (
    <header className="bg-[#012b70] text-white py-2.5 sm:py-3 shadow-md z-10 relative flex-shrink-0">
      <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 flex justify-between items-center gap-2">
        
        {/* Title Section */}
        <div className="flex flex-col min-w-0">
          <span className="text-yellow-400 text-[10px] sm:text-xs font-semibold bg-yellow-400/20 px-1.5 py-0.5 rounded w-fit mb-0.5 truncate">
            ระบบผู้ช่วยสำหรับตัวแทน/นายหน้า
          </span>
          <h1 className="text-sm sm:text-lg md:text-xl font-bold tracking-wide truncate">
            ศูนย์ฝึกอบรมและพัฒนานักประกันภัย
          </h1>
        </div>

        {/* Action & Status Badges */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          
          {/* Date Badge - Hidden on small mobile to save space */}
          <div className="hidden md:flex items-center gap-1.5 bg-[#011b4d] px-3 py-1.5 rounded-full text-xs border border-blue-800">
            <Clock size={13} className="text-gray-300" />
            <span className="text-gray-200">วันพุธที่ 22 กรกฎาคม 2569</span>
          </div>

          {/* Compact Date for Mobile */}
          <div className="flex md:hidden items-center gap-1 bg-[#011b4d] px-2 py-1 rounded-full text-[11px] border border-blue-800">
            <Clock size={11} className="text-gray-300" />
            <span className="text-gray-200">{currentDate}</span>
          </div>
          
          {/* AI Engine Status Badge */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#011b4d] px-2 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs border border-blue-800">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-400 animate-pulse"></div>
            <span className="text-green-400 font-medium whitespace-nowrap">
              AI <span className="hidden sm:inline">Engine</span>: Active
            </span>
          </div>

          {/* User / Admin Toggle Button */}
          <button 
            onClick={onUserClick}
            title={isAdmin ? "ออกจากระบบ Admin" : "เข้าสู่ระบบ Admin"}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white transition-all shadow-inner hover:scale-105 active:scale-95 ${
              isAdmin ? 'bg-red-500 hover:bg-red-600' : 'bg-orange-400 hover:bg-orange-500'
            }`}
          >
            {isAdmin ? <LogOut size={16} className="ml-0.5" /> : <User size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}