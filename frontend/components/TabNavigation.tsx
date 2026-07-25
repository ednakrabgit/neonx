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
    <div className="bg-white rounded-xl shadow-sm p-1.5 sm:p-2 flex items-center justify-between border border-gray-200 flex-shrink-0 gap-2 overflow-hidden">
      
      {/* Horizontal Scrollable Tabs Container */}
      <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap no-scrollbar py-0.5 w-full flex-1">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 flex-shrink-0 ${
                isActive 
                  ? 'bg-[#003399] text-white shadow-sm font-semibold' 
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon size={15} className={isActive ? 'text-white' : 'text-gray-500'} />
              <span className="inline sm:hidden">{tab.label}</span>
              <span className="hidden sm:inline">{tab.fullLabel}</span>
            </button>
          );
        })}
      </div>
      
      {/* Admin Badge */}
      {isAdmin && (
        <div className="hidden md:flex px-3 py-1.5 bg-orange-50 border border-orange-200 rounded-lg items-center gap-1.5 flex-shrink-0">
          <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
          <span className="text-orange-700 text-xs font-semibold whitespace-nowrap">แอดมินพอร์ทัล: Active</span>
        </div>
      )}
    </div>
  );
}