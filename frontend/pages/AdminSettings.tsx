import React, { useState, useEffect, useRef } from 'react';
import { Settings, Save, Download, MessageSquare, Trash2, User, Bot, AlertTriangle, Archive, ToggleLeft, ToggleRight, Paperclip, Send, Image as ImageIcon, FileText, X, Eye, ShieldAlert, CheckCircle, ArrowDown, ArrowUp, MessageCircle, Copy, Check, ExternalLink, Key, HelpCircle, RefreshCw, Sparkles } from 'lucide-react';
import { StorageService } from '../services/storageService.ts';
import { ChatSession, ChatMessage, Attachment } from '../types.ts';

interface AdminSettingsProps {
  currentPassword?: string;
  onPasswordChange?: (newPass: string) => void;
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

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB Limit

export default function AdminSettings({ currentPassword, onPasswordChange }: AdminSettingsProps) {
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [msg, setMsg] = useState('');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedBulkChatIds, setSelectedBulkChatIds] = useState<string[]>([]);
  const [chatToDelete, setChatToDelete] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Chat History & API Key States
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [geminiApiKey, setGeminiApiKey] = useState('');

  // LINE Official Account States
  const [showLineModal, setShowLineModal] = useState(false);
  const [lineSecret, setLineSecret] = useState('');
  const [lineAccessToken, setLineAccessToken] = useState('');
  const [lineAutoGreeting, setLineAutoGreeting] = useState(true);
  const [lineGreetingMsg, setLineGreetingMsg] = useState('');
  const [lineStatus, setLineStatus] = useState<{
    hasSecret: boolean;
    hasAccessToken: boolean;
    channelSecretMasked: string;
    channelAccessTokenMasked: string;
    autoReplyGreeting: boolean;
    greetingMessage: string;
  } | null>(null);
  const [lineSaveMsg, setLineSaveMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [lineTestQuestion, setLineTestQuestion] = useState('');
  const [lineTestAnswer, setLineTestAnswer] = useState('');
  const [lineTesting, setLineTesting] = useState(false);

  // Admin Takeover & Input States
  const [adminInput, setAdminInput] = useState('');
  const [attachedFile, setAttachedFile] = useState<Attachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatTopRef = useRef<HTMLDivElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Independent Scroll Control States
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);
  const forceScrollRef = useRef(true);

  const fetchLineSettings = async () => {
    try {
      const res = await fetch('/api/line/settings');
      if (res.ok) {
        const data = await res.json();
        setLineStatus(data);
        setLineAutoGreeting(data.autoReplyGreeting);
        setLineGreetingMsg(data.greetingMessage || '');
      }
    } catch (e) {
      console.warn('Could not fetch LINE settings:', e);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      const sessions = await StorageService.getChatSessions();
      setChatHistory(sessions);
      fetchLineSettings();
    };
    loadData();

    // Listen for storage events (cross-tab sync)
    const handleStorageChange = async () => {
      const sessions = await StorageService.getChatSessions();
      setChatHistory(prev => {
        if (JSON.stringify(prev) !== JSON.stringify(sessions)) {
          return sessions;
        }
        return prev;
      });
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('iptc_chat_updated', handleStorageChange);

    // 2-second interval polling for cross-device sync
    const interval = setInterval(handleStorageChange, 2000);

    // Load saved API Key
    const savedKey = localStorage.getItem('gDriveApiKey') || '';
    setGeminiApiKey(savedKey);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('iptc_chat_updated', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  // When switching selected chat session, force scroll to bottom once
  useEffect(() => {
    forceScrollRef.current = true;
    setIsUserScrolledUp(false);
  }, [selectedChatId]);

  // Smart Auto-Scroll Effect ONLY when forceScrollRef is true
  useEffect(() => {
    if (forceScrollRef.current) {
      const timer = setTimeout(() => {
        scrollToBottomExplicit();
        forceScrollRef.current = false;
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [chatHistory]);

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const isScrolledUp = scrollHeight - scrollTop - clientHeight > 120;
    setIsUserScrolledUp(isScrolledUp);
  };

  const scrollToBottomExplicit = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const scrollToTop = () => {
    forceScrollRef.current = false;
    setIsUserScrolledUp(true);

    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = 0;
      chatContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    chatTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const handleSaveLineSettings = async () => {
    try {
      const res = await fetch('/api/line/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelSecret: lineSecret || undefined,
          channelAccessToken: lineAccessToken || undefined,
          autoReplyGreeting: lineAutoGreeting,
          greetingMessage: lineGreetingMsg
        })
      });
      if (res.ok) {
        setLineSaveMsg('✅ บันทึกการตั้งค่า LINE OA สำเร็จ');
        setLineSecret('');
        setLineAccessToken('');
        fetchLineSettings();
        setTimeout(() => setLineSaveMsg(''), 3500);
      } else {
        setLineSaveMsg('❌ เกิดข้อผิดพลาดในการบันทึก');
      }
    } catch (e: any) {
      setLineSaveMsg('❌ ' + e.message);
    }
  };

  const handleCopyWebhook = () => {
    const webhookUrl = `${window.location.origin}/api/line/webhook`;
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  const handleTestLineAi = async () => {
    if (!lineTestQuestion.trim()) return;
    setLineTesting(true);
    setLineTestAnswer('');
    try {
      const res = await fetch('/api/line/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: lineTestQuestion.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        setLineTestAnswer(data.answer || 'ไม่พบคำตอบ');
      } else {
        setLineTestAnswer('❌ ไม่สามารถประมวลผลคำตอบได้');
      }
    } catch (e: any) {
      setLineTestAnswer('❌ เกิดข้อผิดพลาด: ' + e.message);
    } finally {
      setLineTesting(false);
    }
  };

  const confirmDeleteChat = async () => {
    if (chatToDelete) {
      await StorageService.deleteChatSession(chatToDelete);
      setChatHistory(prev => prev.filter(chat => chat.id !== chatToDelete));
      setSelectedBulkChatIds(prev => prev.filter(id => id !== chatToDelete));
      if (selectedChatId === chatToDelete) {
        setSelectedChatId(null);
      }
      setChatToDelete(null);
    }
  };

  const handleToggleSelectChat = (id: string) => {
    setSelectedBulkChatIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllChats = (list: ChatSession[]) => {
    if (selectedBulkChatIds.length === list.length && list.length > 0) {
      setSelectedBulkChatIds([]);
    } else {
      setSelectedBulkChatIds(list.map(c => c.id));
    }
  };

  const confirmBulkDeleteChats = async () => {
    if (selectedBulkChatIds.length === 0) return;
    if (!confirm(`คุณต้องการลบประวัติแชทที่เลือกทั้งหมด ${selectedBulkChatIds.length} รายการใช่หรือไม่?`)) return;

    const filtered = chatHistory.filter(c => !selectedBulkChatIds.includes(c.id));
    setChatHistory(filtered);
    await StorageService.saveChatSessions(filtered);
    if (selectedChatId && selectedBulkChatIds.includes(selectedChatId)) {
      setSelectedChatId(null);
    }
    setSelectedBulkChatIds([]);
  };

  const handleToggleAdminMode = async () => {
    if (!selectedChatId) return;
    const updated = chatHistory.map(c => {
      if (c.id === selectedChatId) {
        return { ...c, adminMode: !c.adminMode };
      }
      return c;
    });
    setChatHistory(updated);
    await StorageService.saveChatSessions(updated);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      alert(`⚠️ ขนาดไฟล์ (${(file.size / (1024 * 1024)).toFixed(2)} MB) เกินขีดจำกัดสูงสุด 2 MB กรุณาเลือกไฟล์ที่มีขนาดไม่เกิน 2 MB`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setAttachedFile({
        name: file.name,
        type: file.type.startsWith('image/') ? 'image' : 'file',
        dataUrl,
        size: file.size
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAdminSend = async () => {
    if ((!adminInput.trim() && !attachedFile) || !selectedChatId) return;

    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const newMessage: ChatMessage = {
      role: 'model',
      text: adminInput.trim(),
      time: timeStr,
      attachment: attachedFile || undefined
    };

    const updated = chatHistory.map(c => {
      if (c.id === selectedChatId) {
        return {
          ...c,
          adminMode: true,
          messages: [...c.messages, newMessage]
        };
      }
      return c;
    });

    forceScrollRef.current = true;
    setChatHistory(updated);
    setAdminInput('');
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    await StorageService.saveChatSessions(updated);
  };

  const handleAdminKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAdminSend();
    }
  };

  const selectedChat = chatHistory.find(c => c.id === selectedChatId);
  const activeChats = chatHistory.filter(chat => !isOlderThan30Days(chat.date));
  const archivedChats = chatHistory.filter(chat => isOlderThan30Days(chat.date));

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-2 md:gap-4 h-full overflow-hidden relative font-sans">
      {/* Left Sidebar - Chat List & Settings */}
      <div className="w-full md:w-80 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-y-auto flex-shrink-0 max-h-44 md:max-h-none">
        
        {/* CHAT LIST */}
        <div className="p-5 border-b border-gray-100 bg-gray-50/50">
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2 text-[#0033A2] font-bold text-sm">
              <MessageSquare size={16} className="text-[#0033A2]" /> รายการแชททั้งหมด
            </div>
            <button className="border border-emerald-500 bg-white text-emerald-600 px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 hover:bg-emerald-50 shadow-sm transition-colors">
              <Download size={12} /> Excel
            </button>
          </div>

          {/* Admin Multi-Select Action Bar for Chats */}
          {chatHistory.length > 0 && (
            <div className="mb-3 px-3 py-1.5 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-gray-700 font-semibold select-none">
                <input
                  type="checkbox"
                  checked={selectedBulkChatIds.length === chatHistory.length && chatHistory.length > 0}
                  onChange={() => handleSelectAllChats(chatHistory)}
                  className="w-3.5 h-3.5 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                />
                <span>เลือกทั้งหมด ({chatHistory.length})</span>
              </label>

              {selectedBulkChatIds.length > 0 && (
                <button
                  onClick={confirmBulkDeleteChats}
                  className="px-2 py-0.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded text-[11px] flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                >
                  <Trash2 size={12} />
                  <span>ลบที่เลือก ({selectedBulkChatIds.length})</span>
                </button>
              )}
            </div>
          )}
          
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
                          ? 'bg-blue-50 border-blue-200 shadow-sm' 
                          : 'bg-white border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden pr-2 flex-1">
                        <input
                          type="checkbox"
                          checked={selectedBulkChatIds.includes(chat.id)}
                          onChange={() => handleToggleSelectChat(chat.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-3.5 h-3.5 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer flex-shrink-0"
                        />
                        <div className="overflow-hidden flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className={`text-xs font-semibold truncate ${selectedChatId === chat.id ? 'text-blue-800' : 'text-gray-800'}`}>
                              {chat.title}
                            </p>
                            {chat.adminMode && (
                              <span className="text-[9px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full flex-shrink-0">
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400 mt-0.5">{chat.date} • {chat.id}</p>
                        </div>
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

            {/* Archived Chats */}
            <div className="pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowArchived(!showArchived)}
                className="w-full flex justify-between items-center text-left text-[11px] font-bold text-gray-400 uppercase tracking-wider hover:text-gray-600 focus:outline-none"
              >
                <span className="flex items-center gap-1">
                  <Archive size={12} className="text-gray-400" /> คลังเก็บแชทเก่า ({archivedChats.length})
                </span>
                <span>{showArchived ? '▼' : '▶'}</span>
              </button>

              {showArchived && (
                <div className="space-y-2 mt-3 max-h-48 overflow-y-auto pr-1">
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
                        <div className="flex items-center gap-2.5 overflow-hidden pr-2 flex-1">
                          <input
                            type="checkbox"
                            checked={selectedBulkChatIds.includes(chat.id)}
                            onChange={() => handleToggleSelectChat(chat.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-3.5 h-3.5 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer flex-shrink-0"
                          />
                          <div className="overflow-hidden flex-1">
                            <p className={`text-xs font-medium truncate ${selectedChatId === chat.id ? 'text-blue-800' : 'text-gray-800'}`}>
                              {chat.title}
                            </p>
                            <p className="text-[10px] text-gray-400 mt-0.5">{chat.date} • {chat.id}</p>
                          </div>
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

        {/* LINE OFFICIAL ACCOUNT BOT CARD */}
        <div className="p-5 border-b border-gray-100 bg-emerald-50/50">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <MessageCircle size={18} className="text-emerald-600" />
              <span>LINE Official Account</span>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              lineStatus?.hasAccessToken && lineStatus?.hasSecret
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }`}>
              {lineStatus?.hasAccessToken && lineStatus?.hasSecret ? '🟢 เชื่อมต่อแล้ว' : '🟡 รอตั้งค่า'}
            </span>
          </div>
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">
            เชื่อมต่อ AI เพื่อตอบคำถามอัตโนมัติ 24 ชม. ผ่าน LINE OA ด้วยคลังเอกสาร & FAQ
          </p>
          <button
            onClick={() => setShowLineModal(true)}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Settings size={14} />
            <span>ตั้งค่า & ดู Webhook URL</span>
          </button>
        </div>

        {/* SETTINGS BLOCKS */}
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center gap-2 text-orange-500 font-semibold mb-4 text-sm">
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
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm" 
            />
            <div className="flex gap-2">
              <input 
                type="password" 
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="รหัสผ่านใหม่" 
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm" 
              />
              <button 
                onClick={handleUpdatePassword}
                className="bg-gray-400 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-500 transition-colors"
              >
                อัปเดท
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

      {/* Right Content Area - Chat History & Admin Takeover Viewer */}
      <div className="flex-1 min-h-0 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden relative">
        {selectedChat ? (
          <>
            {/* Header with Admin Takeover Toggle */}
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center flex-wrap gap-3 flex-shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-800 text-base">{selectedChat.title}</h3>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                    selectedChat.adminMode 
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                      : 'bg-blue-100 text-blue-800 border border-blue-200'
                  }`}>
                    {selectedChat.adminMode ? <CheckCircle size={12} /> : <Bot size={12} />}
                    {selectedChat.adminMode ? 'โหมด Admin ตอบเอง (Takeover Active)' : 'โหมด AI ตอบอัตโนมัติ'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">Session ID: {selectedChat.id} • {selectedChat.date}</p>
              </div>

              {/* Admin Takeover Toggle Switch */}
              <div className="flex items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
                <span className="text-xs font-semibold text-gray-700">สลับโหมด:</span>
                <button
                  onClick={handleToggleAdminMode}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                    selectedChat.adminMode
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                  }`}
                  title="คลิกเพื่อสลับระหว่าง AI ตอบอัตโนมัติ กับ Admin ตอบเอง"
                >
                  {selectedChat.adminMode ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                  {selectedChat.adminMode ? 'กำลังโหมด Admin ตอบเอง' : 'เปลี่ยนเป็น Admin ตอบเอง'}
                </button>
              </div>
            </div>

            {/* Chat Messages Area Container */}
            <div 
              ref={chatContainerRef}
              onScroll={handleScroll}
              className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 bg-[#f8fafc] relative"
            >
              <div ref={chatTopRef} />
              {selectedChat.messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                    msg.role === 'user' ? 'bg-orange-100 text-orange-600' : 'bg-emerald-100 text-emerald-700 font-bold'
                  }`}>
                    {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                  </div>
                  
                  <div className={`max-w-[95%] sm:max-w-[88%] md:max-w-[85%] rounded-2xl px-4 py-2.5 sm:px-6 sm:py-3.5 shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-[#003399] text-white rounded-tr-sm' 
                      : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm'
                  }`}>
                    <div className="whitespace-pre-wrap text-xs sm:text-[15px] leading-relaxed break-words">
                      {msg.text}
                    </div>

                    {/* Attachment Display */}
                    {msg.attachment && (
                      <div className="mt-3 pt-3 border-t border-gray-100">
                        {msg.attachment.type === 'image' ? (
                          <div className="space-y-2">
                            <img 
                              src={msg.attachment.dataUrl} 
                              alt={msg.attachment.name} 
                              className="max-h-60 rounded-lg object-contain border border-gray-200 bg-black/5" 
                            />
                            <div className="flex items-center justify-between text-xs text-gray-500">
                              <span className="truncate max-w-[200px]">{msg.attachment.name}</span>
                              <a 
                                href={msg.attachment.dataUrl} 
                                download={msg.attachment.name} 
                                className="text-blue-600 hover:underline flex items-center gap-1 font-medium"
                              >
                                <Download size={13} /> ดาวน์โหลด
                              </a>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                            <FileText size={20} className="text-blue-600" />
                            <div className="flex-1 overflow-hidden">
                              <p className="text-xs font-semibold text-gray-800 truncate">{msg.attachment.name}</p>
                              {msg.attachment.size && (
                                <p className="text-[10px] text-gray-400">{(msg.attachment.size / 1024).toFixed(1)} KB</p>
                              )}
                            </div>
                            <a 
                              href={msg.attachment.dataUrl} 
                              download={msg.attachment.name} 
                              className="p-1.5 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 transition-colors"
                              title="ดาวน์โหลดไฟล์"
                            >
                              <Download size={14} />
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    <div className={`text-[11px] mt-2 text-right ${msg.role === 'user' ? 'text-blue-200' : 'text-gray-400'}`}>
                      {msg.time}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={chatBottomRef} />

              {/* Sticky Floating Navigation Controls (Stuck to bottom right inside messages viewport) */}
              <div className="sticky bottom-4 float-right z-40 flex flex-col gap-2 ml-auto pointer-events-auto">
                <button
                  type="button"
                  onClick={scrollToTop}
                  className="w-10 h-10 rounded-full bg-white text-emerald-700 border-2 border-emerald-400 shadow-xl hover:bg-emerald-50 hover:border-emerald-600 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
                  title="เลื่อนไปด้านบนสุด (Top)"
                >
                  <ArrowUp size={22} className="stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onClick={scrollToBottomExplicit}
                  className="w-10 h-10 rounded-full bg-white text-emerald-700 border-2 border-emerald-400 shadow-xl hover:bg-emerald-50 hover:border-emerald-600 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
                  title="เลื่อนไปด้านล่างสุด (Bottom)"
                >
                  <ArrowDown size={22} className="stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Admin Response & Input Box */}
            <div className="p-4 bg-white border-t border-gray-200 flex-shrink-0">
              {selectedChat.adminMode ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      โหมด Admin ตอบเองเปิดอยู่ — ข้อความของคุณจะปรากฏที่หน้าจอผู้ใช้แบบ Real-time
                    </span>
                    <span className="text-[10px] text-emerald-600 font-bold">จำกัดไฟล์แนบสูงสุด 2 MB</span>
                  </div>

                  {/* File Attachment Chip */}
                  {attachedFile && (
                    <div className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg border border-blue-200 text-xs w-fit">
                      {attachedFile.type === 'image' ? <ImageIcon size={14} className="text-blue-600" /> : <FileText size={14} className="text-blue-600" />}
                      <span className="font-semibold text-blue-800 truncate max-w-[200px]">{attachedFile.name}</span>
                      {attachedFile.size && <span className="text-gray-500 text-[10px]">({(attachedFile.size / 1024).toFixed(1)} KB)</span>}
                      <button 
                        onClick={() => setAttachedFile(null)} 
                        className="text-red-500 hover:text-red-700 p-0.5 rounded-full hover:bg-red-50"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {/* Input Box */}
                  <div className="relative flex items-center gap-2">
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept="image/*,.pdf,.doc,.docx,.txt"
                    />
                    <button 
                      type="button" 
                      onClick={() => fileInputRef.current?.click()} 
                      className="p-3 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-xl transition-colors"
                      title="แนบไฟล์หรือรูปภาพ (ไม่เกิน 2 MB)"
                    >
                      <Paperclip size={18} />
                    </button>
                    <input
                      type="text"
                      value={adminInput}
                      onChange={(e) => setAdminInput(e.target.value)}
                      onKeyDown={handleAdminKeyDown}
                      placeholder="พิมพ์ข้อความตอบกลับในฐานะ Admin..."
                      className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <button 
                      onClick={handleAdminSend}
                      disabled={!adminInput.trim() && !attachedFile}
                      className="bg-emerald-600 text-white px-5 py-3 rounded-xl font-medium text-sm flex items-center gap-1.5 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                    >
                      <Send size={16} /> ส่งข้อความ
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-2 text-xs text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-300 flex items-center justify-center gap-2">
                  <Bot size={16} className="text-blue-600" />
                  <span>ปัจจุบันเป็นโหมด AI ตอบอัตโนมัติ คลิกสวิตช์ <b>"เปลี่ยนเป็น Admin ตอบเอง"</b> ด้านบนเพื่อเข้ามารับช่วงต่อ</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center">
            <MessageSquare size={48} className="text-gray-200 mb-4" />
            <h3 className="text-lg font-medium text-gray-700 mb-1">ประวัติการสนทนา</h3>
            <p className="text-sm text-gray-400">เลือกรายการทางซ้ายเพื่อดูรายละเอียดการแชทหรือสลับโหมดตอบเอง</p>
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
      {/* LINE Official Account Settings Modal */}
      {showLineModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#06C755] text-white flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <MessageCircle size={22} className="text-white" />
                <div>
                  <h3 className="font-bold text-base leading-tight">ตั้งค่าการเชื่อมต่อ LINE Official Account</h3>
                  <p className="text-xs text-emerald-100">ตอบคำถามตัวแทน/นายหน้าผ่าน LINE OA ด้วย AI อัตโนมัติ 24 ชม.</p>
                </div>
              </div>
              <button
                onClick={() => setShowLineModal(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-gray-800 text-sm">
              {/* Status Alert */}
              <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                lineStatus?.hasAccessToken && lineStatus?.hasSecret
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <CheckCircle size={20} className={lineStatus?.hasAccessToken && lineStatus?.hasSecret ? 'text-emerald-600 flex-shrink-0 mt-0.5' : 'text-amber-600 flex-shrink-0 mt-0.5'} />
                <div className="text-xs leading-relaxed">
                  <span className="font-bold block text-sm mb-0.5">
                    {lineStatus?.hasAccessToken && lineStatus?.hasSecret ? 'ระบบเชื่อมต่อ LINE OA พร้อมใช้งานแล้ว' : 'ยังไม่ได้ระบุ Channel Secret หรือ Channel Access Token'}
                  </span>
                  {lineStatus?.hasAccessToken && lineStatus?.hasSecret
                    ? 'เมื่อมีผู้ใช้ทักแชทเข้ามาใน LINE OA ระบบจะดึงข้อมูลจากคลังเอกสารและ FAQ มาตอบให้อัตโนมัติทันที'
                    : 'กรุณานำ Channel Secret และ Channel Access Token จาก LINE Developers Console มากรอกด้านล่างเพื่อเปิดใช้งาน'}
                </div>
              </div>

              {/* Step 1: Webhook URL */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-700 uppercase tracking-wider">
                    📌 ขั้นตอนที่ 1: Webhook URL (นำไปใส่ใน LINE Developers Console)
                  </span>
                  <a
                    href="https://developers.line.biz/console/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                  >
                    <span>ไปที่ LINE Developers</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}/api/line/webhook`}
                    className="flex-1 bg-white px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs text-slate-800 select-all"
                  />
                  <button
                    onClick={handleCopyWebhook}
                    className="bg-[#003399] hover:bg-[#002266] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    {copiedWebhook ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedWebhook ? 'คัดลอกแล้ว!' : 'คัดลอก'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-gray-500">
                  * ในเมนู <b>Messaging API</b> &gt; <b>Webhook URL</b> ให้วางลิงก์นี้ แล้วกด <b>Update</b> และเปิดสวิตช์ <b>Use Webhook</b> เป็น <b>On</b>
                </p>
              </div>

              {/* Step 2: Credentials */}
              <div className="space-y-4">
                <div className="font-bold text-xs text-slate-700 uppercase tracking-wider">
                  🔑 ขั้นตอนที่ 2: กรอกกุญแจเชื่อมต่อ (Channel Credentials)
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-gray-700">Channel Secret</label>
                    {lineStatus?.channelSecretMasked && (
                      <span className="text-[11px] text-gray-400 font-mono">ปัจจุบัน: {lineStatus.channelSecretMasked}</span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={lineSecret}
                    onChange={(e) => setLineSecret(e.target.value)}
                    placeholder={lineStatus?.hasSecret ? 'กรอกค่าใหม่หากต้องการเปลี่ยนแปลง...' : 'กรอก Channel Secret จาก Basic Settings...'}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">หาได้จากแท็บ <b>Basic settings</b> ใน LINE Developers Console</p>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-gray-700">Channel Access Token (Long-Lived)</label>
                    {lineStatus?.channelAccessTokenMasked && (
                      <span className="text-[11px] text-gray-400 font-mono">ปัจจุบัน: {lineStatus.channelAccessTokenMasked}</span>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={lineAccessToken}
                    onChange={(e) => setLineAccessToken(e.target.value)}
                    placeholder={lineStatus?.hasAccessToken ? 'กรอก Token ใหม่หากต้องการเปลี่ยนแปลง...' : 'กรอก Channel Access Token จากแท็บ Messaging API...'}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">หาได้จากแท็บ <b>Messaging API</b> &gt; หัวข้อ <b>Channel access token (long-lived)</b> (กดปุ่ม Issue)</p>
                </div>

                {/* Auto Greeting */}
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={lineAutoGreeting}
                      onChange={(e) => setLineAutoGreeting(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-gray-800">ส่งข้อความต้อนรับอัตโนมัติเมื่อผู้ใช้เพิ่มเพื่อน (Auto Greeting on Follow)</span>
                  </label>

                  {lineAutoGreeting && (
                    <textarea
                      rows={2}
                      value={lineGreetingMsg}
                      onChange={(e) => setLineGreetingMsg(e.target.value)}
                      placeholder="ข้อความทักทายเมื่อมีคนเพิ่มเพื่อน..."
                      className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  )}
                </div>

                {/* Save Button */}
                <div className="flex items-center justify-between pt-2">
                  {lineSaveMsg ? (
                    <span className="text-xs font-semibold text-emerald-600">{lineSaveMsg}</span>
                  ) : (
                    <span className="text-[11px] text-gray-400">* ข้อมูลจะถูกจัดเก็บอย่างปลอดภัยบน Cloud Storage</span>
                  )}
                  <button
                    onClick={handleSaveLineSettings}
                    className="bg-[#06C755] hover:bg-[#05a847] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  >
                    <Save size={14} />
                    <span>บันทึกการตั้งค่า LINE OA</span>
                  </button>
                </div>
              </div>

              {/* Step 3: Test Sandbox */}
              <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 p-4 rounded-xl border border-blue-100 space-y-3">
                <div className="flex items-center gap-2 text-[#003399] font-bold text-xs">
                  <Sparkles size={16} />
                  <span>ทดสอบการตอบคำถามของ AI บน LINE (Live Sandbox)</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lineTestQuestion}
                    onChange={(e) => setLineTestQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTestLineAi()}
                    placeholder="พิมพ์คำถามทดสอบ เช่น ใบอนุญาตหมดอายุ 2 ปี ต้องทำอย่างไร..."
                    className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleTestLineAi}
                    disabled={lineTesting || !lineTestQuestion.trim()}
                    className="bg-[#003399] hover:bg-[#002266] text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {lineTesting ? <RefreshCw size={12} className="animate-spin" /> : <Send size={12} />}
                    <span>{lineTesting ? 'กำลังประมวลผล...' : 'ทดสอบ'}</span>
                  </button>
                </div>

                {lineTestAnswer && (
                  <div className="p-3 bg-white rounded-lg border border-blue-200 text-xs leading-relaxed whitespace-pre-wrap text-gray-700 max-h-48 overflow-y-auto">
                    <span className="font-bold text-emerald-700 block mb-1">🤖 ผลลัพธ์ที่ AI จะส่งกลับไปยัง LINE:</span>
                    {lineTestAnswer}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
              <span>IPTC Viriyah AI Assistant Platform</span>
              <button
                onClick={() => setShowLineModal(false)}
                className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
