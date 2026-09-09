import React, { useState } from 'react';
import { Search, Plus, BookOpen, Award, Trash2, Tag, AlertTriangle, Edit, Sparkles, Loader2, PlaySquare, Film, CheckCircle2 } from 'lucide-react';
import { FAQItem } from '../types.ts';
import { StorageService } from '../services/storageService.ts';

interface FAQProps {
  isAdmin: boolean;
  faqs: FAQItem[];
  setFaqs: React.Dispatch<React.SetStateAction<FAQItem[]>>;
}

const MASTER_TAGS = [
  "ประกันภัย", "วินาศภัย", "คปภ", "ใบอนุญาต", "ต่ออายุ", "จรรยาบรรณ", "ตัวแทน", "นายหน้า", 
  "ศูนย์ฝึกอบรม", "อบรม", "สัมมนา", "สอบ", "หลักสูตร", "ศว", "พ.ร.บ", "พรบ", "กรมธรรม์", 
  "เบี้ยประกัน", "ผู้เอาประกัน", "วิริยะประกันภัย", "วิริยะ", "เคลม", "สินไหม", "คุ้มครอง", 
  "รถยนต์", "อัคคีภัย", "เบ็ดเตล็ด", "ขนส่ง", "สุขภาพ", "อุบัติเหตุ", "PDPA", "ข้อมูลส่วนบุคคล", 
  "ฟอกเงิน", "AML", "ทวงถามหนี้", "EV", "รถยนต์ไฟฟ้า"
];

export default function FAQ({ isAdmin, faqs, setFaqs }: FAQProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqToDelete, setFaqToDelete] = useState<string | null>(null);
  const [selectedBulkFaqIds, setSelectedBulkFaqIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const [expandedFaqs, setExpandedFaqs] = useState<Record<string, boolean>>({});
  const [isUploadingToGCS, setIsUploadingToGCS] = useState(false);
  const [toastMsg, setToastMsg] = useState<{text: string, type: 'success'|'error'} | null>(null);

  // Form states
  const initialFormState = {
    question: '',
    category: 'ข้อมูล คปภ',
    answer: '',
    tags: '',
    youtubeUrl: '',
    videoUrl: '',
    moreInfoUrl: ''
  };
  const [formData, setFormData] = useState(initialFormState);

  const showToast = (text: string, type: 'success'|'error') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCreateNew = () => {
    setFormData(initialFormState);
    setEditingFaqId(null);
    setShowCreateForm(true);
  };

  const handleEdit = (faq: FAQItem) => {
    setFormData({
      question: faq.question,
      category: faq.category,
      answer: faq.answer,
      tags: faq.tags,
      youtubeUrl: faq.youtubeUrl || '',
      videoUrl: faq.videoUrl || '',
      moreInfoUrl: ''
    });
    setEditingFaqId(faq.id);
    setShowCreateForm(true);
  };

  const handleSaveFAQ = async () => {
    if (!formData.question || !formData.answer) {
      alert('กรุณากรอกคำถามและคำตอบให้ครบถ้วน');
      return;
    }

    setIsUploadingToGCS(true);
    let updatedFaqs: FAQItem[];

    if (editingFaqId) {
      // Update existing FAQ
      updatedFaqs = faqs.map(faq => 
        faq.id === editingFaqId 
          ? { 
              ...faq, 
              question: formData.question, 
              answer: formData.answer, 
              category: formData.category, 
              tags: formData.tags,
              youtubeUrl: formData.youtubeUrl,
              videoUrl: formData.videoUrl
            }
          : faq
      );
    } else {
      // Create new FAQ
      const newFaq: FAQItem = {
        id: Date.now().toString(),
        question: formData.question,
        answer: formData.answer,
        category: formData.category,
        tags: formData.tags,
        youtubeUrl: formData.youtubeUrl,
        videoUrl: formData.videoUrl
      };
      updatedFaqs = [newFaq, ...faqs];
    }

    try {
      await StorageService.saveFaqs(updatedFaqs);
      setFaqs(updatedFaqs);
      setShowCreateForm(false);
      setEditingFaqId(null);
      setFormData(initialFormState);
      showToast(editingFaqId ? 'อัปเดตและบันทึกลง GCS สำเร็จ' : 'เพิ่ม FAQ และบันทึกลง GCS สำเร็จ', 'success');
    } catch (error) {
      showToast('เกิดข้อผิดพลาดในการบันทึกลง GCS', 'error');
    } finally {
      setIsUploadingToGCS(false);
    }
  };

  const handleCancelForm = () => {
    setShowCreateForm(false);
    setEditingFaqId(null);
    setFormData(initialFormState);
  };

  const confirmDelete = async () => {
    if (faqToDelete) {
      setIsUploadingToGCS(true);
      const updatedFaqs = faqs.filter(faq => faq.id !== faqToDelete);
      
      try {
        await StorageService.saveFaqs(updatedFaqs);
        setFaqs(updatedFaqs);
        setSelectedBulkFaqIds(prev => prev.filter(id => id !== faqToDelete));
        setFaqToDelete(null);
        showToast('ลบ FAQ ออกจาก GCS สำเร็จ', 'success');
      } catch (error) {
        showToast('เกิดข้อผิดพลาดในการลบข้อมูล', 'error');
      } finally {
        setIsUploadingToGCS(false);
      }
    }
  };

  const handleToggleSelectFaq = (id: string) => {
    setSelectedBulkFaqIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFilteredFaqs = (filteredList: FAQItem[]) => {
    if (selectedBulkFaqIds.length === filteredList.length && filteredList.length > 0) {
      setSelectedBulkFaqIds([]);
    } else {
      setSelectedBulkFaqIds(filteredList.map(f => f.id));
    }
  };

  const confirmBulkDeleteFaqs = async () => {
    if (selectedBulkFaqIds.length === 0) return;
    if (!confirm(`คุณต้องการลบ FAQ ที่เลือกทั้งหมด ${selectedBulkFaqIds.length} รายการใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`)) return;

    setIsUploadingToGCS(true);
    const updatedFaqs = faqs.filter(f => !selectedBulkFaqIds.includes(f.id));

    try {
      await StorageService.saveFaqs(updatedFaqs);
      setFaqs(updatedFaqs);
      showToast(`ลบ FAQ ${selectedBulkFaqIds.length} รายการออกจาก GCS สำเร็จ`, 'success');
      setSelectedBulkFaqIds([]);
    } catch (error) {
      showToast('เกิดข้อผิดพลาดในการลบข้อมูล FAQ', 'error');
    } finally {
      setIsUploadingToGCS(false);
    }
  };

  const handleGenerateTags = async () => {
    setIsGeneratingTags(true);
    
    // Simulate AI processing delay
    await new Promise(resolve => setTimeout(resolve, 800));

    const textToAnalyze = (formData.question + " " + formData.answer).toLowerCase();
    const foundTags = MASTER_TAGS.filter(tag => textToAnalyze.includes(tag.toLowerCase()));

    // If no tags found, provide some defaults based on category
    if (foundTags.length === 0) {
      foundTags.push("ประกันภัย", "วิริยะ");
    }

    setFormData(prev => ({ ...prev, tags: foundTags.join(', ') }));
    setIsGeneratingTags(false);
  };

  const toggleExpand = (id: string) => {
    setExpandedFaqs(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const formatText = (text: string) => {
    if (!text) return text;
    // Split by bold **text**
    const boldParts = text.split(/(\*\*.*?\*\*)/g);
    
    return boldParts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
      }
      
      // For non-bold parts, check for links
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      const linkParts = [];
      let lastIndex = 0;
      let match;

      while ((match = linkRegex.exec(part)) !== null) {
        if (match.index > lastIndex) {
          linkParts.push(part.substring(lastIndex, match.index));
        }
        linkParts.push(
          <a 
            key={`${index}-${match.index}`} 
            href={match[2]} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline"
          >
            {match[1]}
          </a>
        );
        lastIndex = linkRegex.lastIndex;
      }
      if (lastIndex < part.length) {
        linkParts.push(part.substring(lastIndex));
      }

      return <React.Fragment key={index}>{linkParts.length > 0 ? linkParts : part}</React.Fragment>;
    });
  };

  const filteredFaqs = faqs.filter(faq => 
    faq.question.toLowerCase().includes(searchTerm.toLowerCase()) || 
    faq.tags.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-4 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className={`absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white animate-fade-in-down ${
          toastMsg.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'
        }`}>
          {toastMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span className="text-sm font-medium">{toastMsg.text}</span>
        </div>
      )}

      {/* Top Bar */}
      <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-200 flex gap-4 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input 
            type="text" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ค้นหาฐานข้อมูลคำถามพบบ่อย หรือแท็กสำคัญ..." 
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <select className="px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20">
          <option>เลือกดูทุกหมวดหลัก ({faqs.length})</option>
        </select>
        {isAdmin && (
          <button 
            onClick={handleCreateNew}
            className="bg-[#0033A2] hover:bg-[#002880] text-white px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-md whitespace-nowrap cursor-pointer border border-[#FCAF17]/30"
          >
            <Plus size={16} className="text-[#FCAF17]" />
            สร้างคู่มือ FAQ ใหม่
          </button>
        )}
      </div>

      {/* Admin Multi-Select Action Bar for FAQ */}
      {isAdmin && filteredFaqs.length > 0 && !showCreateForm && (
        <div className="bg-slate-50 rounded-xl border border-gray-200 px-4 py-2.5 flex items-center justify-between text-xs flex-shrink-0">
          <label className="flex items-center gap-2 cursor-pointer text-gray-700 font-semibold select-none">
            <input
              type="checkbox"
              checked={selectedBulkFaqIds.length === filteredFaqs.length && filteredFaqs.length > 0}
              onChange={() => handleSelectAllFilteredFaqs(filteredFaqs)}
              className="w-4 h-4 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
            />
            <span>เลือกทั้งหมด ({filteredFaqs.length} รายการ FAQ)</span>
          </label>

          {selectedBulkFaqIds.length > 0 && (
            <button
              onClick={confirmBulkDeleteFaqs}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <Trash2 size={14} />
              <span>ลบ FAQ ที่เลือก ({selectedBulkFaqIds.length})</span>
            </button>
          )}
        </div>
      )}

      {/* Content Area */}
      {showCreateForm ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 overflow-y-auto">
          <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2 text-[#012b70] font-semibold text-lg">
              <Award className="text-yellow-500" size={20} /> 
              {editingFaqId ? 'แก้ไขคำถามพบบ่อย (Edit FAQ)' : 'เพิ่มคำถามพบบ่อย (Verified FAQ Entry) เข้าสู่คลังวิริยะ'}
            </div>
            <button 
              onClick={handleCancelForm} 
              className="text-sm text-gray-500 hover:text-gray-800 font-medium"
            >
              ยกเลิก
            </button>
          </div>
          
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">คำถามพบบ่อย (ที่นายหน้าสอบถามอย่างเป็นรูปธรรม)</label>
                <input 
                  type="text" 
                  value={formData.question}
                  onChange={(e) => setFormData({...formData, question: e.target.value})}
                  placeholder="เช่น การต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมง?" 
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ประเภทหมวดความรู้หลัก</label>
                <select 
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option>ข้อมูล คปภ</option>
                  <option>กฎระเบียบและวิธีการปฏิบัติของศูนย์ฝึกฯ</option>
                  <option>เอกสารประกอบการอบรม</option>
                  <option>อื่นๆ</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">คำแนะนำหรือคำตอบทางการ (วิริยะเซ็นเตอร์ค้ำชู)</label>
              <textarea 
                rows={4} 
                value={formData.answer}
                onChange={(e) => setFormData({...formData, answer: e.target.value})}
                placeholder="กรอกระเบียบเกณฑ์ คปภ. หรือชั่วโมงการอบรมที่กระชับ สมบูรณ์ เพื่อให้ AI ดึงไปใช้อัตโนมัติ" 
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
              ></textarea>
            </div>
            
            <div className="grid grid-cols-2 gap-6">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-sm font-medium text-gray-700">คีย์เวิร์ดสำหรับระบุในการค้นหา (คั่นด้วยจุลภาค ",")</label>
                  <button 
                    type="button" 
                    onClick={handleGenerateTags} 
                    disabled={isGeneratingTags || (!formData.question && !formData.answer)}
                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGeneratingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    {isGeneratingTags ? 'กำลังวิเคราะห์...' : 'สร้างแท็กอัตโนมัติ'}
                  </button>
                </div>
                <input 
                  type="text" 
                  value={formData.tags}
                  onChange={(e) => setFormData({...formData, tags: e.target.value})}
                  placeholder="เช่น ต่ออายุ, คปภ, ศว.4, วิริยะ" 
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์วิดีโอประกอบจาก YouTube</label>
                <input 
                  type="text" 
                  value={formData.youtubeUrl}
                  onChange={(e) => setFormData({...formData, youtubeUrl: e.target.value})}
                  placeholder="เช่น https://www.youtube.com/watch?v=dQw4w9WgXcQ" 
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์ไฟล์วิดีโอ MP4 (.mp4)</label>
                <input 
                  type="text" 
                  value={formData.videoUrl}
                  onChange={(e) => setFormData({...formData, videoUrl: e.target.value})}
                  placeholder="เช่น https://example.com/video.mp4 สำหรับข้อคำตอบแบบเคลื่อนไหว" 
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์ข้อมูลเพิ่มเติม (URL)</label>
                <input 
                  type="text" 
                  value={formData.moreInfoUrl}
                  onChange={(e) => setFormData({...formData, moreInfoUrl: e.target.value})}
                  placeholder="เช่น https://www.viriyah.co.th/..." 
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                />
              </div>
            </div>
            
            <div className="flex justify-end pt-4">
              <button 
                onClick={handleSaveFAQ}
                disabled={isUploadingToGCS}
                className="bg-[#003399] text-white px-8 py-3 rounded-lg text-sm font-medium hover:bg-blue-800 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
              >
                {isUploadingToGCS && <Loader2 size={16} className="animate-spin" />}
                {editingFaqId ? 'บันทึกการแก้ไข FAQ' : 'ยืนยันการบันทึก FAQ ลงสารบบ'}
              </button>
            </div>
          </div>
        </div>
      ) : filteredFaqs.length > 0 ? (
        <div className="flex-1 overflow-y-auto space-y-4">
          {filteredFaqs.map((faq) => {
            const isExpanded = expandedFaqs[faq.id];
            const isLongText = faq.answer.length > 300;

            return (
              <div key={faq.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:border-blue-300 transition-colors">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-base font-semibold text-[#012b70] flex items-start gap-2">
                    <span className="text-orange-500 mt-0.5">Q:</span> {faq.question}
                  </h3>
                  {isAdmin && (
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleEdit(faq)}
                        className="text-gray-400 hover:text-blue-500 p-1 transition-colors"
                        title="แก้ไข FAQ"
                      >
                        <Edit size={16} />
                      </button>
                      <button 
                        onClick={() => setFaqToDelete(faq.id)}
                        className="text-gray-400 hover:text-red-500 p-1 transition-colors"
                        title="ลบ FAQ"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm text-gray-700 bg-gray-50 p-4 rounded-lg border border-gray-100 mb-4 leading-relaxed">
                  <div className="flex items-start gap-2">
                    <span className="font-semibold text-green-600 mt-0.5">A:</span>
                    <div className="flex-1 min-w-0">
                      <div className={`whitespace-pre-wrap ${!isExpanded ? 'line-clamp-4' : ''}`}>
                        {formatText(faq.answer)}
                      </div>
                      {isLongText && (
                        <button 
                          onClick={() => toggleExpand(faq.id)}
                          className="text-[#003399] hover:underline text-xs font-medium mt-2 focus:outline-none"
                        >
                          {isExpanded ? 'ย่อลง' : 'ดูเพิ่มเติม'}
                        </button>
                      )}
                      
                      {(faq.youtubeUrl || faq.videoUrl) && (
                        <div className="mt-3 space-y-1.5 pt-2 border-t border-gray-200/60">
                          {faq.youtubeUrl && (
                            <div>
                              <a href={faq.youtubeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1.5 text-xs font-medium">
                                <PlaySquare size={14} className="text-red-500" /> ดูวิดีโอ YouTube
                              </a>
                            </div>
                          )}
                          {faq.videoUrl && (
                            <div>
                              <a href={faq.videoUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1.5 text-xs font-medium">
                                <Film size={14} className="text-indigo-500" /> ดูวิดีโอคลิป
                              </a>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-full border border-blue-100">
                      {faq.category}
                    </span>
                    {faq.tags && (
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Tag size={12} />
                        {faq.tags.split(',').map((tag, idx) => (
                          <span key={idx} className="bg-gray-100 px-2 py-0.5 rounded text-gray-600">{tag.trim()}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col items-center justify-center p-12">
          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <BookOpen size={32} className="text-gray-300" />
          </div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">ไม่พบคำถามพบบ่อยที่ตรงเงื่อนไข</h3>
          <p className="text-sm text-gray-500 text-center max-w-md">
            คุณสามารถปรับการเลือกหมวดหลัก หรือพิมพ์คำค้นหาใหม่ {isAdmin && 'หรือกดปุ่ม "สร้างคู่มือ FAQ ใหม่" ด้านบน'}เพื่อเติมความรู้ค่ะ
          </p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {faqToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm border border-gray-200">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">ยืนยันการลบ</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">คุณต้องการลบ FAQ นี้ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setFaqToDelete(null)} 
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button 
                onClick={confirmDelete} 
                disabled={isUploadingToGCS}
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isUploadingToGCS && <Loader2 size={14} className="animate-spin" />}
                ลบข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
