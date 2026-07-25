import React from 'react';
import { Clock, User, LogOut } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onUserClick: () => void;
}

export default function Header({ isAdmin, onUserClick }: HeaderProps) {
  const currentDate = "22 ก.ค. 2569";

  return (
    <header className="bg-[#0033A2] text-white py-2.5 sm:py-3 shadow-md z-10 relative flex-shrink-0 border-b border-[#FCAF17]/30">
      <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 flex justify-between items-center gap-2">
        
        {/* Title Section */}
        <div className="flex flex-col min-w-0">
          <span className="text-[#FCAF17] text-[10px] sm:text-xs font-semibold bg-[#FCAF17]/15 px-2 py-0.5 rounded border border-[#FCAF17]/30 w-fit mb-0.5 truncate">
            ระบบผู้ช่วยสำหรับตัวแทน/นายหน้า
          </span>
          <h1 className="text-sm sm:text-lg md:text-xl font-bold tracking-wide truncate text-white">
            ศูนย์ฝึกอบรมและพัฒนานักประกันภัย
          </h1>
        </div>

        {/* Action & Status Badges */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          
          {/* Date Badge - Hidden on small mobile to save space */}
          <div className="hidden md:flex items-center gap-1.5 bg-[#011B4D] px-3 py-1.5 rounded-full text-xs border border-blue-700/60 shadow-inner">
            <Clock size={13} className="text-[#FCAF17]" />
            <span className="text-gray-100 font-medium">วันพุธที่ 22 กรกฎาคม 2569</span>
          </div>

          {/* Compact Date for Mobile */}
          <div className="flex md:hidden items-center gap-1 bg-[#011B4D] px-2 py-1 rounded-full text-[11px] border border-blue-700/60">
            <Clock size={11} className="text-[#FCAF17]" />
            <span className="text-gray-100">{currentDate}</span>
          </div>
          
          {/* AI Engine Status Badge */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#011B4D] px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs border border-emerald-500/40">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
            <span className="text-emerald-300 font-semibold whitespace-nowrap">
              AI Engine <span className="hidden sm:inline">Active</span>
            </span>
          </div>

          {/* User / Admin Toggle Button */}
          <button 
            onClick={onUserClick}
            title={isAdmin ? "ออกจากระบบ Admin" : "เข้าสู่ระบบ Admin"}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white transition-all shadow-md hover:scale-105 active:scale-95 border ${
              isAdmin 
                ? 'bg-red-600 hover:bg-red-700 border-red-400' 
                : 'bg-[#FCAF17] hover:bg-[#e59e10] text-[#011B4D] border-[#FCAF17]'
            }`}
          >
            {isAdmin ? <LogOut size={16} className="ml-0.5" /> : <User size={18} className="text-[#011B4D]" />}
          </button>
        </div>
      </div>
    </header>
  );
}