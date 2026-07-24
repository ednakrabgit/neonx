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
    { id: TabType.CHAT, label: 'ถามตอบด้วย AI (Chat Assistant)', icon: MessageSquare },
    { id: TabType.FAQ, label: 'คำถามที่พบบ่อย (FAQ)', icon: HelpCircle },
    { id: TabType.DOCS, label: 'คลังเอกสาร & สื่อการอบรม', icon: FileText },
    { id: TabType.WEB, label: 'ฐานข้อมูลเว็บไซต์', icon: Globe },
    { id: TabType.REPORT, label: 'รายงานคำถามที่ AI ตอบไม่ได้', icon: AlertCircle },
    { id: TabType.ADMIN, label: 'จัดการแชท (Admin)', icon: Database },
  ];

  // Filter tabs based on admin status
  const visibleTabs = isAdmin 
    ? allTabs 
    : allTabs.filter(tab => [TabType.CHAT, TabType.FAQ, TabType.DOCS].includes(tab.id));

  return (
    <div className="bg-white rounded-xl shadow-sm p-2 flex items-center justify-between border border-gray-200">
      <div className="flex flex-wrap gap-1">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive 
                  ? 'bg-[#003399] text-white shadow-md' 
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-white' : 'text-gray-500'} />
              {tab.label}
            </button>
          );
        })}
      </div>
      
      {isAdmin && (
        <div className="px-4 py-2 bg-orange-50 border border-orange-200 rounded-lg flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
          <span className="text-orange-700 text-sm font-semibold">แอดมินพอร์ทัล: Active</span>
        </div>
      )}
    </div>
  );
}