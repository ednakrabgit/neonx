import React from 'react';
import { TabType } from '../types.ts';
import { MessageSquare, HelpCircle, FileText, Globe, AlertCircle, Database } from 'lucide-react';

interface TabNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  isAdmin: boolean;
}

export default function TabNavigation({ activeTab, onTabChange, isAdmin }: TabNavigationProps) {
  const allTabs = [
    { id: TabType.CHAT, label: 'ถามตอบด้วย AI', fullLabel: 'ถามตอบด้วย AI (Chat Assistant)', icon: MessageSquare },
    { id: TabType.FAQ, label: 'คำถามพบบ่อย', fullLabel: 'คำถามที่พบบ่อย (FAQ)', icon: HelpCircle },
    { id: TabType.DOCS, label: 'คลังเอกสาร', fullLabel: 'คลังเอกสาร & สื่อการอบรม', icon: FileText },
    { id: TabType.WEB, label: 'ฐานข้อมูลเว็บ', fullLabel: 'ฐานข้อมูลเว็บไซต์', icon: Globe },
    { id: TabType.REPORT, label: 'รายงานตอบไม่ได้', fullLabel: 'รายงานคำถามที่ AI ตอบไม่ได้', icon: AlertCircle },
    { id: TabType.ADMIN, label: 'จัดการแชท', fullLabel: 'จัดการแชท (Admin)', icon: Database },
  ];

  // Filter tabs based on admin status
  const visibleTabs = isAdmin 
    ? allTabs 
    : allTabs.filter(tab => [TabType.CHAT, TabType.FAQ, TabType.DOCS].includes(tab.id));

  return (
    <div className="bg-white rounded-xl shadow-sm p-1.5 sm:p-2 flex items-center justify-between border border-slate-200 flex-shrink-0 gap-2 overflow-hidden">
      
      {/* Horizontal Scrollable Tabs Container */}
      <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar py-0.5 w-full flex-1">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 flex-shrink-0 cursor-pointer ${
                isActive 
                  ? 'bg-[#0033A2] text-white shadow-md border-b-2 border-[#FCAF17]' 
                  : 'text-slate-600 hover:bg-blue-50/60 hover:text-[#0033A2]'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-[#FCAF17]' : 'text-slate-400 group-hover:text-[#0033A2]'} />
              <span className="inline sm:hidden">{tab.label}</span>
              <span className="hidden sm:inline">{tab.fullLabel}</span>
            </button>
          );
        })}
      </div>
      
      {/* Admin Portal Badge */}
      {isAdmin && (
        <div className="hidden md:flex px-3 py-1.5 bg-[#FCAF17]/15 border border-[#FCAF17]/60 rounded-lg items-center gap-1.5 flex-shrink-0">
          <div className="w-2 h-2 rounded-full bg-[#FCAF17] animate-pulse"></div>
          <span className="text-[#011B4D] text-xs font-bold whitespace-nowrap">แอดมินพอร์ทัล: Active</span>
        </div>
      )}
    </div>
  );
}