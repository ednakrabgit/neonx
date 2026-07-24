import React, { useState, useEffect } from 'react';
import { Settings, Save, Download, MessageSquare, Trash2, User, Bot, AlertTriangle, Cloud, Archive } from 'lucide-react';
import { StorageService } from '../services/storageService.ts';

interface AdminSettingsProps {
  currentPassword?: string;
  onPasswordChange?: (newPass: string) => void;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  time: string;
}

interface ChatSession {
  id: string;
  date: string;
  title: string;
  messages: ChatMessage[];
}

const parseThaiDate = (dateStr: string): Date => {
  try {
    const [datePart, timePart] = dateStr.trim().split(' ');
    const [d, m, y] = datePart.split('/').map(Number);
    const adYear = y - 543;
    let hour = 0;
    let minute = 0;
    if (timePart) {
      const [h, min] = timePart.split(':').map(Number);
      hour = h;
      minute = min;
    }
    return new Date(adYear, m - 1, d, hour, minute);
  } catch (e) {
    return new Date();
  }
};

const isOlderThan30Days = (dateStr: string): boolean => {
  const date = parseThaiDate(dateStr);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = diffTime / (1000 * 60 * 60 * 24);
  return diffDays > 30;
};

export default function AdminSettings({ currentPassword, onPasswordChange }: AdminSettingsProps) {
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [msg, setMsg] = useState('');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [chatToDelete, setChatToDelete] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Chat History & API Key States
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [geminiApiKey, setGeminiApiKey] = useState('');

  useEffect(() => {
    const loadData = async () => {
      const sessions = await StorageService.getChatSessions();
      setChatHistory(sessions);
    };
    loadData();

    // Load saved API Key
    const savedKey = localStorage.getItem('gDriveApiKey') || '';
    setGeminiApiKey(savedKey);
  }, []);

  const handleUpdatePassword = () => {
    if (oldPass !== currentPassword) {
      setMsg('รหัสผ่านเดิมไม่ถูกต้อง');
      return;
    }
    if (!newPass) {
      setMsg('กรุณากรอกรหัสผ่านใหม่');
      return;
    }
    if (onPasswordChange) {
      onPasswordChange(newPass);
      setMsg('เปลี่ยนรหัสผ่านสำเร็จ');
      setOldPass('');
      setNewPass('');
      
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const handleSaveApiKey = () => {
    localStorage.setItem('gDriveApiKey', geminiApiKey);
    setMsg('บันทึก API Key สำเร็จ');
    setTimeout(() => setMsg(''), 3000);
  };

  const confirmDeleteChat = async () => {
    if (chatToDelete) {
      await StorageService.deleteChatSession(chatToDelete);
      setChatHistory(chatHistory.filter(chat => chat.id !== chatToDelete));
      if (selectedChatId === chatToDelete) {
        setSelectedChatId(null);
      }
      setChatToDelete(null);
    }
  };

  const selectedChat = chatHistory.find(c => c.id === selectedChatId);

  const activeChats = chatHistory.filter(chat => !isOlderThan30Days(chat.date));
  const archivedChats = chatHistory.filter(chat => isOlderThan30Days(chat.date));

  return (
    <div className="flex-1 flex gap-4 h-full overflow-hidden relative font-sans">
      {/* Left Sidebar - Chat List & Settings */}
      <div className="w-80 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-y-auto flex-shrink-0">
        
        {/* CHAT LIST (NOW AT THE VERY TOP) */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-[#003399] font-bold text-sm">
              <MessageSquare size={16} /> รายการแชททั้งหมด
            </div>
            <button className="border border-emerald-500 bg-white text-emerald-600 px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 hover:bg-emerald-50 shadow-sm transition-colors">
              <Download size={12} /> Excel
            </button>
          </div>
          
          <div className="space-y-4">
            {/* Active Chats (30 Days or newer) */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                แชทล่าสุด (ย้อนหลัง 30 วัน) ({activeChats.length})
              </div>
              {activeChats.length > 0 ? (
                <div className="space-y-2">
                  {activeChats.map(chat => (
                    <div 
                      key={chat.id} 
                      onClick={() => setSelectedChatId(chat.id)}
                      className={`flex items-center justify-between p-3 rounded-lg border transition-all group cursor-pointer ${
                        selectedChatId === chat.id 
                          ? 'bg-blue-50 border-blue-200' 
                          : 'bg-white border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="overflow-hidden pr-2">
                        <p className={`text-xs font-semibold truncate ${selectedChatId === chat.id ? 'text-blue-800' : 'text-gray-800'}`}>
                          {chat.title}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{chat.date} • {chat.id}</p>
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setChatToDelete(chat.id);
                        }}
                        className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                        title="ลบประวัติ"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-xs text-gray-400 py-4 bg-white rounded-lg border border-dashed border-gray-200">
                  ไม่มีรายการแชทล่าสุด
                </div>
              )}
            </div>

            {/* Archived Chats (Older than 30 Days) */}
            <div className="pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowArchived(!showArchived)}
                className="w-full flex justify-between items-center text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider hover:text-gray-600 focus:outline-none"
              >
                <span className="flex items-center gap-1">
                  <Archive size={12} className="text-gray-400" /> คลังเก็บแชทเก่า (Archived) ({archivedChats.length})
                </span>
                <span>{showArchived ? '▼' : '▶'}</span>
              </button>

              {showArchived && (
                <div className="space-y-2 mt-3 max-h-48 overflow-y-auto pr-1 animate-fade-in">
                  {archivedChats.length > 0 ? (
                    archivedChats.map(chat => (
                      <div 
                        key={chat.id} 
                        onClick={() => setSelectedChatId(chat.id)}
                        className={`flex items-center justify-between p-3 rounded-lg border transition-all group cursor-pointer ${
                          selectedChatId === chat.id 
                            ? 'bg-blue-50 border-blue-200' 
                            : 'bg-white border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <div className="overflow-hidden pr-2">
                          <p className={`text-xs font-medium truncate ${selectedChatId === chat.id ? 'text-blue-800' : 'text-gray-800'}`}>
                            {chat.title}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">{chat.date} • {chat.id}</p>
                        </div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setChatToDelete(chat.id);
                          }}
                          className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                          title="ลบประวัติ"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-xs text-gray-400 py-4 bg-white rounded-lg border border-dashed border-gray-200 mt-2">
                      ไม่มีประวัติการแชทเก่า
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SETTINGS BLOCKS */}
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center gap-2 text-orange-500 font-semibold mb-4">
            <Settings size={18} /> ตั้งค่าประวัติการแชท
          </div>
          <div className="mb-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">ระยะเวลาจัดเก็บ (วัน)</label>
            <div className="flex gap-2">
              <input type="number" defaultValue={15} className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500" />
              <button className="bg-orange-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1 hover:bg-orange-600">
                <Save size={14} /> บันทึก
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">ข้อมูลการแชทที่มีอายุเกิน 15 วัน จะถูกลบออกอัตโนมัติ</p>
          </div>
        </div>

        <div className="p-5 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800 text-sm mb-4">ตั้งค่า AI Engine API</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">GEMINI API KEY (หลัก)</label>
              <div className="flex gap-2">
                <input 
                  type="password" 
                  value={geminiApiKey} 
                  onChange={(e) => setGeminiApiKey(e.target.value)} 
                  className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-600" 
                  placeholder="กรอก Gemini API Key..."
                />
                <button 
                  onClick={handleSaveApiKey}
                  className="bg-orange-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1 hover:bg-orange-600"
                >
                  <Save size={14} /> บันทึก
                </button>
              </div>
            </div>
            
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">GEMINI API KEY (สำรอง 1)</label>
              <input type="password" defaultValue="AQ.Ab8RN6JLUYbcVL8dAM7JFqyErLJjNjraug8bLTGVCg2" className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-600 bg-gray-50" />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">GEMINI API KEY (สำรอง 2)</label>
              <input type="password" defaultValue="AQ.Ab8RN6L825bPs7ahspL1wTqxeDp0v8NZWG4oF3BK0_A" className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-600 bg-gray-50" />
            </div>

            <div className="pt-3 border-t border-gray-100">
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">CHATGPT API KEY</label>
              <input type="password" placeholder="sk-..." className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-600 bg-gray-50" />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">CLAUDE API KEY</label>
              <input type="password" placeholder="sk-ant-..." className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-mono text-gray-600 bg-gray-50" />
            </div>

            <p className="text-[10px] text-gray-400">ค่า API Key สำหรับจำลองการตอบคำถาม กรณีที่ค่าว่างจะใช้ค่า Default จาก Environment</p>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-orange-500 font-semibold text-sm mb-4">
            <Settings size={16} /> เปลี่ยนรหัสผ่าน Admin
          </div>
          <div className="space-y-2">
            <input 
              type="password" 
              value={oldPass}
              onChange={(e) => setOldPass(e.target.value)}
              placeholder="รหัสผ่านเดิม" 
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
            />
            <div className="flex gap-2">
              <input 
                type="password" 
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="รหัสผ่านใหม่" 
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
              />
              <button 
                onClick={handleUpdatePassword}
                className="bg-gray-400 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-500 transition-colors"
              >
                อัพเดท
              </button>
            </div>
            {msg && (
              <p className={`text-xs mt-1 ${msg.includes('สำเร็จ') ? 'text-green-500' : 'text-red-500'}`}>
                {msg}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right Content Area - Chat History Viewer */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
        {selectedChat ? (
          <>
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
              <div>
                <h3 className="font-semibold text-gray-800">{selectedChat.title}</h3>
                <p className="text-xs text-gray-500">Session ID: {selectedChat.id} • {selectedChat.date}</p>
              </div>
              <button className="text-sm text-blue-600 hover:underline font-medium">ส่งออกแชทนี้</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#f8fafc]">
              {selectedChat.messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                    msg.role === 'user' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                  </div>
                  
                  <div className={`max-w-[75%] rounded-2xl px-5 py-3.5 shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-[#003399] text-white rounded-tr-sm' 
                      : 'bg-white border border-gray-100 text-gray-700 rounded-tl-sm'
                  }`}>
                    <div className="whitespace-pre-wrap text-[14px] leading-relaxed">
                      {msg.text}
                    </div>
                    <div className={`text-[11px] mt-2 text-right ${msg.role === 'user' ? 'text-blue-200' : 'text-gray-400'}`}>
                      {msg.time}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center">
            <MessageSquare size={48} className="text-gray-200 mb-4" />
            <h3 className="text-lg font-medium text-gray-700 mb-1">ประวัติการสนทนา</h3>
            <p className="text-sm text-gray-400">เลือกรายการทางซ้ายเพื่อดูรายละเอียดการแชท</p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {chatToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm border border-gray-200">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">ยืนยันการลบ</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">คุณต้องการลบประวัติการแชทนี้ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setChatToDelete(null)} 
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button 
                onClick={confirmDeleteChat} 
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
