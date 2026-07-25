import React from 'react';
import { Clock, User, LogOut, ShieldCheck, Shield } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onUserClick: () => void;
}

export default function Header({ isAdmin, onUserClick }: HeaderProps) {
  const currentDate = "22 ก.ค. 2569";

  return (
    <header className="bg-gradient-to-r from-[#0033A2] via-[#012B70] to-[#011B4D] text-white py-2.5 sm:py-3 shadow-lg z-10 relative flex-shrink-0 border-b border-[#FCAF17]/30">
      <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 flex justify-between items-center gap-2">
        
        {/* Brand & Title Section */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* Viriyah Lotus Shield Emblem Badge */}
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0033A2] border-2 border-[#FCAF17] flex items-center justify-center text-[#FCAF17] shadow-md flex-shrink-0">
            <Shield size={22} className="fill-[#FCAF17] stroke-[#0033A2] stroke-[1.5]" />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[#FCAF17] text-[10px] sm:text-xs font-bold bg-[#FCAF17]/15 px-2 py-0.5 rounded border border-[#FCAF17]/30 w-fit truncate">
                วิริยะประกันภัย • ศูนย์ฝึกอบรม
              </span>
              <span className="hidden lg:inline text-blue-200 text-[11px] font-medium italic">
                "ความเป็นธรรม คือ นโยบาย"
              </span>
            </div>
            <h1 className="text-sm sm:text-lg md:text-xl font-bold tracking-wide truncate text-white">
              ศูนย์ฝึกอบรมและพัฒนานักประกันภัย
            </h1>
          </div>
        </div>

        {/* Action & Status Badges */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          
          {/* Date Badge - Hidden on small mobile to save space */}
          <div className="hidden md:flex items-center gap-1.5 bg-[#011B4D]/80 px-3 py-1.5 rounded-full text-xs border border-blue-700/60 shadow-inner">
            <Clock size={13} className="text-[#FCAF17]" />
            <span className="text-gray-100 font-medium">วันพุธที่ 22 กรกฎาคม 2569</span>
          </div>

          {/* Compact Date for Mobile */}
          <div className="flex md:hidden items-center gap-1 bg-[#011B4D]/80 px-2 py-1 rounded-full text-[11px] border border-blue-700/60">
            <Clock size={11} className="text-[#FCAF17]" />
            <span className="text-gray-100">{currentDate}</span>
          </div>
          
          {/* AI Engine Status Badge */}
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#011B4D]/80 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs border border-emerald-500/40">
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