import React, { useState, useEffect } from 'react';
import { AlertCircle, RefreshCw, Search, FileQuestion, Trash2, CheckCircle2 } from 'lucide-react';
import { StorageService } from '../services/storageService.ts';

interface UnansweredQuestion {
  id: string;
  date: string;
  question: string;
  category: string;
  sessionId: string;
}

export default function UnansweredReport() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [questions, setQuestions] = useState<UnansweredQuestion[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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

  const filteredQuestions = questions.filter(q => 
    q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
    q.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    q.sessionId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-4 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white bg-emerald-500 animate-fade-in-down">
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Header Dashboard */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex-shrink-0">
        <div className="flex justify-between items-start mb-6 flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 text-orange-500 font-semibold text-lg mb-1">
              <AlertCircle size={20} />
              รายงานคำถามที่ AI ตอบไม่ได้ & สถิติเชิงข้อมูล (Unanswered Questions Dashboard)
            </div>
            <p className="text-sm text-gray-500">วิเคราะห์หมวดหมู่คำถามที่ผู้ใช้นายหน้า/ตัวแทนสอบถามเข้ามา แต่ระบบยังไม่พบบริบท โดยบันทึกลง Cloud (GCS) เพื่อให้ Admin นำไปปรับปรุง FAQ</p>
          </div>
          <div className="flex gap-2">
            {questions.length > 0 && (
              <button 
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
                title="ลบคำถามทั้งหมด"
              >
                <Trash2 size={14} /> ล้างรายการทั้งหมด
              </button>
            )}
            <button 
              onClick={handleRefresh}
              className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors shadow-sm"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> รีเฟรชข้อมูล
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-4">
          {stats.map((stat, idx) => (
            <div key={idx} className="border border-gray-200 rounded-xl p-4 relative overflow-hidden bg-white shadow-sm">
              <div className={`absolute top-0 left-0 right-0 h-1 ${stat.color}`}></div>
              <h4 className="text-xs font-medium text-gray-500 mb-2">{stat.label}</h4>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-gray-800">{stat.count}</span>
                <span className="text-xs text-gray-400">คำถาม</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Table Section */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-gray-700 font-semibold text-sm">
            <Search size={16} className="text-blue-600" /> รายละเอียดรายการคำถาม ({filteredQuestions.length} คำถาม)
          </div>
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาคำถาม, หมวดหมู่, Session ID..." 
              className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm"
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {filteredQuestions.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
                  <th className="px-6 py-3 font-medium">วันเวลา</th>
                  <th className="px-6 py-3 font-medium">คำถามที่ AI ตอบไม่ได้</th>
                  <th className="px-6 py-3 font-medium">หมวดหมู่ที่จัดสรร</th>
                  <th className="px-6 py-3 font-medium">SESSION ID</th>
                  <th className="px-6 py-3 font-medium text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredQuestions.map((q) => (
                  <tr key={q.id} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="px-6 py-4 text-sm text-gray-600 whitespace-nowrap">{q.date}</td>
                    <td className="px-6 py-4 text-sm text-gray-800 font-medium">{q.question}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
                        {q.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-400 font-mono">{q.sessionId}</td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => handleDeleteOne(q.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded hover:bg-red-50"
                        title="ลบรายการนี้"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12">
              <FileQuestion size={48} className="text-gray-200 mb-4" />
              <p className="text-sm text-gray-500 font-medium">ไม่พบคำถามในการกรองหรือค้นหานี้</p>
              <p className="text-xs text-gray-400 mt-1">รายการคำถามที่ AI ตอบไม่ได้จะถูกบันทึกและแสดงที่นี่อัตโนมัติ</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}