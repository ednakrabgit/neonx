import React from 'react';
import { TabType } from '../types.ts';
import { DEPLOY_BUILD_TIME } from '../version.ts';
import { 
  MessageSquare, 
  HelpCircle, 
  FileText, 
  Globe, 
  BarChart3, 
  AlertCircle, 
  Database,
  Layers,
  Settings
} from 'lucide-react';


interface TabNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  isAdmin: boolean;
}

export default function TabNavigation({ activeTab, onTabChange, isAdmin }: TabNavigationProps) {
  // Row 1: Core Services & Knowledge Base
  const row1Tabs = [
    { id: TabType.CHAT, label: 'ถามตอบ AI', fullLabel: 'ถามตอบด้วย AI (Chat Assistant)', icon: MessageSquare, adminOnly: false },
    { id: TabType.FAQ, label: 'คำถามพบบ่อย', fullLabel: 'คำถามที่พบบ่อย (FAQ)', icon: HelpCircle, adminOnly: false },
    { id: TabType.DOCS, label: 'คลังเอกสาร', fullLabel: 'คลังเอกสาร & สื่อการอบรม', icon: FileText, adminOnly: false },
    { id: TabType.WEB, label: 'ฐานข้อมูลเว็บ', fullLabel: 'ฐานข้อมูลเว็บไซต์ (Web Sources)', icon: Globe, adminOnly: true },
  ];

  // Row 2: Management, Reports & Analytics
  const row2Tabs = [
    { id: TabType.WEEKLY_REPORT, label: 'รายงานประจำสัปดาห์', fullLabel: 'รายงานสรุปประจำสัปดาห์ (Weekly Report)', icon: BarChart3, adminOnly: true },
    { id: TabType.UNANSWERED, label: 'รายงานตอบไม่ได้', fullLabel: 'รายงานคำถามที่ AI ตอบไม่ได้', icon: AlertCircle, adminOnly: true },
    { id: TabType.ADMIN, label: 'จัดการแชท', fullLabel: 'จัดการแชท (Admin Logs)', icon: Database, adminOnly: true },
  ];

  const visibleRow1 = isAdmin ? row1Tabs : row1Tabs.filter(t => !t.adminOnly);
  const visibleRow2 = isAdmin ? row2Tabs : [];

  return (
    <div className="bg-white rounded-2xl shadow-sm p-2 sm:p-2.5 flex flex-col gap-2 border border-slate-200 flex-shrink-0">
      {/* Row 1: Core Services & Knowledge Base */}
      <div className="flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar py-0.5 w-full flex-1">
          {visibleRow1.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 flex-shrink-0 cursor-pointer ${
                  isActive 
                    ? 'bg-[#0033A2] text-white shadow-md border-b-2 border-[#FCAF17]' 
                    : 'text-slate-600 hover:bg-blue-50/70 hover:text-[#0033A2]'
                }`}
              >
                <Icon size={16} className={isActive ? 'text-[#FCAF17]' : 'text-slate-400'} />
                <span className="inline md:hidden">{tab.label}</span>
                <span className="hidden md:inline">{tab.fullLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Row 1 Indicator Badge when not admin */}
        {!isAdmin && (
          <div className="hidden md:flex px-2.5 py-1 bg-blue-50 border border-blue-200/80 rounded-lg items-center gap-1.5 flex-shrink-0">
            <span className="text-[#0033A2] text-[11px] font-bold whitespace-nowrap">ศูนย์ฝึกอบรม IPTC</span>
          </div>
        )}
      </div>

      {/* Row 2: Management & Analytics (Admin Only) */}
      {isAdmin && (
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 overflow-hidden">
          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar py-0.5 w-full flex-1">
            <div className="hidden lg:flex items-center gap-1 px-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">
              <Layers size={13} className="text-[#0033A2]" />
              เมนูบริหาร:
            </div>
            {visibleRow2.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id || (tab.id === TabType.UNANSWERED && activeTab === TabType.REPORT);
              return (
                <button
                  key={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={`flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 flex-shrink-0 cursor-pointer ${
                    isActive 
                      ? 'bg-[#0033A2] text-white shadow-md border-b-2 border-[#FCAF17]' 
                      : 'text-slate-600 hover:bg-blue-50/70 hover:text-[#0033A2]'
                  }`}
                >
                  <Icon size={15} className={isActive ? 'text-[#FCAF17]' : 'text-slate-400'} />
                  <span className="inline md:hidden">{tab.label}</span>
                  <span className="hidden md:inline">{tab.fullLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Admin Portal Deploy Timestamp Badge */}
          <div 
            className="hidden md:flex px-3 py-1 bg-[#FCAF17]/15 border border-[#FCAF17]/60 rounded-xl items-center gap-1.5 flex-shrink-0"
            title={`เวอร์ชันที่ Deploy ล่าสุด: ${DEPLOY_BUILD_TIME}`}
          >
            <div className="w-2 h-2 rounded-full bg-[#FCAF17] animate-pulse"></div>
            <span className="text-[#011B4D] text-xs font-bold whitespace-nowrap">
              Deploy: {DEPLOY_BUILD_TIME}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}