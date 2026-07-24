import React from 'react';
import { Clock, User, LogOut } from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  onUserClick: () => void;
}

export default function Header({ isAdmin, onUserClick }: HeaderProps) {
  // Mock date for UI consistency with screenshot
  const currentDate = "วันพุธที่ 22 กรกฎาคม 2569";

  return (
    <header className="bg-[#012b70] text-white py-3 shadow-md z-10 relative">
      <div className="w-full max-w-[1400px] mx-auto px-4 flex justify-between items-center">
        <div className="flex flex-col">
          <span className="text-yellow-400 text-xs font-semibold bg-yellow-400/20 px-2 py-0.5 rounded w-fit mb-1">
            ระบบผู้ช่วยสำหรับตัวแทน/นายหน้า
          </span>
          <h1 className="text-xl font-bold tracking-wide">ศูนย์ฝึกอบรมและพัฒนานักประกันภัย</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-[#011b4d] px-3 py-1.5 rounded-full text-sm border border-blue-800">
            <Clock size={14} className="text-gray-300" />
            <span className="text-gray-200">{currentDate}</span>
          </div>
          
          <div className="flex items-center gap-2 bg-[#011b4d] px-3 py-1.5 rounded-full text-sm border border-blue-800">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
            <span className="text-green-400 font-medium">AI Engine: Active</span>
          </div>

          <button 
            onClick={onUserClick}
            title={isAdmin ? "ออกจากระบบ Admin" : "เข้าสู่ระบบ Admin"}
            className={`w-9 h-9 rounded-full flex items-center justify-center text-white transition-colors shadow-inner ${
              isAdmin ? 'bg-red-500 hover:bg-red-600' : 'bg-orange-400 hover:bg-orange-500'
            }`}
          >
            {isAdmin ? <LogOut size={18} className="ml-0.5" /> : <User size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}