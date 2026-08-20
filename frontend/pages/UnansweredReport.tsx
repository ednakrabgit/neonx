import React, { useState, useEffect } from 'react';
import { 
  AlertCircle, 
  RefreshCw, 
  Search, 
  FileQuestion, 
  Trash2, 
  CheckCircle2, 
  PlusCircle, 
  FileText, 
  X,
  Sparkles
} from 'lucide-react';
import { StorageService } from '../services/storageService.ts';
import { FAQItem, DocItem, UnansweredQuestion, TabType } from '../types.ts';

interface UnansweredReportProps {
  faqs?: FAQItem[];
  setFaqs?: React.Dispatch<React.SetStateAction<FAQItem[]>>;
  documents?: DocItem[];
  onNavigateToDocs?: (query?: string) => void;
  onNavigateToTab?: (tab: TabType) => void;
}

export default function UnansweredReport({
  faqs = [],
  setFaqs,
  documents = [],
  onNavigateToDocs,
  onNavigateToTab
}: UnansweredReportProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [questions, setQuestions] = useState<UnansweredQuestion[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Quick FAQ Modal State
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [selectedQuestionForFaq, setSelectedQuestionForFaq] = useState<UnansweredQuestion | null>(null);
  const [faqFormData, setFaqFormData] = useState({
    question: '',
    answer: '',
    category: 'ข้อมูล คปภ',
    tags: ''
  });

  const loadQuestions = async () => {
    const data = await StorageService.getUnansweredQuestions();
    setQuestions(data);
  };

  useEffect(() => {
    loadQuestions();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const stats = [
    { label: 'ใบอนุญาต / การอบรม', count: questions.filter(q => q.category.includes('ใบอนุญาต')).length, color: 'bg-blue-500' },
    { label: 'ค่าธรรมเนียม / การชำระเงิน', count: questions.filter(q => q.category.includes('ค่าธรรมเนียม')).length, color: 'bg-emerald-500' },
    { label: 'เอกสาร / หลักสูตรการเรียน', count: questions.filter(q => q.category.includes('เอกสาร')).length, color: 'bg-yellow-500' },
    { label: 'อื่น ๆ / ทั่วไป', count: questions.filter(q => q.category.includes('อื่น ๆ')).length, color: 'bg-purple-500' },
  ];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadQuestions();
    setIsRefreshing(false);
    showToast('ดึงข้อมูลล่าสุดสำเร็จ');
  };

  const handleDeleteOne = async (id: string) => {
    await StorageService.deleteUnansweredQuestion(id);
    setQuestions(prev => prev.filter(q => q.id !== id));
    showToast('ลบรายการคำถามสำเร็จ');
  };

  const handleClearAll = async () => {
    if (confirm('คุณต้องการล้างรายการคำถามที่ AI ตอบไม่ได้ทั้งหมดใช่หรือไม่?')) {
      await StorageService.clearUnansweredQuestions();
      setQuestions([]);
      showToast('ล้างรายการทั้งหมดเรียบร้อยแล้ว');
    }
  };

  const handleOpenConvertToFaq = (q: UnansweredQuestion) => {
    setSelectedQuestionForFaq(q);
    setFaqFormData({
      question: q.question,
      answer: 'ใส่คำตอบที่ถูกต้องและเป็นทางการตามระเบียบ คปภ. ที่นี่...',
      category: q.category.includes('ใบอนุญาต') ? 'ข้อมูล คปภ' :
                q.category.includes('ค่าธรรมเนียม') ? 'ข้อมูล คปภ' :
                q.category.includes('เอกสาร') ? 'การอบรม CPD' : 'ทั่วไป',
      tags: q.category + ', ปรับปรุงจากคำถามตอบไม่ได้'
    });
    setShowFaqModal(true);
  };

  const handleSaveConvertedFaq = async () => {
    if (!faqFormData.question.trim() || !faqFormData.answer.trim()) {
      alert('กรุณากรอกคำถามและคำตอบให้ครบถ้วน');
      return;
    }

    const newFaq: FAQItem = {
      id: 'faq-' + Date.now(),
      question: faqFormData.question.trim(),
      answer: faqFormData.answer.trim(),
      category: faqFormData.category,
      tags: faqFormData.tags
    };

    const currentFaqs = await StorageService.getFaqs();
    const updatedFaqs = [newFaq, ...currentFaqs];
    await StorageService.saveFaqs(updatedFaqs);
    if (setFaqs) setFaqs(updatedFaqs);

    if (selectedQuestionForFaq) {
      await StorageService.deleteUnansweredQuestion(selectedQuestionForFaq.id);
      setQuestions(prev => prev.filter(q => q.id !== selectedQuestionForFaq.id));
    }

    setShowFaqModal(false);
    showToast('บันทึกคำถามลงในคลัง FAQ สำเร็จแล้ว!');
  };

  const filteredQuestions = questions.filter(q => {
    const matchSearch = q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.sessionId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = categoryFilter === 'all' || q.category.includes(categoryFilter);
    return matchSearch && matchCat;
  });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-4 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-8 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-white bg-emerald-600 animate-fade-in-down border border-emerald-400">
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Header Dashboard */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex-shrink-0">
        <div className="flex justify-between items-start mb-5 flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 text-orange-500 font-bold text-lg mb-1">
              <AlertCircle size={22} />
              รายงานคำถามที่ AI ตอบไม่ได้ & สถิติเชิงข้อมูล (Unanswered Questions Dashboard)
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              วิเคราะห์หมวดหมู่คำถามที่ผู้ใช้นายหน้า/ตัวแทนสอบถามเข้ามา แต่ระบบยังไม่พบบริบท โดยบันทึกลง Cloud (GCS) เพื่อให้ Admin นำไปปรับปรุง FAQ และคลังเอกสาร
            </p>
          </div>

          <div className="flex gap-2">
            {questions.length > 0 && (
              <button 
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                title="ลบคำถามทั้งหมด"
              >
                <Trash2 size={14} /> ล้างรายการทั้งหมด
              </button>
            )}
            <button 
              onClick={handleRefresh}
              className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-[#0033A2]' : ''} /> รีเฟรชข้อมูล
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((stat, idx) => (
            <div key={idx} className="border border-slate-200 rounded-2xl p-4 relative overflow-hidden bg-white shadow-sm">
              <div className={`absolute top-0 left-0 right-0 h-1.5 ${stat.color}`}></div>
              <h4 className="text-xs font-semibold text-slate-500 mb-1.5">{stat.label}</h4>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-slate-800">{stat.count}</span>
                <span className="text-xs text-slate-400">คำถาม</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Table Section */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between sm:items-center bg-slate-50/50 gap-3">
          <div className="flex items-center gap-2 text-slate-700 font-bold text-xs sm:text-sm">
            <Search size={16} className="text-[#0033A2]" /> 
            รายละเอียดรายการคำถาม ({filteredQuestions.length} คำถาม)
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0033A2]/20"
            >
              <option value="all">ทุกหมวดหมู่ ({questions.length})</option>
              <option value="ใบอนุญาต">ใบอนุญาต / การอบรม</option>
              <option value="ค่าธรรมเนียม">ค่าธรรมเนียม / การชำระเงิน</option>
              <option value="เอกสาร">เอกสาร / หลักสูตรการเรียน</option>
              <option value="อื่น ๆ">อื่น ๆ / ทั่วไป</option>
            </select>

            <div className="relative w-48 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาคำถาม, หมวดหมู่, Session ID..." 
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0033A2]/20 shadow-sm"
              />
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {filteredQuestions.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-[11px] text-slate-600 font-bold uppercase tracking-wider sticky top-0 bg-slate-100 z-10">
                  <th className="px-4 py-3">วันเวลา</th>
                  <th className="px-4 py-3">คำถามที่ AI ตอบไม่ได้</th>
                  <th className="px-4 py-3">หมวดหมู่ที่จัดสรร</th>
                  <th className="px-4 py-3">SESSION ID</th>
                  <th className="px-4 py-3 text-right">จัดการ & ปรับปรุง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQuestions.map((q) => (
                  <tr key={q.id} className="hover:bg-blue-50/40 transition-colors group">
                    <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">{q.date}</td>
                    <td className="px-4 py-3.5 text-slate-800 font-semibold max-w-md">{q.question}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {q.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 font-mono text-[11px]">{q.sessionId}</td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenConvertToFaq(q)}
                          className="flex items-center gap-1 px-2.5 py-1 bg-[#0033A2] text-white hover:bg-[#002880] rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                          title="แปลงคำถามนี้เป็น FAQ ทันที"
                        >
                          <PlusCircle size={13} /> แปลงเป็น FAQ
                        </button>
                        <button
                          onClick={() => {
                            if (onNavigateToDocs) onNavigateToDocs(q.question);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          title="เปิดคลังเอกสารเพื่อค้นหาหรือเพิ่มคู่มือ"
                        >
                          <FileText size={13} /> คลังเอกสาร
                        </button>
                        <button 
                          onClick={() => handleDeleteOne(q.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="ลบรายการนี้"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12">
              <FileQuestion size={48} className="text-slate-200 mb-3" />
              <p className="text-sm text-slate-600 font-bold">ไม่พบคำถามในการกรองหรือค้นหานี้</p>
              <p className="text-xs text-slate-400 mt-1">รายการคำถามที่ AI ตอบไม่ได้จะถูกบันทึกและแสดงที่นี่อัตโนมัติ</p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: CONVERT UNANSWERED QUESTION TO FAQ */}
      {showFaqModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg border border-slate-200 animate-fade-in">
            <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-[#0033A2] font-bold text-base">
                <PlusCircle size={20} />
                แปลงคำถามตกหล่นเป็น FAQ ใหม่ (Quick Add to FAQ)
              </div>
              <button
                onClick={() => setShowFaqModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">หัวข้อคำถาม (Question)</label>
                <input
                  type="text"
                  value={faqFormData.question}
                  onChange={(e) => setFaqFormData({ ...faqFormData, question: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่ (Category)</label>
                <select
                  value={faqFormData.category}
                  onChange={(e) => setFaqFormData({ ...faqFormData, category: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                >
                  <option value="ข้อมูล คปภ">ข้อมูล คปภ</option>
                  <option value="การอบรม CPD">การอบรม CPD</option>
                  <option value="คู่มือการสอบ">คู่มือการสอบ</option>
                  <option value="ระเบียบและข้อบังคับ">ระเบียบและข้อบังคับ</option>
                  <option value="ทั่วไป">ทั่วไป</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">คำตอบที่ถูกต้องสำหรับผู้ใช้ (Answer Content)</label>
                <textarea
                  rows={4}
                  value={faqFormData.answer}
                  onChange={(e) => setFaqFormData({ ...faqFormData, answer: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2] leading-relaxed"
                  placeholder="กรอกคำตอบที่กระชับและเป็นทางการ..."
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">คีย์เวิร์ด / แท็ก (Tags คั่นด้วยจุลภาค)</label>
                <input
                  type="text"
                  value={faqFormData.tags}
                  onChange={(e) => setFaqFormData({ ...faqFormData, tags: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
                  placeholder="เช่น ต่ออายุ, ค่าธรรมเนียม, 200 บาท"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowFaqModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleSaveConvertedFaq}
                className="px-5 py-2 bg-[#0033A2] hover:bg-[#002880] text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                บันทึกเข้าสู่ FAQ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}