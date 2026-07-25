import React, { useState } from 'react';
import { Globe, Plus, RefreshCw, Trash2, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';

interface WebSource {
  id: string;
  title: string;
  url: string;
  status: string;
  tags: string[];
  lastSync: string;
}

const MASTER_TAGS = [
  "ประกันภัย", "วินาศภัย", "คปภ", "ใบอนุญาต", "ต่ออายุ", "จรรยาบรรณ", "ตัวแทน", "นายหน้า", 
  "ศูนย์ฝึกอบรม", "อบรม", "สัมมนา", "สอบ", "หลักสูตร", "ศว", "พ.ร.บ", "พรบ", "กรมธรรม์", 
  "เบี้ยประกัน", "ผู้เอาประกัน", "วิริยะประกันภัย", "วิริยะ", "เคลม", "สินไหม", "คุ้มครอง", 
  "รถยนต์", "อัคคีภัย", "เบ็ดเตล็ด", "ขนส่ง", "สุขภาพ", "อุบัติเหตุ", "PDPA", "ข้อมูลส่วนบุคคล", 
  "ฟอกเงิน", "AML", "ทวงถามหนี้", "EV", "รถยนต์ไฟฟ้า"
];

export default function WebSources() {
  const [sourceToDelete, setSourceToDelete] = useState<string | null>(null);
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const [sources, setSources] = useState<WebSource[]>([
    {
      id: '1',
      title: 'วิริยะประกันภัย',
      url: 'https://www.viriyah.co.th/',
      status: 'ดึงข้อมูลสำเร็จ (HTTP 200)',
      tags: ['viriyah', 'ประกันภัย', 'วินาศภัย', 'คปภ', 'ใบอนุญาต', 'ต่ออายุ'],
      lastSync: '15/7/2569 14:54:04'
    },
    {
      id: '2',
      title: 'สำนักงานคณะกรรมการกำกับและส่งเสริมการประกอบ...',
      url: 'https://www.oic.or.th/',
      status: 'สำนักงานคณะกรรมการกำกับและส่งเสริมการประกอบธุรกิจประกันภัย',
      tags: ['ประกันภัย', 'วินาศภัย', 'คปภ', 'ใบอนุญาต', 'ต่ออายุ', 'จรรยาบรรณ'],
      lastSync: '15/7/2569 14:54:46'
    }
  ]);

  const [formData, setFormData] = useState({
    title: '',
    url: '',
    tags: ''
  });

  const handleAddSource = () => {
    if (!formData.title || !formData.url) {
      alert('กรุณากรอกชื่อแหล่งข้อมูลและ URL');
      return;
    }

    const newSource: WebSource = {
      id: Date.now().toString(),
      title: formData.title,
      url: formData.url,
      status: 'กำลังดึงข้อมูล...',
      tags: formData.tags.split(',').map(t => t.trim()).filter(t => t),
      lastSync: new Date().toLocaleString('th-TH')
    };

    setSources([newSource, ...sources]);
    setFormData({ title: '', url: '', tags: '' });

    // Simulate sync success after 2 seconds
    setTimeout(() => {
      setSources(prev => prev.map(s => 
        s.id === newSource.id ? { ...s, status: 'ดึงข้อมูลสำเร็จ (HTTP 200)' } : s
      ));
    }, 2000);
  };

  const confirmDelete = () => {
    if (sourceToDelete) {
      setSources(sources.filter(s => s.id !== sourceToDelete));
      setSourceToDelete(null);
    }
  };

  const handleSync = (id: string) => {
    setSources(sources.map(s => 
      s.id === id ? { ...s, status: 'กำลังดึงข้อมูล...', lastSync: new Date().toLocaleString('th-TH') } : s
    ));
    setTimeout(() => {
      setSources(prev => prev.map(s => 
        s.id === id ? { ...s, status: 'ดึงข้อมูลสำเร็จ (HTTP 200)' } : s
      ));
    }, 1500);
  };

  const handleGenerateTags = async () => {
    setIsGeneratingTags(true);
    
    // Simulate AI processing delay
    await new Promise(resolve => setTimeout(resolve, 800));

    const textToAnalyze = (formData.title + " " + formData.url).toLowerCase();
    const foundTags = MASTER_TAGS.filter(tag => textToAnalyze.includes(tag.toLowerCase()));

    // If no tags found, provide some defaults based on category
    if (foundTags.length === 0) {
      foundTags.push("ประกันภัย", "วิริยะ");
    }

    setFormData(prev => ({ ...prev, tags: foundTags.join(', ') }));
    setIsGeneratingTags(false);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-4 relative">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex-shrink-0">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2 text-[#003399] font-semibold text-lg">
            <Globe size={20} />
            แหล่งข้อมูลจากเว็บไซต์ (Website Sources)
          </div>
          <button 
            onClick={() => setFormData({ title: '', url: '', tags: '' })}
            className="bg-gray-100 text-gray-600 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-200"
          >
            ล้างข้อมูล
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-6">แอดมินสามารถเพิ่มดึงเนื้อหาจากเว็บไซต์เพื่อเพิ่มฐานความรู้ให้ AI ตอบคำถามได้กว้างขึ้น</p>

        <div className="grid grid-cols-2 gap-6 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ชื่อแหล่งข้อมูล / หน้าเว็บ</label>
            <input 
              type="text" 
              value={formData.title}
              onChange={(e) => setFormData({...formData, title: e.target.value})}
              placeholder="เช่น คปภ. หน้าแรก" 
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL เว็บไซต์</label>
            <input 
              type="text" 
              value={formData.url}
              onChange={(e) => setFormData({...formData, url: e.target.value})}
              placeholder="https://www.oic.or.th/..." 
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
            />
          </div>
        </div>
        <div className="mb-6">
          <div className="flex justify-between items-center mb-1">
            <label className="block text-sm font-medium text-gray-700">แท็ก (คั่นด้วยจุลภาค)</label>
            <button 
              type="button" 
              onClick={handleGenerateTags} 
              disabled={isGeneratingTags || (!formData.title && !formData.url)}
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
            placeholder="คปภ, กฎระเบียบ, ข่าวสาร" 
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
          />
        </div>
        <div className="flex justify-end">
          <button 
            onClick={handleAddSource}
            className="bg-emerald-500 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-600 transition-colors flex items-center gap-2"
          >
            <Plus size={16} /> บันทึกและดึงข้อมูล
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {sources.map((source) => (
          <div key={source.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex flex-col hover:shadow-md transition-shadow">
            <h4 className="font-semibold text-gray-800 mb-1 truncate" title={source.title}>{source.title}</h4>
            <a href={source.url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline mb-2 truncate" title={source.url}>{source.url}</a>
            <p className={`text-xs mb-4 line-clamp-2 ${source.status.includes('สำเร็จ') ? 'text-green-600' : source.status.includes('กำลัง') ? 'text-orange-500' : 'text-gray-500'}`}>
              {source.status}
            </p>
            
            <div className="flex flex-wrap gap-1.5 mb-4 flex-1 overflow-hidden" style={{ maxHeight: '80px' }}>
              {source.tags.map((tag, tIdx) => (
                <span key={tIdx} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] rounded-md border border-gray-200">
                  {tag}
                </span>
              ))}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100 mt-auto">
              <span className="text-[11px] text-gray-400">ดึงข้อมูลล่าสุด: {source.lastSync}</span>
              <div className="flex gap-2">
                <button onClick={() => handleSync(source.id)} className="text-orange-400 hover:text-orange-500 p-1" title="ซิงค์ข้อมูลใหม่"><RefreshCw size={14} /></button>
                <button onClick={() => setSourceToDelete(source.id)} className="text-red-400 hover:text-red-500 p-1" title="ลบแหล่งข้อมูล"><Trash2 size={14} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Delete Confirmation Modal */}
      {sourceToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm border border-gray-200">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">ยืนยันการลบ</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">คุณต้องการลบแหล่งข้อมูลนี้ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setSourceToDelete(null)} 
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button 
                onClick={confirmDelete} 
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
              >
                ลบข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
