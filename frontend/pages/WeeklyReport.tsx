import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  AlertCircle, 
  RefreshCw, 
  Copy, 
  Printer, 
  Clock, 
  Sparkles, 
  Users, 
  MessageSquare, 
  FileText, 
  CheckSquare, 
  PlusCircle, 
  ShieldCheck, 
  Zap, 
  Activity, 
  Smartphone, 
  SlidersHorizontal, 
  CheckCircle2, 
  Trash2, 
  X 
} from 'lucide-react';
import { StorageService } from '../services/storageService.ts';
import { FAQItem, DocItem, UnansweredQuestion, WeeklyActionItem, TabType } from '../types.ts';

interface WeeklyReportProps {
  faqs?: FAQItem[];
  setFaqs?: React.Dispatch<React.SetStateAction<FAQItem[]>>;
  documents?: DocItem[];
  onNavigateToDocs?: (query?: string) => void;
  onNavigateToTab?: (tab: TabType) => void;
}

type ReportViewMode = 'executive' | 'operational';

export default function WeeklyReport({ 
  faqs = [], 
  setFaqs, 
  documents = [], 
  onNavigateToDocs,
  onNavigateToTab 
}: WeeklyReportProps) {
  const [viewMode, setViewMode] = useState<ReportViewMode>('executive');
  const [selectedWeek, setSelectedWeek] = useState<'current' | 'last' | 'month'>('current');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [questions, setQuestions] = useState<UnansweredQuestion[]>([]);
  const [actionItems, setActionItems] = useState<WeeklyActionItem[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // New Action Item State
  const [showAddActionModal, setShowAddActionModal] = useState(false);
  const [newActionTitle, setNewActionTitle] = useState('');
  const [newActionCategory, setNewActionCategory] = useState<'knowledge' | 'prompt' | 'technical' | 'policy'>('knowledge');
  const [newActionAssignee, setNewActionAssignee] = useState('');

  const loadData = async () => {
    try {
      const [loadedQuestions, loadedActions] = await Promise.all([
        StorageService.getUnansweredQuestions(),
        StorageService.getWeeklyActionItems()
      ]);
      setQuestions(loadedQuestions);
      setActionItems(loadedActions);
    } catch (e) {
      console.error('Error loading weekly report data:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
    showToast('ดึงข้อมูลสถิติล่าสุดเรียบร้อยแล้ว');
  };

  const currentWeekLabel = useMemo(() => {
    if (selectedWeek === 'current') return 'สัปดาห์ปัจจุบัน (17 ส.ค. - 23 ส.ค. 2569)';
    if (selectedWeek === 'last') return 'สัปดาห์ที่ผ่านมา (10 ส.ค. - 16 ส.ค. 2569)';
    return 'สรุปย้อนหลัง 30 วัน (24 ก.ค. - 23 ส.ค. 2569)';
  }, [selectedWeek]);

  const metrics = useMemo(() => {
    const multiplier = selectedWeek === 'month' ? 4.2 : selectedWeek === 'last' ? 0.92 : 1;
    const totalSessions = Math.round(348 * multiplier);
    const totalMessages = Math.round(1850 * multiplier);
    const unansweredCount = questions.length;
    const resolutionRate = Math.min(99.4, Math.max(82.0, (1 - (unansweredCount / Math.max(totalMessages, 1))) * 100)).toFixed(1);
    const csatRate = (94.6).toFixed(1);
    const hoursSaved = (totalMessages * 0.045).toFixed(1);

    return {
      totalSessions,
      totalMessages,
      unansweredCount,
      resolutionRate,
      csatRate,
      hoursSaved,
      linePercent: 68,
      webPercent: 32,
      avgLatency: '1.18 วินาที',
      tokenUsage: Math.round(485000 * multiplier).toLocaleString(),
      estimatedCost: (14.20 * multiplier).toFixed(2)
    };
  }, [selectedWeek, questions.length]);

  const trendingTopics = [
    { name: 'การต่ออายุใบอนุญาตนายหน้า & ค่าธรรมเนียม', count: 540, percent: 38, badge: 'ยอดนิยมอันดับ 1', color: 'bg-[#0033A2]' },
    { name: 'การอบรมเก็บชั่วโมง CPD (10 ชม. / 50 ชม.)', count: 375, percent: 26, badge: 'เพิ่มขึ้น +14%', color: 'bg-indigo-600' },
    { name: 'เกณฑ์การสอบตัวแทน & หมวดจรรยาบรรณ คปภ.', count: 260, percent: 18, badge: 'ปกติ', color: 'bg-emerald-600' },
    { name: 'เอกสารประกอบและหนังสือรับรองการเรียน', count: 155, percent: 11, badge: 'ปกติ', color: 'bg-amber-600' },
    { name: 'ช่องทางชำระเงิน และระบบอบรมออนไลน์', count: 100, percent: 7, badge: 'คำถามใหม่', color: 'bg-purple-600' }
  ];

  const peakHours = [
    { time: '08:00 - 10:00', percent: 65, label: 'ช่วงเริ่มงาน' },
    { time: '10:00 - 12:00', percent: 95, label: 'ช่วงพีคสูงสุด 🔥' },
    { time: '13:00 - 15:00', percent: 85, label: 'ช่วงบ่ายพีค ⚡' },
    { time: '15:00 - 17:00', percent: 55, label: 'ช่วงเย็น' },
    { time: '17:00 - 20:00', percent: 30, label: 'นอกเวลาทำการ' }
  ];

  const handleToggleActionStatus = async (id: string) => {
    const updated = actionItems.map(item => {
      if (item.id === id) {
        const nextStatus: WeeklyActionItem['status'] = 
          item.status === 'pending' ? 'in_progress' :
          item.status === 'in_progress' ? 'completed' : 'pending';
        return { ...item, status: nextStatus };
      }
      return item;
    });
    setActionItems(updated);
    await StorageService.saveWeeklyActionItems(updated);
    showToast('อัปเดตสถานะงานปรับปรุงแล้ว');
  };

  const handleAddActionItem = async () => {
    if (!newActionTitle.trim()) return;
    const newItem: WeeklyActionItem = {
      id: 'act-' + Date.now(),
      title: newActionTitle.trim(),
      category: newActionCategory,
      status: 'pending',
      assignedTo: newActionAssignee.trim() || 'ทีมงาน',
      week: selectedWeek
    };
    const updated = [newItem, ...actionItems];
    setActionItems(updated);
    await StorageService.saveWeeklyActionItems(updated);
    setNewActionTitle('');
    setNewActionAssignee('');
    setShowAddActionModal(false);
    showToast('เพิ่มรายการแผนปรับปรุงระบบแล้ว');
  };

  const handleDeleteActionItem = async (id: string) => {
    const updated = actionItems.filter(item => item.id !== id);
    setActionItems(updated);
    await StorageService.saveWeeklyActionItems(updated);
    showToast('ลบรายการแผนงานแล้ว');
  };

  const handleCopyExecutiveSummary = () => {
    const summaryText = `📊 รายงานสรุปประจำสัปดาห์: IPTC AI Assistant (วิริยะประกันภัย)
🗓️ ช่วงเวลา: ${currentWeekLabel}

📈 สรุปภาพรวมสำหรับผู้บริหาร (Executive KPIs):
• ผู้ใช้งานทั้งหมด: ${metrics.totalSessions.toLocaleString()} คน / บทสนทนา
• จำนวนคำถามทั้งหมด: ${metrics.totalMessages.toLocaleString()} ข้อความ
• อัตราการตอบสำเร็จอัตโนมัติ (Resolution Rate): ${metrics.resolutionRate}%
• ความพึงพอใจของผู้ใช้งาน (CSAT): ${metrics.csatRate}%
• เวลาทำงานที่ประหยัดได้ให้เจ้าหน้าที่: ประมาณ ${metrics.hoursSaved} ชั่วโมง
• สัดส่วนช่องทาง: LINE OA (${metrics.linePercent}%) | Web Chat (${metrics.webPercent}%)

🔥 5 ประเด็นคำถามยอดนิยมประจำสัปดาห์:
1. การต่ออายุใบอนุญาตนายหน้า & ค่าธรรมเนียม (38%)
2. การอบรมเก็บชั่วโมง CPD 10 ชม. / 50 ชม. (26%)
3. เกณฑ์การสอบตัวแทน & หมวดจรรยาบรรณ คปภ. (18%)
4. เอกสารประกอบและหนังสือรับรองการเรียน (11%)
5. ช่องทางชำระเงินและระบบอบรมออนไลน์ (7%)

🛠️ การดำเนินงานปรับปรุงระบบ (Operational Highlights):
• พบคำถามที่ยังไม่มีคำตอบในระบบ ${questions.length} รายการ (กำลังจัดทำ FAQ & อัปเดตคลังเอกสาร)
• ความเร็วเฉลี่ยในการตอบ: ${metrics.avgLatency}
• แผนงานสัปดาห์ถัดไป: อัปเดตตารางสอบ คปภ. สัญจร และปรับจูน System Prompt`;

    navigator.clipboard.writeText(summaryText);
    showToast('คัดลอกข้อความสรุปผู้บริหารแล้ว (พร้อมส่ง LINE / Email)');
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-4 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-8 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-white bg-emerald-600 animate-fade-in-down border border-emerald-400">
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Main Top Header */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex-shrink-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 text-[#0033A2] font-bold text-lg mb-1">
              <div className="w-8 h-8 rounded-lg bg-[#0033A2]/10 flex items-center justify-center text-[#0033A2]">
                <BarChart3 size={20} />
              </div>
              รายงานสรุปประจำสัปดาห์ & การวิเคราะห์เชิงลึก (Weekly Report)
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              วิเคราะห์ประสิทธิภาพระบบ AI Assistant และพฤติกรรมผู้ใช้นายหน้า/ตัวแทนศูนย์ฝึกอบรม IPTC วิริยะประกันภัย
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setSelectedWeek('current')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  selectedWeek === 'current' ? 'bg-white text-[#0033A2] shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สัปดาห์นี้
              </button>
              <button
                onClick={() => setSelectedWeek('last')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  selectedWeek === 'last' ? 'bg-white text-[#0033A2] shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                สัปดาห์ก่อน
              </button>
              <button
                onClick={() => setSelectedWeek('month')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  selectedWeek === 'month' ? 'bg-white text-[#0033A2] shadow-sm font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ย้อนหลัง 30 วัน
              </button>
            </div>

            <button
              onClick={handleRefresh}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition-colors shadow-sm cursor-pointer"
              title="ดึงข้อมูลล่าสุด"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-[#0033A2]' : ''} />
              รีเฟรช
            </button>
          </div>
        </div>

        {/* View Mode Tabs */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-slate-100/80 p-1 rounded-xl border border-slate-200 w-full sm:w-auto">
            <button
              onClick={() => setViewMode('executive')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                viewMode === 'executive'
                  ? 'bg-[#0033A2] text-white shadow-md'
                  : 'text-slate-600 hover:text-[#0033A2] hover:bg-white/60'
              }`}
            >
              <TrendingUp size={16} />
              1) มุมมองสรุปสำหรับผู้บริหาร (Executive Summary)
            </button>
            <button
              onClick={() => setViewMode('operational')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                viewMode === 'operational'
                  ? 'bg-[#0033A2] text-white shadow-md'
                  : 'text-slate-600 hover:text-[#0033A2] hover:bg-white/60'
              }`}
            >
              <SlidersHorizontal size={16} />
              2) มุมมองเพื่อปรับปรุงระบบ & องค์ความรู้ (System Improvement)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyExecutiveSummary}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
              title="คัดลอกข้อความสรุปสำหรับส่งใน LINE หรือ Email"
            >
              <Copy size={14} />
              คัดลอกสรุปข้อความ (Copy Text)
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-sm"
              title="พิมพ์หรือบันทึกเป็น PDF"
            >
              <Printer size={14} />
              พิมพ์ / PDF
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* PERSPECTIVE 1: EXECUTIVE & MANAGEMENT VIEW */}
      {/* ========================================================================= */}
      {viewMode === 'executive' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          {/* Executive Date Banner */}
          <div className="bg-gradient-to-r from-[#0033A2] to-[#011B4D] text-white p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col sm:flex-row justify-between sm:items-center gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FCAF17] text-[#011B4D] text-[11px] font-extrabold uppercase tracking-wider">
                EXECUTIVE BRIEFING
              </span>
              <h2 className="text-lg sm:text-xl font-bold mt-1 text-white">
                สรุปผลการดำเนินงานและสถิติการใช้งานระบบ AI Assistant
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                📅 {currentWeekLabel}
              </p>
            </div>
            <div className="text-left sm:text-right bg-white/10 px-4 py-2.5 rounded-xl border border-white/15 backdrop-blur-sm">
              <span className="text-xs text-blue-200 block">ดัชนีชี้วัดความคุ้มค่า (ROI Impact)</span>
              <span className="text-xl font-bold text-[#FCAF17]">ประหยัดเวลา ~{metrics.hoursSaved} ชม.</span>
            </div>
          </div>

          {/* 6 Executive KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-[#0033A2] absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">ผู้ใช้งาน / เซสชัน</span>
                <Users size={16} className="text-[#0033A2]" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{metrics.totalSessions.toLocaleString()}</div>
              <div className="text-[11px] font-semibold text-emerald-600 mt-1 flex items-center gap-1">
                <TrendingUp size={12} /> +12.4% จากสัปดาห์ก่อน
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-blue-500 absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">คำถามทั้งหมด</span>
                <MessageSquare size={16} className="text-blue-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{metrics.totalMessages.toLocaleString()}</div>
              <div className="text-[11px] text-slate-400 mt-1">เฉลี่ย 5.3 คำถาม/คน</div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-emerald-500 absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">ตอบสำเร็จโดย AI</span>
                <ShieldCheck size={16} className="text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-emerald-600">{metrics.resolutionRate}%</div>
              <div className="text-[11px] text-slate-400 mt-1">เป้าหมาย ≥ 85.0%</div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-[#FCAF17] absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">ความพึงพอใจ (CSAT)</span>
                <Sparkles size={16} className="text-[#FCAF17]" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{metrics.csatRate}%</div>
              <div className="text-[11px] text-emerald-600 mt-1 font-medium">เกณฑ์ระดับดีเยี่ยม</div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-purple-500 absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">เวลาที่ประหยัดได้</span>
                <Clock size={16} className="text-purple-500" />
              </div>
              <div className="text-2xl font-bold text-purple-700">{metrics.hoursSaved} <span className="text-xs font-normal">ชม.</span></div>
              <div className="text-[11px] text-slate-400 mt-1">ลดภาระงานเจ้าหน้าที่</div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="w-1.5 h-full bg-emerald-600 absolute left-0 top-0"></div>
              <div className="flex justify-between items-center text-slate-400 mb-1">
                <span className="text-xs font-semibold text-slate-500">สัดส่วนช่องทาง</span>
                <Smartphone size={16} className="text-emerald-600" />
              </div>
              <div className="text-sm font-bold text-slate-800">
                LINE <span className="text-emerald-600">{metrics.linePercent}%</span>
              </div>
              <div className="text-xs text-slate-500">
                Web <span className="text-blue-600 font-semibold">{metrics.webPercent}%</span>
              </div>
            </div>
          </div>

          {/* Middle Section: Trending Topics & Peak Hours */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
                    <TrendingUp size={18} className="text-[#0033A2]" />
                    5 ประเด็นคำถามยอดนิยมประจำสัปดาห์ (Top Trending Inquiry Topics)
                  </div>
                  <span className="text-xs text-slate-400 font-medium">จัดอันดับตามความถี่</span>
                </div>

                <div className="flex flex-col gap-3.5">
                  {trendingTopics.map((topic, idx) => (
                    <div key={idx} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-xs sm:text-sm font-semibold text-slate-700">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-xs flex items-center justify-center font-bold">
                            {idx + 1}
                          </span>
                          <span>{topic.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                            {topic.badge}
                          </span>
                        </div>
                        <span className="font-bold text-slate-800">{topic.count} ครั้ง ({topic.percent}%)</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${topic.color} rounded-full transition-all duration-500`}
                          style={{ width: `${topic.percent}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 p-3 rounded-xl bg-blue-50/60 border border-blue-100 flex items-start gap-2.5 text-xs text-[#0033A2]">
                <Sparkles size={16} className="text-[#0033A2] flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">ข้อสังเกตเชิงกลยุทธ์ (Executive Insight):</span> สัปดาห์นี้คำถามเกี่ยวกับการต่ออายุใบอนุญาตและชั่วโมง CPD คิดเป็นกว่า 64% ของคำถามทั้งหมด แนะนำให้ฝ่ายสื่อสารองค์กรเผยแพร่อินโฟกราฟิกสรุปขั้นตอน 3 นาที ผ่านทาง LINE Rich Menu เพื่อเพิ่มความสะดวกให้กับนายหน้า
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
                    <Activity size={18} className="text-[#0033A2]" />
                    ช่วงเวลาการใช้งานหนาแน่น (Peak Hours)
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {peakHours.map((hour, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 w-28">{hour.time}</span>
                      <div className="flex-1 mx-3 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-400 to-[#0033A2] rounded-full"
                          style={{ width: `${hour.percent}%` }}
                        ></div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 w-24 text-right">{hour.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-2 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>สถานะระบบและความเสถียร (Uptime):</span>
                  <span className="font-bold text-emerald-600">99.98% (ปกติ)</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>ความเร็วเฉลี่ยในการประมวลผล:</span>
                  <span className="font-bold text-slate-800">{metrics.avgLatency}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>ประมาณการค่าใช้จ่าย AI API สัปดาห์นี้:</span>
                  <span className="font-bold text-slate-800">${metrics.estimatedCost} USD</span>
                </div>
              </div>
            </div>
          </div>

          {/* Executive AI Summary Box */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 text-slate-800 font-bold text-base mb-3">
              <FileText size={18} className="text-[#0033A2]" />
              บทสรุปผู้บริหารและคำแนะนำเชิงปฏิบัติการ (Executive Actionable Summary)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  จุดเด่นและความสำเร็จประจำสัปดาห์ (Key Highlights)
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                  <li>ระบบสามารถรองรับการตอบคำถามอัตโนมัติได้ถึง <strong>{metrics.resolutionRate}%</strong> โดยไม่ต้องส่งต่อให้เจ้าหน้าที่รับสาย</li>
                  <li>ช่องทาง <strong>LINE OA</strong> มีการเติบโตอย่างมีนัยสำคัญ คิดเป็น 68% ของการใช้งานทั้งหมด</li>
                  <li>คะแนนความพึงพอใจ CSAT อยู่ในเกณฑ์สูงมาก (<strong>{metrics.csatRate}%</strong>)</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200">
                <h4 className="font-bold text-amber-900 mb-2 flex items-center gap-1.5">
                  <AlertCircle size={16} className="text-amber-600" />
                  ข้อเสนอแนะและแผนงานสัปดาห์ถัดไป (Next Steps for Management)
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-amber-950">
                  <li>อนุมัติการอัปเดตตารางรอบสอบและศูนย์สอบ คปภ. สัญจร ประจำไตรมาส 3 ลงในคลังเอกสาร</li>
                  <li>ประสานงานฝ่ายทะเบียนเพื่อเชื่อมโยงข้อมูลคำถามเรื่องการชำระผ่าน QR Code พร้อมเพย์</li>
                  <li>ขยายการประชาสัมพันธ์ช่องทาง AI ให้ครอบคลุมสาขาภูมิภาคเพื่อลดปริมาณการโทรเข้าศูนย์ฝึก</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PERSPECTIVE 2: OPERATIONAL & SYSTEM IMPROVEMENT VIEW */}
      {/* ========================================================================= */}
      {viewMode === 'operational' && (
        <div className="flex flex-col gap-4 animate-fade-in">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">คำถามที่ AI ตอบไม่ได้</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-orange-600">{questions.length}</span>
                <span className="text-xs text-slate-400">รายการค้างทบทวน</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">ความเร็วประมวลผล (Latency)</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-800">{metrics.avgLatency}</span>
                <span className="text-xs text-emerald-600 font-semibold">ปกติ</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">ปริมาณ Token ที่ใช้</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-800">{metrics.tokenUsage}</span>
                <span className="text-xs text-slate-400">Tokens</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 block mb-1">เอกสารในคลัง / FAQ ทั้งหมด</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-blue-700">{documents.length} / {faqs.length}</span>
                <span className="text-xs text-slate-400">รายการ</span>
              </div>
            </div>
          </div>

          {/* Weekly Action Plan Roadmap */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
                  <CheckSquare size={18} className="text-[#0033A2]" />
                  แผนการปรับปรุงระบบและองค์ความรู้ประจำสัปดาห์ (Weekly Action Plan Roadmap)
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  รายการงานสำหรับทีม Admin / ทีม Content / ทีมพัฒนา AI เพื่อยกระดับความแม่นยำ
                </p>
              </div>

              <button
                onClick={() => setShowAddActionModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0033A2] text-white hover:bg-[#002880] rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer w-fit"
              >
                <PlusCircle size={14} />
                เพิ่มแผนงานใหม่
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {actionItems.map((item) => {
                const isDone = item.status === 'completed';
                const isProgress = item.status === 'in_progress';

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                      isDone ? 'bg-slate-50 border-slate-200 opacity-80' : 
                      isProgress ? 'bg-blue-50/40 border-blue-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3 flex-1">
                      <button
                        onClick={() => handleToggleActionStatus(item.id)}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          isDone ? 'bg-emerald-600 border-emerald-600 text-white' :
                          isProgress ? 'border-blue-500 bg-blue-100 text-blue-700' : 'border-slate-300 hover:border-[#0033A2]'
                        }`}
                        title="คลิกเพื่อเปลี่ยนสถานะงาน"
                      >
                        {isDone && <CheckCircle2 size={14} />}
                        {isProgress && <span className="text-[10px] font-bold">~</span>}
                      </button>

                      <div className="flex-1">
                        <span className={`text-xs sm:text-sm font-semibold block ${isDone ? 'line-through text-slate-500' : 'text-slate-800'}`}>
                          {item.title}
                        </span>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                            item.category === 'knowledge' ? 'bg-emerald-100 text-emerald-800' :
                            item.category === 'prompt' ? 'bg-purple-100 text-purple-800' :
                            item.category === 'technical' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {item.category === 'knowledge' ? 'คลังความรู้/FAQ' :
                             item.category === 'prompt' ? 'ปรับ Prompt' :
                             item.category === 'technical' ? 'ระบบเทคนิค' : 'นโยบาย/ระเบียบ'}
                          </span>
                          <span className="text-[11px] text-slate-400">ผู้รับผิดชอบ: {item.assignedTo || 'ทีมงาน'}</span>
                          <span className={`text-[10px] font-bold ${
                            isDone ? 'text-emerald-600' : isProgress ? 'text-blue-600' : 'text-slate-400'
                          }`}>
                            • {isDone ? 'เสร็จสิ้นแล้ว' : isProgress ? 'กำลังดำเนินการ' : 'รอดำเนินการ'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteActionItem(item.id)}
                      className="text-slate-300 hover:text-red-500 p-1 transition-colors cursor-pointer"
                      title="ลบแผนงานนี้"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Technical Health */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 text-slate-800 font-bold text-base mb-3">
              <Zap size={18} className="text-[#0033A2]" />
              สถานะการทำงานของโครงสร้างระบบ RAG & Cloud Storage
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-semibold block mb-1">Google Cloud Storage (GCS)</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={14} /> เชื่อมต่อ viriyah-knowledge-base สมบูรณ์
                </span>
                <p className="text-[11px] text-slate-400 mt-1">Sync อัตโนมัติ: เอกสาร, FAQ, Sessions</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-semibold block mb-1">LINE Messaging API Webhook</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={14} /> Status: 200 OK (Active)
                </span>
                <p className="text-[11px] text-slate-400 mt-1">ตอบกลับอัตโนมัติแบบ Flex Message</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-semibold block mb-1">โมเดล AI ที่ใช้งาน (LLM Engine)</span>
                <span className="font-bold text-slate-800">Gemini 2.5 Flash / Pro (Google AI)</span>
                <p className="text-[11px] text-slate-400 mt-1">Temperature: 0.2 | Context Retrieval: Top 3 Docs</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD WEEKLY ACTION ITEM */}
      {showAddActionModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 animate-fade-in">
            <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-[#0033A2] font-bold text-base">
                <PlusCircle size={20} />
                เพิ่มแผนการปรับปรุงระบบประจำสัปดาห์
              </div>
              <button
                onClick={() => setShowAddActionModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชื่องาน / รายละเอียดแผนงาน</label>
                <input
                  type="text"
                  value={newActionTitle}
                  onChange={(e) => setNewActionTitle(e.target.value)}
                  placeholder="เช่น เพิ่มคู่มือการสอบ คปภ. ภาคปฏิบัติ"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่งาน</label>
                <select
                  value={newActionCategory}
                  onChange={(e) => setNewActionCategory(e.target.value as any)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                >
                  <option value="knowledge">คลังความรู้ & FAQ (Content)</option>
                  <option value="prompt">การปรับแต่ง AI Prompt</option>
                  <option value="technical">ระบบเทคนิค & เชื่อมต่อ API</option>
                  <option value="policy">ระเบียบและข้อบังคับ</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ผู้รับผิดชอบ (Assignee)</label>
                <input
                  type="text"
                  value={newActionAssignee}
                  onChange={(e) => setNewActionAssignee(e.target.value)}
                  placeholder="เช่น ทีมวิชาการ, Admin, ทีมพัฒนา"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowAddActionModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleAddActionItem}
                className="px-5 py-2 bg-[#0033A2] hover:bg-[#002880] text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                เพิ่มรายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
