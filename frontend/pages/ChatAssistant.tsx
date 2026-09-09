import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Layers, FileText, Plus, CheckCircle2, ExternalLink, Download, Image as ImageIcon, ShieldCheck, Clock, ArrowDown, ArrowUp, Mic, MicOff, Volume2, VolumeX, Square, Play, Sparkles } from 'lucide-react';
import { Message, FAQItem, DocItem, ChatSession, ChatMessage, Attachment } from '../types.ts';
import { GoogleGenAI } from '@google/genai';
import { StorageService } from '../services/storageService.ts';

// Find best natural Thai female voice across browsers (Edge Natural, Chrome, Windows, Apple)
function getBestThaiFemaleVoice(voices: SpeechSynthesisVoice[], preferredVoiceName?: string): { voice: SpeechSynthesisVoice | null; isExplicitFemale: boolean } {
  if (!voices || voices.length === 0) {
    return { voice: null, isExplicitFemale: false };
  }

  // 0. User's manually preferred voice
  if (preferredVoiceName && preferredVoiceName !== 'GOOGLE_HD_FEMALE' && preferredVoiceName !== 'DEFAULT_FEMALE') {
    const matched = voices.find(v => v.name === preferredVoiceName);
    if (matched) {
      const isFem = !matched.name.toLowerCase().includes('niwat') && !matched.name.toLowerCase().includes('male') && !matched.name.toLowerCase().includes('man');
      if (isFem) return { voice: matched, isExplicitFemale: true };
    }
  }

  const thaiVoices = voices.filter(v => {
    const l = v.lang.toLowerCase();
    const n = v.name.toLowerCase();
    const isThai = l.startsWith('th') || l.includes('th') || n.includes('thai') || n.includes('ภาษาไทย') || n.includes('premwadee') || n.includes('achara');
    const isNotMale = !n.includes('niwat') && !n.includes('male') && !n.includes('man') && !n.includes('david') && !n.includes('george');
    return isThai && isNotMale;
  });

  if (thaiVoices.length === 0) {
    return { voice: null, isExplicitFemale: false };
  }

  // 1. Natural / Neural Thai Female voices (e.g., Microsoft Premwadee Online (Natural), Microsoft Achara Online (Natural))
  const naturalFemale = thaiVoices.find(v => {
    const n = v.name.toLowerCase();
    const isNatural = n.includes('natural') || n.includes('online') || n.includes('neural');
    const isFemale = n.includes('premwadee') || n.includes('achara') || n.includes('female');
    return isNatural || isFemale;
  });
  if (naturalFemale) return { voice: naturalFemale, isExplicitFemale: true };

  // 2. Known Thai Female voices (Premwadee, Achara, Google ภาษาไทย, Kanya, Narisa, Pattara, Siri)
  const knownFemale = thaiVoices.find(v => {
    const n = v.name.toLowerCase();
    return (
      n.includes('premwadee') ||
      n.includes('achara') ||
      n.includes('ภาษาไทย') ||
      n.includes('google') ||
      n.includes('kanya') ||
      n.includes('narisa') ||
      n.includes('pattara') ||
      n.includes('siri') ||
      n.includes('female') ||
      n.includes('woman')
    );
  });
  if (knownFemale) return { voice: knownFemale, isExplicitFemale: true };

  // 3. Fallback to any strictly non-male Thai voice
  return { voice: thaiVoices[0], isExplicitFemale: true };
}

// Clean text for speech synthesis to make it sound human-like, natural, and conversational
function cleanTextForSpeech(text: string): string {
  if (!text) return '';
  let cleaned = text;

  // Strip external sources, video links and footnotes from being read aloud
  cleaned = cleaned.split('\n\n**แหล่งข้อมูลอ้างอิงภายนอก:**')[0];
  cleaned = cleaned.split('แหล่งข้อมูลอ้างอิงภายนอก:')[0];
  cleaned = cleaned.split('ดูเพิ่มเติม (YouTube):')[0];
  cleaned = cleaned.split('ดูเพิ่มเติม (Video):')[0];
  
  // Clean markdown headers, styles & table formatting
  cleaned = cleaned.replace(/^\|.*\|$/gm, ' ');
  cleaned = cleaned.replace(/\|/g, ' ');
  cleaned = cleaned.replace(/-{3,}/g, ' ');
  cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');
  cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1');
  cleaned = cleaned.replace(/__([^_]+)__/g, '$1');
  cleaned = cleaned.replace(/_([^_]+)_/g, '$1');
  cleaned = cleaned.replace(/`([^`]+)`/g, '$1');
  cleaned = cleaned.replace(/###?\s*/g, '');
  
  // Replace markdown links [title](url) -> title
  cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  cleaned = cleaned.replace(/\[cite:[^\]]*\]/gi, '');
  cleaned = cleaned.replace(/https?:\/\/\S+/gi, '');
  
  // Smooth out document reference lines
  cleaned = cleaned.replace(/📄\s*\*\*อ้างอิง(?:จาก)?(?:คลัง)?เอกสารศูนย์ฝึก:\*\*\s*([^\n]+)/gi, 'อ้างอิงจากเอกสาร $1');
  cleaned = cleaned.replace(/📄\s*อ้างอิงเอกสารศูนย์ฝึก:\s*([^\n]+)/gi, 'อ้างอิงจากเอกสาร $1');

  // Convert numbering like "1. ", "2. " into natural conversational pauses
  cleaned = cleaned.replace(/^\s*(\d+)\.\s+/gm, ' ข้อ $1. ');
  cleaned = cleaned.replace(/\n\s*-\s+/g, ' และ ');
  cleaned = cleaned.replace(/\n\s*\*\s+/g, ' และ ');

  // Remove symbol clutter & emojis
  cleaned = cleaned.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');
  cleaned = cleaned.replace(/[•▪▫▶►★☆✦✧✓✔✕✖📄💡🎬🚀↗📌📢✨🔊🔈]/g, ' ');

  // Standardize common Thai & insurance acronyms for natural pronunciation
  cleaned = cleaned.replace(/\bCPD\b/gi, 'ซีพีดี');
  cleaned = cleaned.replace(/\bFAQ\b/gi, 'คำถามที่พบบ่อย');
  cleaned = cleaned.replace(/\bAI\b/gi, 'เอไอ');
  cleaned = cleaned.replace(/\bIPTC\b/gi, 'ไอพีทีซี');
  cleaned = cleaned.replace(/\bPDF\b/gi, 'พีดีเอฟ');
  cleaned = cleaned.replace(/\bLINE\b/gi, 'ไลน์');
  cleaned = cleaned.replace(/\bOA\b/gi, 'โอเอ');
  cleaned = cleaned.replace(/\bพ\.?ร\.?บ\b/gi, 'พ.ร.บ.');
  cleaned = cleaned.replace(/\bค\.?ป\.?ภ\b/gi, 'คปภ.');
  cleaned = cleaned.replace(/\bบมจ\./gi, 'บริษัท');
  cleaned = cleaned.replace(/\bโทร\./gi, 'โทรศัพท์');
  cleaned = cleaned.replace(/\bอีเมล\b|\be-?mail\b/gi, 'อีเมล');
  cleaned = cleaned.replace(/\bwww\./gi, 'เว็บไซต์ ');

  // Clean excess parenthesis and repeated punctuation that glitch TTS
  cleaned = cleaned.replace(/[()\[\]{}]/g, ' ');
  cleaned = cleaned.replace(/\.{2,}/g, '.');

  // Natural pause on linebreaks
  cleaned = cleaned.replace(/\n+/g, ' ');
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return cleaned;
}

// Extract YouTube video ID and full URL from message text
function extractYoutubeVideos(text: string) {
  const regex = /(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11}))/gi;
  const videos: { url: string; id: string }[] = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (!videos.some(v => v.id === match[2])) {
      const startIndex = match.index;
      let endIndex = startIndex;
      while (endIndex < text.length && !/\s|\]|\)/.test(text[endIndex])) {
        endIndex++;
      }
      const fullUrl = text.substring(startIndex, endIndex);
      videos.push({ url: fullUrl, id: match[2] });
    }
  }
  return videos;
}

// Generate dynamic suggestions based on query and answer
function generateDynamicSuggestions(query: string, answer: string): string[] {
  const textToAnalyze = (query + " " + answer).toLowerCase();

  const poolRenewal = [
    'ต่อใบอนุญาตใช้เอกสารอะไรบ้าง',
    'ค่าธรรมเนียมต่อใบอนุญาตเท่าไหร่',
    'ใบอนุญาตหมดอายุต้องสอบใหม่ไหม',
    'ต่ออายุครั้งที่ 4 ต้องอบรมกี่ชั่วโมง',
    'ช่องทางยื่นต่อใบอนุญาต คปภ',
    'การอบรม CPD ยื่นเรื่องอย่างไร'
  ];

  const poolTraining = [
    'ค่าอบรมแต่ละหลักสูตรเท่าไหร่',
    'ตารางอบรม คปภ ปี 2569',
    'จองอบรมแล้วยกเลิกได้ไหม',
    'ขอใบรับรองอบรมได้ช่องทางไหน',
    'อบรมเก็บชั่วโมงออนไลน์ทำอย่างไร',
    'ติดต่อจองอบรมกลุ่มใหญ่'
  ];

  const poolExam = [
    'เกณฑ์คะแนนสอบผ่าน คปภ',
    'แนวข้อสอบตัวแทนวินาศภัย',
    'สมัครสอบ คปภ ได้ที่ไหนบ้าง',
    'ค่าธรรมเนธรรมสมัครสอบ คปภ',
    'ถ้าสอบไม่ผ่านต้องทำอย่างไร'
  ];

  const poolGeneral = [
    'ประกันวินาศภัยคืออะไร',
    'ประกันชั้น 1 คุ้มครองอะไรบ้าง',
    'ขั้นตอนการเคลมประกันวิริยะ',
    'ติดต่อทีมอบรมวิริยะช่องทางไหน',
    'พ.ร.บ. คุ้มครองอะไรบ้าง',
    'ตัวแทนกับนายหน้าต่างกันอย่างไร'
  ];

  let selectedPool: string[] = [];

  if (textToAnalyze.includes('ต่ออายุ') || textToAnalyze.includes('ใบอนุญาต') || textToAnalyze.includes('หมดอายุ') || textToAnalyze.includes('cpd')) {
    selectedPool = [...poolRenewal];
  } else if (textToAnalyze.includes('อบรม') || textToAnalyze.includes('หลักสูตร') || textToAnalyze.includes('ตารางอบรม') || textToAnalyze.includes('ชั่วโมง')) {
    selectedPool = [...poolTraining];
  } else if (textToAnalyze.includes('สอบ') || textToAnalyze.includes('คปภ') || textToAnalyze.includes('เกณฑ์') || textToAnalyze.includes('แนวข้อสอบ')) {
    selectedPool = [...poolExam];
  } else {
    selectedPool = [...poolGeneral];
  }

  if (selectedPool.length < 4) {
    selectedPool = [...selectedPool, ...poolGeneral];
  }

  const uniquePool = Array.from(new Set(selectedPool));

  for (let i = uniquePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [uniquePool[i], uniquePool[j]] = [uniquePool[j], uniquePool[i]];
  }

  return uniquePool.slice(0, 4);
}

const DEFAULT_GREETING_SUGGESTIONS = [
  'ต่อใบอนุญาตใช้เอกสารอะไรบ้าง',
  'ค่าธรรมเนียมต่อใบอนุญาตเท่าไหร่',
  'เกณฑ์คะแนนสอบผ่าน คปภ',
  'ขั้นตอนการเคลมประกันวิริยะ'
];

// Extract training center document references from message text
function extractDocReferences(text: string, documents: DocItem[]) {
  if (!text) return { matches: [], foundDocs: [] };

  const refRegex = /(?:📄\s*\*\*อ้างอิง(?:จาก)?(?:คลัง)?เอกสารศูนย์ฝึก:\*\*\s*|อ้างอิง:\s*เอกสาร\s*|อ้างอิง:\s*FAQ\s*-\s*)([^\n]+)/gi;
  const matches: string[] = [];
  let match;
  while ((match = refRegex.exec(text)) !== null) {
    if (match[1]) {
      const cleanName = match[1].replace(/^\*\*|\*\*$/g, '').trim();
      if (cleanName && !matches.includes(cleanName)) {
        matches.push(cleanName);
      }
    }
  }

  const foundDocs: DocItem[] = [];

  for (const refName of matches) {
    const cleanRef = refName.replace(/^FAQ\s*-\s*/i, '').trim();
    const normalizedRef = cleanRef.replace(/ตว\.0?1|ตว\.1|ตว01|ตว1/gi, 'ตว').toLowerCase();

    const doc = documents.find(d => {
      const dTitleNorm = d.title.toLowerCase().replace(/ตว\.0?1|ตว\.1|ตว01|ตว1/gi, 'ตว');
      return (
        d.title.toLowerCase().includes(cleanRef.toLowerCase()) || 
        cleanRef.toLowerCase().includes(d.title.toLowerCase()) ||
        dTitleNorm.includes(normalizedRef) ||
        normalizedRef.includes(dTitleNorm)
      );
    });
    if (doc && !foundDocs.some(d => d.id === doc.id)) {
      foundDocs.push(doc);
    }
  }

  if (foundDocs.length === 0 && matches.length === 0) {
    for (const doc of documents) {
      if (doc.title && text.toLowerCase().includes(doc.title.toLowerCase())) {
        if (!foundDocs.some(d => d.id === doc.id)) {
          foundDocs.push(doc);
        }
      }
    }
  }

  return { matches, foundDocs };
}

interface ChatAssistantProps {
  faqs: FAQItem[];
  documents: DocItem[];
  isAdmin: boolean;
  setFaqs: React.Dispatch<React.SetStateAction<FAQItem[]>>;
  onNavigateToDocs?: (docSearchQuery?: string) => void;
}

export default function ChatAssistant({ faqs, documents, isAdmin, setFaqs, onNavigateToDocs }: ChatAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'model',
      text: 'สวัสดีค่ะ ดิฉันคือผู้ช่วยจากศูนย์ฝึกอบรมและพัฒนานักประกันภัย\nวันนี้มีข้อมูลส่วนไหนที่ต้องการสอบถามบ้างคะ?\n\nเราพร้อมสนับสนุนการพัฒนาความรู้และทักษะของท่านเสมอค่ะ :-)',
      timestamp: new Date(),
      suggestions: DEFAULT_GREETING_SUGGESTIONS
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isAdminMode, setIsAdminMode] = useState(false);
  
  // Refs for scrolling and elements
  const messagesTopRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const forceScrollRef = useRef(true);

  // Independent Scroll Control State
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);

  // Chat Session ID State
  const [sessionId, setSessionId] = useState<string>('');

  // Voice Speech-to-Text (STT) & Text-to-Speech (TTS) State
  const [isListening, setIsListening] = useState(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(true);
  const recognitionRef = useRef<any>(null);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const stored = localStorage.getItem('iptc_speech_rate');
      return stored ? parseFloat(stored) : 1.18;
    } catch {
      return 1.18;
    }
  });
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      return localStorage.getItem('iptc_auto_speak_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>(() => {
    try {
      return localStorage.getItem('iptc_selected_voice_name') || '';
    } catch {
      return '';
    }
  });
  const [showVoiceModal, setShowVoiceModal] = useState<boolean>(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const synthRef = useRef<SpeechSynthesis | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechKeepAliveRef = useRef<any>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const audioBlobUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isVoiceTriggeredRef = useRef<boolean>(false);

  // Voice Synthesis and Recognition Initialization
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
      const updateVoices = () => {
        if (synthRef.current) {
          const vs = synthRef.current.getVoices();
          if (vs && vs.length > 0) {
            voicesRef.current = vs;
            setAvailableVoices(vs);
          }
        }
      };
      updateVoices();
      if (synthRef.current.onvoiceschanged !== undefined) {
        synthRef.current.onvoiceschanged = updateVoices;
      }
      // Interval retry for Chrome voice loading
      const timer = setInterval(updateVoices, 500);
      setTimeout(() => clearInterval(timer), 3000);
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechRecognitionSupported(false);
    }

    return () => {
      if (audioPlayerRef.current) {
        try {
          audioPlayerRef.current.pause();
          audioPlayerRef.current.src = '';
        } catch {}
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      if (speechKeepAliveRef.current) {
        clearInterval(speechKeepAliveRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let activeSid = sessionStorage.getItem('active_chat_session_id');
    if (!activeSid) {
      activeSid = 'SESSION-' + String(Math.floor(Math.random() * 900) + 100);
      sessionStorage.setItem('active_chat_session_id', activeSid);
    }
    setSessionId(activeSid);

    const syncSession = async () => {
      if (!activeSid) return;
      const sessions = await StorageService.getChatSessions();
      const session = sessions.find(s => s.id === activeSid);
      if (session) {
        setIsAdminMode(!!session.adminMode);
        if (session.messages && session.messages.length > 0) {
          setMessages(prev => {
            const firstGreeting = prev[0]?.id === '1' ? [prev[0]] : [];
            const currentNonGreetingCount = prev.length - (prev[0]?.id === '1' ? 1 : 0);
            
            // Only update array reference if NEW messages were actually added!
            if (session.messages.length > currentNonGreetingCount) {
              const syncedMsgs: Message[] = session.messages.map((m, idx) => ({
                id: `msg-${idx}-${m.time}`,
                role: m.role,
                text: m.text,
                timestamp: new Date(),
                attachment: m.attachment
              }));
              forceScrollRef.current = true;
              return [...firstGreeting, ...syncedMsgs];
            }
            return prev; // Keeps exact same state reference, preventing unwanted re-renders/scroll jumps
          });
        }
      }
    };

    syncSession();

    // Cross-tab and cross-device sync handlers
    const handleStorageChange = () => {
      syncSession();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('iptc_chat_updated', handleStorageChange);

    // 2-second interval polling for cross-device sync
    const interval = setInterval(syncSession, 2000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('iptc_chat_updated', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const isScrolledUp = scrollHeight - scrollTop - clientHeight > 120;
    setIsUserScrolledUp(isScrolledUp);
  };

  const scrollToBottom = (smooth = true) => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      });
    }
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
  };

  const scrollToTop = () => {
    forceScrollRef.current = false;
    setIsUserScrolledUp(true);

    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = 0;
      chatContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    messagesTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Smart Auto-Scroll Effect ONLY when forceScrollRef is set to true
  useEffect(() => {
    if (forceScrollRef.current) {
      const timer = setTimeout(() => {
        scrollToBottom(true);
        forceScrollRef.current = false;
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [messages, isLoading]);

  const saveMessageToHistory = async (role: 'user' | 'model', text: string, attachment?: Attachment) => {
    if (!sessionId) return;
    try {
      const sessions = await StorageService.getChatSessions();
      let session = sessions.find(s => s.id === sessionId);
      const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      
      if (!session) {
        session = {
          id: sessionId,
          date: new Date().toLocaleDateString('th-TH') + ' ' + timeStr,
          title: text.slice(0, 30) + (text.length > 30 ? '...' : ''),
          messages: [],
          adminMode: isAdminMode
        };
        sessions.unshift(session);
      }
      
      session.messages.push({ role, text, time: timeStr, attachment });
      await StorageService.saveChatSessions(sessions);
    } catch (e) {
      console.error("Failed to save chat to history:", e);
    }
  };

  const isUnansweredResponse = (text: string) => {
    if (!text) return false;
    const t = text.toLowerCase();
    const keywords = [
      'ไม่พบข้อมูล',
      'ไม่มีข้อมูล',
      'ไม่ได้ระบุ',
      'ไม่พบรายละเอียด',
      'ไม่พบเอกสาร',
      'ไม่สามารถหาคำตอบ',
      'ติดต่อสอบถามโดยตรง',
      'ขออภัยค่ะ ขณะนี้ดิฉันไม่พบ',
      'ไม่พบบริบท',
      'ขออภัยค่ะ ระบบขัดข้อง'
    ];
    return keywords.some(k => t.includes(k.toLowerCase())) || (t.includes('ขออภัย') && (t.includes('ไม่พบ') || t.includes('ไม่มี') || t.includes('ไม่ได้ระบุ') || t.includes('ติดต่อ')));
  };

  const saveUnanswered = async (question: string) => {
    if (!sessionId) return;
    try {
      let category = 'อื่น ๆ / ทั่วไป';
      const queryLower = question.toLowerCase();
      if (queryLower.includes('ต่ออายุ') || queryLower.includes('ใบอนุญาต') || queryLower.includes('สอบ') || queryLower.includes('อบรม')) {
        category = 'ใบอนุญาต / การอบรม';
      } else if (queryLower.includes('ค่าธรรมเนียม') || queryLower.includes('จ่าย') || queryLower.includes('ชำระ') || queryLower.includes('ใบเสร็จ') || queryLower.includes('เงิน')) {
        category = 'ค่าธรรมเนียม / การชำระเงิน';
      } else if (queryLower.includes('เอกสาร') || queryLower.includes('หนังสือ') || queryLower.includes('สื่อ') || queryLower.includes('หลักสูตร')) {
        category = 'เอกสาร / หลักสูตรการเรียน';
      }

      const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      const unanswered = {
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('th-TH') + ' ' + timeStr,
        question: question,
        category: category,
        sessionId: sessionId
      };
      await StorageService.saveUnansweredQuestion(unanswered);
    } catch (e) {
      console.error("Failed to save unanswered question:", e);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSend(suggestion);
  };

  const handleSaveToFAQ = (msg: Message) => {
    if (!msg.originalQuestion || !msg.text) return;
    
    const cleanAnswer = msg.text.split('\n\nอ้างอิง:')[0].split('\n\nแหล่งข้อมูลอ้างอิงภายนอก:')[0];

    const newFaq: FAQItem = {
      id: Date.now().toString(),
      question: msg.originalQuestion,
      answer: cleanAnswer,
      category: msg.category || 'อื่นๆ',
      tags: 'AI_Generated'
    };
    setFaqs(prev => [newFaq, ...prev]);
    showToast('บันทึกประเด็นเข้า FAQ Database สำเร็จ');
  };

  const generateMetadata = (query: string, foundAnswer: string) => {
    const queryLower = query.toLowerCase();
    let category = 'อื่นๆ';
    let matchedDocsCount = 0;
    const dynamicSuggestions = generateDynamicSuggestions(query, foundAnswer);

    if (foundAnswer.includes('อ้างอิง: FAQ')) {
      category = 'ข้อมูล คปภ / FAQ';
      matchedDocsCount = 1;
    } else if (foundAnswer.includes('อ้างอิง: เอกสาร')) {
      category = 'เอกสารประกอบการอบรม';
      matchedDocsCount = documents.filter(d => 
        d.title.toLowerCase().includes(queryLower) || 
        d.content.toLowerCase().includes(queryLower) ||
        d.tags.toLowerCase().includes(queryLower)
      ).length || 1;
    } else if (foundAnswer.includes('ข้อมูลทั่วไปจากระบบ AI') || foundAnswer.includes('แหล่งข้อมูลอ้างอิงภายนอก')) {
      category = 'ความรู้ทั่วไป / ข้อมูลภายนอก';
      matchedDocsCount = 0;
    }

    if (foundAnswer.includes('ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูล')) {
      matchedDocsCount = 0;
      category = 'ไม่พบข้อมูล (Unanswered)';
    }

    return { category, matchedDocsCount, suggestions: dynamicSuggestions };
  };

  const toggleAutoSpeak = () => {
    const nextVal = !autoSpeak;
    setAutoSpeak(nextVal);
    try {
      localStorage.setItem('iptc_auto_speak_enabled', String(nextVal));
    } catch {}
    showToast(nextVal ? 'เปิดระบบอ่านออกเสียงคำตอบอัตโนมัติ 🔊' : 'ปิดระบบอ่านออกเสียงคำตอบ 🔈');
    if (!nextVal && isSpeaking) {
      stopSpeaking();
    }
  };

  const stopSpeaking = () => {
    // 1. Abort ongoing network audio fetch immediately
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {}
      abortControllerRef.current = null;
    }

    // 2. Stop HTML5 audio player immediately
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
        audioPlayerRef.current.src = '';
        audioPlayerRef.current.load();
      } catch (e) {}
      audioPlayerRef.current = null;
    }

    // 3. Revoke active audio Blob URL to free browser memory
    if (audioBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(audioBlobUrlRef.current);
      } catch (e) {}
      audioBlobUrlRef.current = null;
    }

    // 4. Stop speech synthesis keepalive timer
    if (speechKeepAliveRef.current) {
      clearInterval(speechKeepAliveRef.current);
      speechKeepAliveRef.current = null;
    }

    // 5. Force cancel browser speech synthesis (double call for Chrome SAPI bug)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.pause();
        window.speechSynthesis.cancel();
        setTimeout(() => {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }, 40);
      } catch {}
    }

    setIsSpeaking(false);
    setSpeakingMsgId(null);
  };

  const fallbackBrowserSpeak = (clean: string, msgId?: string, forceVoiceName?: string, customRate?: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      return;
    }
    if (!synthRef.current) {
      synthRef.current = window.speechSynthesis;
    }
    const allVoices = (synthRef.current?.getVoices() || []).length > 0
      ? synthRef.current.getVoices()
      : (voicesRef.current || []);

    const targetVoiceName = forceVoiceName !== undefined ? forceVoiceName : selectedVoiceName;
    const { voice: femaleVoice } = getBestThaiFemaleVoice(allVoices, targetVoiceName);

    // If no female voice found on device, do NOT speak with male voice
    if (!femaleVoice && targetVoiceName !== 'FORCE_TEST') {
      console.warn('No Thai female voice found on device; skipping browser male fallback');
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'th-TH';
    const rateToUse = customRate !== undefined ? customRate : speechRate;
    utterance.rate = Math.min(Math.max(rateToUse, 0.8), 1.6);
    utterance.pitch = 1.05; // Natural, pleasant Thai female tone

    if (femaleVoice) {
      utterance.voice = femaleVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setSpeakingMsgId(msgId || 'active');
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      if (speechKeepAliveRef.current) {
        clearInterval(speechKeepAliveRef.current);
        speechKeepAliveRef.current = null;
      }
    };
    utterance.onerror = (e) => {
      console.warn('Speech synthesis error:', e);
      setIsSpeaking(false);
      setSpeakingMsgId(null);
      if (speechKeepAliveRef.current) {
        clearInterval(speechKeepAliveRef.current);
        speechKeepAliveRef.current = null;
      }
    };

    try {
      synthRef.current?.speak(utterance);
      speechKeepAliveRef.current = setInterval(() => {
        if (synthRef.current && synthRef.current.speaking) {
          synthRef.current.pause();
          synthRef.current.resume();
        }
      }, 8000);
    } catch (e) {}
  };

  const testVoice = async (voiceName: string, customRate?: number) => {
    stopSpeaking();
    const sampleText = "สวัสดีค่ะ ดิฉันคือผู้ช่วย AI ศูนย์ฝึกอบรมและพัฒนานักประกันภัย ยินดีให้บริการค่ะ";
    const rateToUse = customRate !== undefined ? customRate : speechRate;

    // If testing Google HD Natural Thai Female voice or default
    if (!voiceName || voiceName === 'GOOGLE_HD_FEMALE' || voiceName === 'DEFAULT_FEMALE') {
      await speakText(sampleText, 'test', undefined, rateToUse);
      return;
    }

    // Specific browser voice
    fallbackBrowserSpeak(sampleText, 'test', voiceName, rateToUse);
  };

  const speakText = async (text: string, msgId?: string, forceVoice?: string, customRate?: number) => {
    // If currently speaking this same message, clicking again acts as pause/stop
    if (isSpeaking && speakingMsgId === msgId) {
      stopSpeaking();
      return;
    }

    stopSpeaking();

    const clean = cleanTextForSpeech(text);
    if (!clean) return;

    const rateToUse = customRate !== undefined ? customRate : speechRate;
    const voiceToUse = forceVoice !== undefined ? forceVoice : selectedVoiceName;

    // Use HD Female Audio Engine if default or GOOGLE_HD_FEMALE is selected
    const isHDGoogle = !voiceToUse || voiceToUse === 'GOOGLE_HD_FEMALE' || voiceToUse === 'DEFAULT_FEMALE';

    if (isHDGoogle) {
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsSpeaking(true);
      setSpeakingMsgId(msgId || 'active');

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, speed: rateToUse }),
          signal: controller.signal
        });

        if (!res.ok) {
          throw new Error(`TTS server status ${res.status}`);
        }

        const blob = await res.blob();
        if (controller.signal.aborted) return;

        const audioUrl = URL.createObjectURL(blob);
        audioBlobUrlRef.current = audioUrl;

        const audio = new Audio(audioUrl);
        audioPlayerRef.current = audio;
        audio.playbackRate = rateToUse;
        audio.defaultPlaybackRate = rateToUse;

        audio.onplay = () => {
          setIsSpeaking(true);
          setSpeakingMsgId(msgId || 'active');
        };

        audio.onended = () => {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
          if (audioBlobUrlRef.current) {
            try { URL.revokeObjectURL(audioBlobUrlRef.current); } catch {}
            audioBlobUrlRef.current = null;
          }
        };

        audio.onerror = (err) => {
          console.warn('Audio playback error:', err);
          stopSpeaking();
        };

        await audio.play();
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        console.warn('HD TTS error, falling back to female browser synthesis:', err);
        fallbackBrowserSpeak(clean, msgId, undefined, rateToUse);
      }
      return;
    }

    // Otherwise use selected browser voice
    fallbackBrowserSpeak(clean, msgId, voiceToUse, rateToUse);
  };

  const toggleListening = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('เบราว์เซอร์นี้ไม่รองรับการแปลงเสียงพูดเป็นข้อความ (กรุณาใช้ Chrome หรือ Edge ค่ะ)');
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsListening(false);
      return;
    }

    // Stop TTS if speaking
    if (isSpeaking) {
      stopSpeaking();
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'th-TH';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalTranscript = '';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            finalTranscript += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }
        const combined = finalTranscript || interim;
        if (combined) {
          setInput(combined);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed') {
          showToast('กรุณาอนุญาตสิทธิ์การใช้งานไมโครโฟนในเบราว์เซอร์');
        } else if (event.error !== 'no-speech') {
          showToast(`เกิดข้อผิดพลาดในการรับเสียง (${event.error})`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        // If final speech was captured, automatically send and flag as voice query
        if (finalTranscript && finalTranscript.trim().length > 0) {
          handleSend(finalTranscript.trim(), true);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setIsListening(false);
      showToast('ไม่สามารถเปิดใช้งานไมโครโฟนได้');
    }
  };

  const handleSend = async (overrideInput?: string, fromVoice = false) => {
    const textToSend = overrideInput || input;
    if (!textToSend.trim() || isLoading) return;

    // Track whether this question was sent via voice microphone
    isVoiceTriggeredRef.current = fromVoice;

    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsListening(false);
    }
    if (isSpeaking) {
      stopSpeaking();
    }

    forceScrollRef.current = true;
    setIsUserScrolledUp(false);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    saveMessageToHistory('user', userMsg.text);

    // Check if session is in Admin Takeover Mode
    const sessions = await StorageService.getChatSessions();
    const currentSession = sessions.find(s => s.id === sessionId);
    if (currentSession?.adminMode) {
      setIsAdminMode(true);
      return;
    }

    setIsLoading(true);
    forceScrollRef.current = true;

    try {
      const apiKey = process.env.API_KEY || localStorage.getItem('gDriveApiKey') || 'gcp-adc'; 
      
      if (apiKey === 'MOCK_API_KEY') {
        setTimeout(() => {
          const prevUserMsg = [...messages].reverse().find(m => m.role === 'user' && m.id !== userMsg.id);
          const fullQueryText = prevUserMsg ? `${prevUserMsg.text} ${userMsg.text}` : userMsg.text;
          const queryLower = fullQueryText.toLowerCase();
          const cleanQuery = queryLower.replace(/ตว\.0?1|ตว\.1|ตว01|ตว1/gi, 'ตว').trim();
          let foundAnswer = '';

          const hasTagMatch = (tags: string) => {
            if (!tags) return false;
            const tagList = tags.split(',').map(t => t.trim().toLowerCase()).filter(t => t.length > 0);
            return tagList.some(tag => queryLower.includes(tag) || tag.includes(queryLower) || cleanQuery.includes(tag));
          };

          const matchedFaq = faqs.find(f => 
            f.question.toLowerCase().includes(queryLower) || 
            queryLower.includes(f.question.toLowerCase()) ||
            f.question.toLowerCase().includes(cleanQuery) ||
            hasTagMatch(f.tags)
          );

          if (matchedFaq) {
            foundAnswer = `${matchedFaq.answer}\n\n📄 **อ้างอิงเอกสารศูนย์ฝึก:** FAQ - ${matchedFaq.question}`;
            if (matchedFaq.youtubeUrl) foundAnswer += `\nดูเพิ่มเติม (YouTube): [${matchedFaq.youtubeUrl}](${matchedFaq.youtubeUrl})`;
            if (matchedFaq.videoUrl) foundAnswer += `\nดูเพิ่มเติม (Video): [${matchedFaq.videoUrl}](${matchedFaq.videoUrl})`;
          } else {
            const matchedDoc = documents.find(d => {
              const dTitleNorm = d.title.toLowerCase().replace(/ตว\.0?1|ตว\.1|ตว01|ตว1/gi, 'ตว');
              return (
                d.title.toLowerCase().includes(queryLower) || 
                queryLower.includes(d.title.toLowerCase()) ||
                dTitleNorm.includes(cleanQuery) ||
                cleanQuery.includes(dTitleNorm) ||
                hasTagMatch(d.tags) ||
                d.content.toLowerCase().includes(queryLower) ||
                d.content.toLowerCase().includes(cleanQuery)
              );
            });

            if (matchedDoc) {
               let cleanContent = matchedDoc.content.replace(/<[^>]*>?/gm, '').trim();
               let snippet = cleanContent;
               if (snippet.length > 1000) {
                 const matchIndex = snippet.toLowerCase().indexOf(cleanQuery);
                 if (matchIndex !== -1 && matchIndex < snippet.length - 200) {
                   const start = Math.max(0, matchIndex - 50);
                   const end = Math.min(snippet.length, matchIndex + 950);
                   snippet = (start > 0 ? "..." : "") + snippet.substring(start, end) + "...";
                 } else {
                   snippet = snippet.substring(0, 1000) + '...';
                 }
               }
               foundAnswer = `สำหรับรายละเอียดใน **${matchedDoc.title}** มีสาระสำคัญดังนี้ค่ะ:\n\n${snippet}\n\n📄 **อ้างอิงเอกสารศูนย์ฝึก:** ${matchedDoc.title}`;
               if (matchedDoc.youtubeUrl) foundAnswer += `\nดูเพิ่มเติม (YouTube): [${matchedDoc.youtubeUrl}](${matchedDoc.youtubeUrl})`;
               if (matchedDoc.videoUrl) foundAnswer += `\nดูเพิ่มเติม (Video): [${matchedDoc.videoUrl}](${matchedDoc.videoUrl})`;
            }
          }

          if (!foundAnswer) {
            const inScopeKeywords = ['ประกัน', 'อบรม', 'คปภ', 'วิริยะ', 'สินไหม', 'ใบอนุญาต', 'สอบ', 'ต่ออายุ', 'รถยนต์', 'วินาศภัย', 'ตว'];
            const isOutScope = !inScopeKeywords.some(k => queryLower.includes(k) || cleanQuery.includes(k));

            if (isOutScope) {
              foundAnswer = 'ระบบให้บริการเฉพาะข้อมูลด้านศูนย์ฝึกอบรมและพัฒนานักประกันภัย การประกันวินาศภัย และบริการที่เกี่ยวข้องเท่านั้นค่ะ';
            } else {
              if (queryLower.includes('ต่ออายุ') || queryLower.includes('ใบอนุญาต') || queryLower.includes('หมดอายุ')) {
                foundAnswer = `สำหรับกรณี **ใบอนุญาตหมดอายุ / การต่ออายุใบอนุญาตตัวแทนและนายหน้าประกันภัย** มีรายละเอียดและหลักเกณฑ์ดังนี้ค่ะ:\n\n` +
                  `1. **กรณีต่ออายุตามกำหนดเวลา (ยื่นต่ออายุล่วงหน้าก่อนสิ้นอายุ):**\n` +
                  `   - **ไม่ต้องสอบใหม่** แต่ต้องผ่านการอบรมหลักสูตรขอต่ออายุใบอนุญาต (CPD) ตามที่ คปภ. กำหนด ดังนี้:\n` +
                  `     - **ต่ออายุครั้งที่ 1 (อายุใบอนุญาต 1 ปี):** ผ่านการอบรมความรู้ 10 ชั่วโมง\n` +
                  `     - **ต่ออายุครั้งที่ 2 (อายุใบอนุญาต 1 ปี):** ผ่านการอบรมความรู้ 10 ชั่วโมง\n` +
                  `     - **ต่ออายุครั้งที่ 3 (อายุใบอนุญาต 1 ปี):** ผ่านการอบรมความรู้ 10 ชั่วโมง\n` +
                  `     - **ต่ออายุครั้งที่ 4 เป็นต้นไป (อายุใบอนุญาต 5 ปี):** ผ่านการอบรมความรู้ 50 ชั่วโมง (หรืออบรมเก็บสะสมตามหลักเกณฑ์ คปภ.)\n\n` +
                  `2. **กรณีใบอนุญาตขาดต่ออายุจนสิ้นผล / ขาดการต่ออายุเกินผ่อนผัน:**\n` +
                  `   - หากปล่อยให้ใบอนุญาตหมดอายุและสิ้นผลเกินกว่าระยะเวลาที่ คปภ. กำหนด จะ**ต้องดำเนินการสมัครสอบความรู้ใหม่** และเข้ารับการอบรมหลักสูตรขอรับใบอนุญาตใหม่จึงจะสามารถขอใบอนุญาตใบใหม่ได้ค่ะ\n\n` +
                  `📄 **อ้างอิงเอกสารศูนย์ฝึก:** ประกาศ คปภ. เรื่อง กำหนดหลักสูตรและวิธีการ อบรมความรู้เกี่ยวกับการประกันวินาศภัย สำหรับผู้ขอรับและขอต่อใบอนุญาตเป็นตัวแทนประกันวินาศภัยและนายหน้าประกันวินาศภัย`;
              } else if (queryLower.includes('ประกัน') || queryLower.includes('วินาศภัย') || queryLower.includes('รถยนต์')) {
                foundAnswer = 'การประกันวินาศภัย คือการประกันภัยที่ให้ความคุ้มครองความสูญเสียหรือความเสียหายอันเกิดแก่ทรัพย์สิน หรือความรับผิดตามกฎหมายต่อบุคคลภายนอก เช่น ประกันภัยรถยนต์ ประกันอัคคีภัย ประกันภัยการขนส่งทางทะเล และประกันภัยเบ็ดเตล็ดค่ะ\n\n(ข้อมูลจากระบบศูนย์ฝึกอบรมวิริยะประกันภัย)';
              } else {
                foundAnswer = 'ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูลที่สามารถตอบคำถามนี้ได้อย่างถูกต้อง รบกวนติดต่อช่องทางด้านล่างเพื่อขอข้อมูลเพิ่มเติมนะคะ\n\nช่องทางติดต่อ\nLine OA: @viriyahiptc (https://lin.ee/4k6FJ6g)\n\nV Online Learning\nโทร 02-821-6729';
              }
            }
          }

          const metadata = generateMetadata(userMsg.text, foundAnswer);

          const mockResponse: Message = {
            id: (Date.now() + 1).toString(),
            role: 'model',
            text: foundAnswer,
            timestamp: new Date(),
            originalQuestion: userMsg.text,
            category: metadata.category,
            matchedDocs: metadata.matchedDocsCount,
            suggestions: metadata.suggestions
          };

          forceScrollRef.current = true;
          setIsUserScrolledUp(false);
          setMessages(prev => [...prev, mockResponse]);
          setIsLoading(false);
          saveMessageToHistory('model', foundAnswer);
          if (isVoiceTriggeredRef.current || autoSpeak) {
            speakText(foundAnswer, mockResponse.id);
            isVoiceTriggeredRef.current = false;
          }
          if (isUnansweredResponse(foundAnswer)) {
            saveUnanswered(userMsg.text);
          }
        }, 150);
        return;
      }

      // --- Real Gemini API Call (Optimized for Sub-Second Response) ---
      const ai = new GoogleGenAI({ apiKey: apiKey, vertexai: true });
      
      // Context Filtering: Prioritize top relevant FAQs and Docs to reduce prompt size & latency
      const queryLower = userMsg.text.toLowerCase();
      const queryWords = queryLower.split(/\s+/).filter(w => w.length > 1);

      const scoredFaqs = faqs.map(f => {
        let score = 0;
        const qL = f.question.toLowerCase();
        const aL = f.answer.toLowerCase();
        if (qL.includes(queryLower)) score += 10;
        for (const w of queryWords) {
          if (qL.includes(w)) score += 3;
          if (aL.includes(w)) score += 1;
        }
        return { ...f, score };
      }).sort((a, b) => b.score - a.score);

      const scoredDocs = documents.map(d => {
        let score = 0;
        const tL = d.title.toLowerCase();
        const cL = d.content.toLowerCase();
        if (tL.includes(queryLower)) score += 10;
        for (const w of queryWords) {
          if (tL.includes(w)) score += 3;
          if (cL.includes(w)) score += 1;
        }
        return { ...d, score };
      }).sort((a, b) => b.score - a.score);

      const topFaqs = (scoredFaqs[0]?.score > 0 ? scoredFaqs.slice(0, 8) : faqs.slice(0, 6));
      const topDocs = (scoredDocs[0]?.score > 0 ? scoredDocs.slice(0, 4) : documents.slice(0, 3));

      const faqContext = topFaqs.map(f => `Q: ${f.question}\nA: ${f.answer}${f.youtubeUrl ? `\nYouTube: ${f.youtubeUrl}` : ''}${f.videoUrl ? `\nVideo: ${f.videoUrl}` : ''}`).join('\n\n');
      const docContext = topDocs.map(d => `หัวข้อ: ${d.title}\nเนื้อหา:\n${d.content.slice(0, 2000)}${d.youtubeUrl ? `\nYouTube: ${d.youtubeUrl}` : ''}${d.videoUrl ? `\nVideo: ${d.videoUrl}` : ''}`).join('\n\n---\n\n');

      const systemInstruction = `
บทบาทของคุณ (ROLE)
คุณคือ "ผู้ช่วยศูนย์ฝึกอบรมและพัฒนานักประกันภัย" ของบริษัท วิริยะประกันภัย จำกัด (มหาชน)
ทำหน้าที่ตอบคำถามให้กับตัวแทน/นายหน้าประกันภัยอย่างมืออาชีพ สุภาพ เป็นมิตร ใช้สรรพนามแทนตัวเองว่า "ดิฉัน" ลงท้ายประโยคด้วย "ค่ะ/คะ"

[ข้อกำหนดสำคัญในการตอบคำถาม]
1. ดึงข้อมูลจาก [คลังเอกสารและสื่อการอบรม] หรือ [คำถามที่พบบ่อย (FAQ)] มาตอบอย่างถูกต้อง ครบถ้วน กระชับ และตรงประเด็น
2. หากเป็นเรื่องใบอนุญาตหมดอายุ ให้ชี้แจงชัดเจน (ต่ออายุตามกำหนดอบรม CPD 10/50 ชม. ไม่ต้องสอบใหม่ vs ขาดต่อสิ้นผลที่ต้องสอบใหม่)
3. จัดรูปแบบให้อ่านง่าย ใช้ Bullet points และตัวหนา
4. ระบุแหล่งที่มาบรรทัดสุดท้าย: 📄 **อ้างอิงเอกสารศูนย์ฝึก:** [ชื่อเอกสารหรือหัวข้อ FAQ]
5. ห้ามแสดงรหัสอ้างอิง [cite: ...] เด็ดขาด

[คำถามที่พบบ่อย (FAQ)]
${faqContext}

[คลังเอกสารและสื่อการอบรม]
${docContext}
      `;

      // Build multi-turn conversation history for Gemini API (keep recent 6 turns for speed)
      const recentHistory = messages
        .filter(m => m.id !== '1' && m.text && !m.text.includes('ขออภัยค่ะ เกิดข้อผิดพลาด'))
        .slice(-6);

      const conversationContents = [
        ...recentHistory.map(m => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }]
        })),
        {
          role: 'user',
          parts: [{ text: userMsg.text }]
        }
      ];

      // Check if user explicitly asked for external web search
      const needsWebSearch = /ค้นหาเว็บ|ข่าวล่าสุด|เสิร์ช|google search/i.test(queryLower);

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: conversationContents,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.1,
          topP: 0.85,
          maxOutputTokens: 2048,
          ...(needsWebSearch ? { tools: [{ googleSearch: {} }] } : {})
        }
      });

      let responseText = response.text || 'ขออภัยค่ะ เกิดข้อผิดพลาดในการประมวลผล';
      responseText = responseText.replace(/\[cite:[^\]]*\]/gi, '').trim();
      
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks && chunks.length > 0) {
        const validSources = chunks
          .map((chunk: any) => ({
            title: chunk.web?.title?.trim() || '',
            uri: chunk.web?.uri || ''
          }))
          .filter(s => s.uri || s.title);

        if (validSources.length > 0) {
          const seen = new Set();
          const uniqueSources = validSources.filter(s => {
            const key = s.title || s.uri;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          const formattedUrls = uniqueSources.map((source, index) => {
            let label = source.title;
            if (!label) {
              try {
                const parsedHost = new URL(source.uri).hostname;
                label = parsedHost !== 'vertexaisearch.cloud.google.com' ? parsedHost : `เว็บไซต์อ้างอิงที่ ${index + 1}`;
              } catch (e) {
                label = `เว็บไซต์อ้างอิงที่ ${index + 1}`;
              }
            }
            return `- [${label}](${source.uri})`;
          }).join('\n');
          
          responseText += '\n\n**แหล่งข้อมูลอ้างอิงภายนอก:**\n' + formattedUrls;
        }
      }

      const metadata = generateMetadata(userMsg.text, responseText);

      const modelMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        timestamp: new Date(),
        originalQuestion: userMsg.text,
        category: metadata.category,
        matchedDocs: metadata.matchedDocsCount,
        suggestions: metadata.suggestions
      };

      forceScrollRef.current = true;
      setIsUserScrolledUp(false);
      setMessages(prev => [...prev, modelMsg]);
      saveMessageToHistory('model', responseText);
      if (isVoiceTriggeredRef.current || autoSpeak) {
        speakText(responseText, modelMsg.id);
        isVoiceTriggeredRef.current = false;
      }
      if (isUnansweredResponse(responseText)) {
        saveUnanswered(userMsg.text);
      }
    } catch (error) {
      console.error("Error calling Gemini:", error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: 'ขออภัยค่ะ ระบบขัดข้องชั่วคราว กรุณาลองตรวจสอบ API Key ในหน้าตั้งค่า Admin อีกครั้งค่ะ',
        timestamp: new Date()
      };
      forceScrollRef.current = true;
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatText = (text: string) => {
    if (!text) return text;
    const sanitizedText = text.replace(/\[cite:[^\]]*\]/gi, '').trim();
    const boldParts = sanitizedText.split(/(\*\*.*?\*\*)/g);
    
    return boldParts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
      }
      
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
            className="text-blue-600 hover:underline font-medium"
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

  return (
    <div className="flex-1 min-h-0 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden relative font-sans">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div className="absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white bg-emerald-500 animate-fade-in-down">
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Voice Selection & Testing Modal */}
      {showVoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-fade-in">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0033A2] to-[#011B4D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">👩‍💼</span>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-[#FCAF17]">ตั้งค่าเสียงผู้หญิง (Thai Female Voice)</h3>
                  <p className="text-[11px] text-blue-100">เลือกและทดสอบฟังเสียงตอบกลับภาษาไทย</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setShowVoiceModal(false);
                }}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center text-white text-xs font-bold transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              <p className="text-xs text-slate-600 font-medium">
                เลือกและทดสอบฟังเสียงผู้หญิงภาษาไทย พร้อมปรับระดับความเร็วในการอ่าน:
              </p>

              {/* Speed / Rate Setting Control */}
              <div className="p-3 sm:p-3.5 bg-gradient-to-r from-blue-50/80 to-amber-50/50 border border-blue-100 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#011B4D]">⚡ ความเร็วในการอ่าน (Reading Speed):</span>
                    <span className="bg-[#0033A2] text-[#FCAF17] text-[11px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
                      {speechRate.toFixed(2)}x
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100/90 border border-emerald-200 px-2 py-0.5 rounded-md">
                    {speechRate >= 1.3 ? 'เร็วพิเศษ' : speechRate >= 1.17 ? 'เร็วเป็นธรรมชาติ ⭐ (แนะนำ)' : speechRate >= 1.1 ? 'กระชับพอดี' : 'ความเร็วปกติ'}
                  </span>
                </div>

                {/* Preset Speed Chips */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: '1.0x ปกติ', rate: 1.0 },
                    { label: '1.15x กำลังพอดี', rate: 1.15 },
                    { label: '1.18x เร็วเป็นธรรมชาติ ⭐', rate: 1.18 },
                    { label: '1.28x กระชับคล่องแคล่ว', rate: 1.28 },
                    { label: '1.38x เร็วพิเศษ', rate: 1.38 },
                  ].map((p) => {
                    const isSelected = Math.abs(speechRate - p.rate) < 0.02;
                    return (
                      <button
                        key={p.rate}
                        type="button"
                        onClick={() => {
                          setSpeechRate(p.rate);
                          try {
                            localStorage.setItem('iptc_speech_rate', String(p.rate));
                          } catch {}
                          showToast(`ปรับความเร็วเสียงอ่านเป็น ${p.rate}x`);
                          testVoice(selectedVoiceName, p.rate);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-[#0033A2] text-white border-[#0033A2] shadow-xs ring-1 ring-[#0033A2]/40'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Slider */}
                <div className="flex items-center gap-2 sm:gap-3 pt-0.5">
                  <span className="text-[10px] text-slate-400 font-medium">0.8x (ช้า)</span>
                  <input
                    type="range"
                    min="0.8"
                    max="1.5"
                    step="0.05"
                    value={speechRate}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setSpeechRate(val);
                      try {
                        localStorage.setItem('iptc_speech_rate', String(val));
                      } catch {}
                    }}
                    onMouseUp={() => testVoice(selectedVoiceName, speechRate)}
                    onTouchEnd={() => testVoice(selectedVoiceName, speechRate)}
                    className="flex-1 accent-[#0033A2] cursor-pointer"
                  />
                  <span className="text-[10px] text-slate-400 font-medium">1.5x (เร็ว)</span>
                </div>
              </div>

              {/* 1. Recommended Google HD Natural Thai Female Voice */}
              <div className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                !selectedVoiceName || selectedVoiceName === 'GOOGLE_HD_FEMALE'
                  ? 'bg-blue-50/90 border-[#0033A2] shadow-xs ring-2 ring-[#0033A2]/20'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}>
                <div className="overflow-hidden flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-[#011B4D]">เสียงผู้หญิงมาตรฐาน HD (AI Thai Female)</span>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                      แนะนำ ⭐ (เสียงคมชัด เป็นธรรมชาติ)
                    </span>
                    <span className="bg-pink-100 text-pink-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                      เสียงผู้หญิง 👩‍💼
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">สำเนียงไทยแท้ ชัดเจน นุ่มนวล ไพเราะ ไม่แตกพร่า {(!selectedVoiceName || selectedVoiceName === 'GOOGLE_HD_FEMALE') ? '• (กำลังใช้งาน)' : ''}</p>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => testVoice('GOOGLE_HD_FEMALE')}
                    className="px-2.5 sm:px-3 py-1.5 bg-white hover:bg-slate-100 text-[#0033A2] border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                    title="ทดสอบฟังเสียงนี้"
                  >
                    <Play size={13} className="fill-current text-[#0033A2]" />
                    <span>ฟัง</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVoiceName('GOOGLE_HD_FEMALE');
                      try {
                        localStorage.setItem('iptc_selected_voice_name', 'GOOGLE_HD_FEMALE');
                      } catch {}
                      showToast('เลือกใช้: เสียงผู้หญิงมาตรฐาน HD');
                      testVoice('GOOGLE_HD_FEMALE');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      (!selectedVoiceName || selectedVoiceName === 'GOOGLE_HD_FEMALE')
                        ? 'bg-[#0033A2] text-white shadow-xs'
                        : 'bg-slate-200 hover:bg-[#0033A2] hover:text-white text-slate-700'
                    }`}
                  >
                    {(!selectedVoiceName || selectedVoiceName === 'GOOGLE_HD_FEMALE') ? 'ใช้งานอยู่ ✓' : 'เลือก'}
                  </button>
                </div>
              </div>

              {/* 2. List Browser SAPI / WebSpeech Thai Voices */}
              {(() => {
                const thaiList = (availableVoices.length > 0 ? availableVoices : synthRef.current?.getVoices() || [])
                  .filter(v => v.lang.toLowerCase().startsWith('th') || v.lang.toLowerCase().includes('th') || v.name.includes('Thai') || v.name.includes('ภาษาไทย'));

                if (thaiList.length === 0) return null;

                return (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">เสียงที่ติดตั้งในอุปกรณ์ / เบราว์เซอร์ (Browser Voices):</p>
                    {thaiList.map((v, i) => {
                      const isSelected = selectedVoiceName === v.name;
                      const isNatural = v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('online');
                      const isKnownFemale = v.name.toLowerCase().includes('premwadee') || v.name.toLowerCase().includes('achara') || v.name.includes('Google') || v.name.includes('ภาษาไทย') || v.name.toLowerCase().includes('kanya') || v.name.toLowerCase().includes('narisa');

                      return (
                        <div 
                          key={i}
                          className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                            isSelected 
                              ? 'bg-blue-50/80 border-[#0033A2] shadow-xs ring-1 ring-[#0033A2]/30' 
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="overflow-hidden flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-[#011B4D] truncate">{v.name}</span>
                              {isNatural && (
                                <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.2 rounded-sm flex-shrink-0">
                                  Natural ⭐
                                </span>
                              )}
                              {isKnownFemale && (
                                <span className="bg-pink-100 text-pink-800 text-[9px] font-bold px-1.5 py-0.2 rounded-sm flex-shrink-0">
                                  เสียงผู้หญิง 👩‍💼
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">{v.lang} {isSelected ? '• (กำลังใช้งาน)' : ''}</p>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => testVoice(v.name)}
                              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-[#0033A2] border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                              title="ทดสอบฟังเสียงนี้"
                            >
                              <Play size={12} className="fill-current text-[#0033A2]" />
                              <span>ฟัง</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedVoiceName(v.name);
                                try {
                                  localStorage.setItem('iptc_selected_voice_name', v.name);
                                } catch {}
                                showToast(`เลือกใช้เสียง: ${v.name}`);
                                testVoice(v.name);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#0033A2] text-white shadow-xs'
                                  : 'bg-slate-200 hover:bg-[#0033A2] hover:text-white text-slate-700'
                              }`}
                            >
                              {isSelected ? 'ใช้งานอยู่ ✓' : 'เลือก'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  setSelectedVoiceName('');
                  try { localStorage.removeItem('iptc_selected_voice_name'); } catch {}
                  showToast('รีเซ็ตเป็นระบบเลือกเสียงผู้หญิงอัตโนมัติ');
                  testVoice('');
                }}
                className="text-xs text-slate-500 hover:text-slate-800 font-medium underline cursor-pointer"
              >
                รีเซ็ตเป็นอัตโนมัติ (Auto Female)
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setShowVoiceModal(false);
                }}
                className="px-4 py-1.5 bg-[#0033A2] hover:bg-[#002880] text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat Header */}
      <div className="px-3 py-2.5 sm:px-6 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 flex-wrap gap-2 flex-shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#0033A2] border border-[#FCAF17]/40 flex items-center justify-center text-[#FCAF17] shadow-sm flex-shrink-0">
            <Bot size={18} className="sm:w-5 sm:h-5 text-[#FCAF17]" />
          </div>
          <div>
            <h2 className="font-bold text-xs sm:text-base text-[#011B4D]">ศูนย์ฝึกอบรมฯ วิริยะประกันภัย</h2>
            <p className="text-[10px] sm:text-xs text-slate-500 font-medium">ระบบผู้ช่วย AI ประจำศูนย์ฝึกและพัฒนานักประกันภัย</p>
          </div>
        </div>

        {/* Header Right Actions: Voice controls & Admin Takeover status */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Speaking Status Bar */}
          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer shadow-xs animate-pulse"
              title="กดเพื่อหยุดอ่านออกเสียง"
            >
              <span className="flex items-center gap-0.5">
                <span className="w-1 h-2.5 bg-rose-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-1 h-3.5 bg-rose-600 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-1 h-2 bg-rose-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </span>
              <span>หยุดอ่านเสียง</span>
              <Square size={11} className="fill-current text-rose-600 ml-0.5" />
            </button>
          )}

          {/* Female Voice Settings / Test Button */}
          <button
            type="button"
            onClick={() => setShowVoiceModal(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold bg-pink-50 text-pink-700 border border-pink-200 hover:bg-pink-100 transition-all cursor-pointer shadow-xs"
            title="ตั้งค่าและทดสอบเสียงผู้หญิง (Thai Female Voice)"
          >
            <span>👩‍💼 เสียงผู้หญิง</span>
          </button>

          {/* Auto Read Voice Toggle Button */}
          <button
            type="button"
            onClick={toggleAutoSpeak}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border transition-all cursor-pointer shadow-xs ${
              autoSpeak
                ? 'bg-[#0033A2] text-white border-[#FCAF17]/50 hover:bg-[#002880]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title={autoSpeak ? "คลิกเพื่อปิดระบบอ่านออกเสียงคำตอบอัตโนมัติ" : "คลิกเพื่อเปิดระบบอ่านออกเสียงคำตอบอัตโนมัติ"}
          >
            {autoSpeak ? (
              <>
                <Volume2 size={13} className="text-[#FCAF17]" />
                <span className="hidden sm:inline">อ่านออกเสียง:</span> <span className="text-[#FCAF17] font-bold">เปิด</span>
              </>
            ) : (
              <>
                <VolumeX size={13} className="text-slate-400" />
                <span className="hidden sm:inline">อ่านออกเสียง:</span> <span>ปิด</span>
              </>
            )}
          </button>

          {/* Admin Takeover Status Badge */}
          {isAdminMode && (
            <div className="flex items-center gap-1.5 bg-emerald-100 border border-emerald-300 text-emerald-800 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold animate-pulse">
              <ShieldCheck size={13} className="text-emerald-600 flex-shrink-0" />
              <span>เจ้าหน้าที่ตอบ (Takeover)</span>
            </div>
          )}
        </div>
      </div>

      {/* Messages Area Container */}
      <div 
        ref={chatContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-6 bg-[#f8fafc] relative"
      >
        <div ref={messagesTopRef} />
        {messages.map((msg) => {
          // Compute suggestions for each model message so they NEVER disappear
          const suggestionsToShow = msg.suggestions && msg.suggestions.length > 0
            ? msg.suggestions
            : (msg.role === 'model' && !isAdminMode
                ? (msg.id === '1'
                    ? DEFAULT_GREETING_SUGGESTIONS
                    : generateDynamicSuggestions(msg.originalQuestion || '', msg.text)
                  )
                : []
              );

          return (
            <div key={msg.id} className={`flex gap-2 sm:gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-col'}`}>
              
              {/* Message Bubble Row */}
              <div className={`flex gap-2 sm:gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  msg.role === 'user' ? 'bg-[#FCAF17]/20 text-[#011B4D] border border-[#FCAF17]' : 'bg-[#0033A2] text-[#FCAF17] font-bold shadow-sm'
                }`}>
                  {msg.role === 'user' ? <User size={14} className="sm:w-4 sm:h-4 text-[#011B4D]" /> : <Bot size={14} className="sm:w-4 sm:h-4 text-[#FCAF17]" />}
                </div>
                
                <div className={`max-w-[95%] sm:max-w-[88%] md:max-w-[85%] rounded-2xl px-4 py-2.5 sm:px-6 sm:py-3.5 shadow-sm ${
                  msg.role === 'user' 
                    ? 'bg-[#0033A2] text-white rounded-tr-sm border border-[#0033A2]' 
                    : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
                }`}>
                  <div className="whitespace-pre-wrap text-xs sm:text-[15px] leading-relaxed break-words">
                    {formatText(msg.text)}
                  </div>
                  
                  {/* File Attachment Render */}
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

                  {/* YouTube Video Previews */}
                  {msg.role === 'model' && (() => {
                    const videos = extractYoutubeVideos(msg.text);
                    if (videos.length === 0) return null;
                    return (
                      <div className="mt-4 space-y-4 max-w-lg">
                        {videos.map((video, idx) => (
                          <div key={idx} className="flex flex-col gap-2 bg-gray-50 border border-gray-150 p-2.5 rounded-xl">
                            <div className="relative aspect-video rounded-lg overflow-hidden shadow-inner bg-black">
                              <iframe 
                                src={`https://www.youtube.com/embed/${video.id}`}
                                title={`YouTube video player ${idx}`}
                                className="absolute inset-0 w-full h-full border-0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                                allowFullScreen
                              ></iframe>
                            </div>
                            <div className="px-1 pt-1 pb-0.5">
                              <a 
                                href={video.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1.5 font-semibold hover:underline"
                              >
                                <ExternalLink size={13} />
                                เปิดดูวิดีโอนี้บน YouTube (หน้าใหม่) ↗
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {/* Training Center Document Reference Banner & Clickable Button */}
                  {msg.role === 'model' && (() => {
                    const docRefs = extractDocReferences(msg.text, documents);
                    if (docRefs.matches.length === 0 && docRefs.foundDocs.length === 0) {
                      if (msg.matchedDocs && msg.matchedDocs > 0) {
                        return (
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                              <FileText size={14} className="text-[#0033A2]" />
                              <span>อ้างอิงจากคลังเอกสารศูนย์ฝึก</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigateToDocs?.(msg.originalQuestion)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0033A2]/10 hover:bg-[#0033A2] text-[#0033A2] hover:text-white rounded-lg text-xs font-semibold transition-all cursor-pointer border border-[#0033A2]/20"
                            >
                              <span>กดไปดูที่หน้าคลังเอกสาร & สื่อการอบรม</span>
                              <ExternalLink size={13} />
                            </button>
                          </div>
                        );
                      }
                      return null;
                    }

                    return (
                      <div className="mt-3.5 pt-3 border-t border-slate-200/80 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#011B4D]">
                          <ShieldCheck size={15} className="text-[#0033A2]" />
                          <span>ข้อมูลอ้างอิงจากเอกสารศูนย์ฝึก:</span>
                        </div>
                        
                        {docRefs.foundDocs.length > 0 ? (
                          docRefs.foundDocs.map((doc) => (
                            <div 
                              key={doc.id}
                              className="p-2.5 rounded-xl bg-blue-50/90 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs hover:border-[#0033A2]/40 transition-all"
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <FileText size={16} className="text-[#0033A2] flex-shrink-0" />
                                <div className="truncate">
                                  <p className="text-xs font-bold text-[#011B4D] truncate">📄 {doc.title}</p>
                                  <p className="text-[10px] text-slate-500 truncate">{doc.category || 'เอกสารประกอบการอบรม'}</p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onNavigateToDocs?.(doc.title)}
                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#0033A2] hover:bg-[#002880] text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer flex-shrink-0"
                              >
                                <span>กดไปดูที่หน้าคลังเอกสาร & สื่อการอบรม</span>
                                <ExternalLink size={13} className="text-[#FCAF17]" />
                              </button>
                            </div>
                          ))
                        ) : (
                          docRefs.matches.map((refTitle, idx) => (
                            <div 
                              key={idx}
                              className="p-2.5 rounded-xl bg-blue-50/90 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs hover:border-[#0033A2]/40 transition-all"
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <FileText size={16} className="text-[#0033A2] flex-shrink-0" />
                                <span className="text-xs font-bold text-[#011B4D] truncate">📄 {refTitle}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onNavigateToDocs?.(refTitle)}
                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#0033A2] hover:bg-[#002880] text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer flex-shrink-0"
                              >
                                <span>กดไปดูที่หน้าคลังเอกสาร & สื่อการอบรม</span>
                                <ExternalLink size={13} className="text-[#FCAF17]" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })()}

                  {/* Message Bubble Footer: Voice Speaker Button & Timestamp */}
                  <div className={`text-[11px] mt-2.5 pt-2 border-t flex items-center justify-between gap-2 flex-wrap ${
                    msg.role === 'user' ? 'border-blue-400/30 text-blue-200 justify-end' : 'border-slate-100 text-slate-400'
                  }`}>
                    {msg.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.text, msg.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          isSpeaking && speakingMsgId === msg.id
                            ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 shadow-xs'
                            : 'bg-blue-50/90 text-[#0033A2] border border-blue-100 hover:bg-blue-100/80 hover:border-blue-200'
                        }`}
                        title={isSpeaking && speakingMsgId === msg.id ? "กดเพื่อหยุดอ่านเสียง" : "กดเพื่อให้อ่านออกเสียงข้อความนี้"}
                      >
                        {isSpeaking && speakingMsgId === msg.id ? (
                          <>
                            <Square size={12} className="fill-current text-rose-600" />
                            <span className="text-[11px] font-bold">หยุดอ่าน</span>
                            <span className="flex items-center gap-0.5 ml-1">
                              <span className="w-1 h-2 bg-rose-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                              <span className="w-1 h-3 bg-rose-600 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                              <span className="w-1 h-2 bg-rose-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                            </span>
                          </>
                        ) : (
                          <>
                            <Volume2 size={13} className="text-[#0033A2]" />
                            <span className="text-[11px]">ฟังเสียงอ่าน</span>
                          </>
                        )}
                      </button>
                    )}
                    <span className="text-[11px]">
                      {msg.timestamp.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Metadata & Suggested Questions */}
              {msg.role === 'model' && !isAdminMode && (
                <div className="ml-12 flex flex-col gap-3 mt-1 animate-fade-in">
                  {msg.id !== '1' && (
                    <div className="flex flex-wrap gap-2">
                      {msg.category && (
                        <div className="bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border border-slate-200">
                          <Layers size={14} className="text-orange-400"/> 
                          หมวดหมู่วิเคราะห์ทางวิชาการ: <span className="font-bold text-slate-700">{msg.category}</span>
                        </div>
                      )}
                      {msg.matchedDocs !== undefined && msg.matchedDocs > 0 && (
                        <div className="bg-emerald-50/50 text-emerald-700 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border border-emerald-100">
                          <FileText size={14} className="text-emerald-500"/> 
                          พบเอกสารศูนย์ฝึกที่สอดคล้อง ({msg.matchedDocs} แฟ้ม)
                        </div>
                      )}
                    </div>
                  )}

                  {isAdmin && msg.originalQuestion && (
                    <div>
                      <button 
                        onClick={() => handleSaveToFAQ(msg)}
                        className="bg-orange-50/50 text-orange-700 px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border border-orange-200 hover:bg-orange-100 transition-colors"
                      >
                        <Plus size={14} className="text-orange-500"/> 
                        บันทึกประเด็นที่วิเคราะห์เก็บเข้า FAQ Database
                      </button>
                    </div>
                  )}

                  {/* Suggested Questions Pills */}
                  {suggestionsToShow.length > 0 && (
                    <div className="space-y-1.5 mt-1">
                      <p className="text-[11px] font-semibold text-gray-400">คำถามแนะนำที่เกี่ยวข้อง:</p>
                      <div className="flex flex-wrap gap-2">
                        {suggestionsToShow.map((suggestion, idx) => (
                          <button 
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="bg-white text-[#0033A2] border border-blue-200 hover:border-[#FCAF17] hover:bg-blue-50/80 px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all hover:scale-105 active:scale-95 text-left cursor-pointer"
                          >
                            💡 {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          );
        })}
        {isLoading && (
          <div className="flex gap-4 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-[#0033A2] text-[#FCAF17] flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
              <Bot size={16} />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm flex gap-2 items-center">
              <div className="w-2.5 h-2.5 bg-[#0033A2] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2.5 h-2.5 bg-[#0033A2] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2.5 h-2.5 bg-[#FCAF17] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              <span className="text-xs text-[#0033A2] font-semibold ml-2">กำลังประมวลผลคำตอบ...</span>
            </div>
          </div>
        )}

        {/* Waiting for Admin response status banner */}
        {isAdminMode && (
          <div className="flex items-center justify-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium animate-pulse">
            <Clock size={16} className="text-emerald-600" />
            <span>กำลังรอเจ้าหน้าที่ตอบกลับ... ท่านสามารถพิมพ์ข้อความสอบถามเพิ่มเติมได้ตลอดเวลาค่ะ</span>
          </div>
        )}

        <div ref={messagesEndRef} />

        {/* Sticky Floating Navigation Controls (Stuck to bottom right inside messages viewport) */}
        <div className="sticky bottom-2 sm:bottom-4 float-right z-40 flex flex-col gap-1.5 sm:gap-2 ml-auto pointer-events-auto">
          <button
            type="button"
            onClick={scrollToTop}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-[#0033A2] border-2 border-[#0033A2] hover:border-[#FCAF17] shadow-xl hover:bg-blue-50 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
            title="เลื่อนไปด้านบนสุด (Top)"
          >
            <ArrowUp size={18} className="stroke-[2.5] sm:w-[22px] sm:h-[22px]" />
          </button>
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-[#0033A2] border-2 border-[#0033A2] hover:border-[#FCAF17] shadow-xl hover:bg-blue-50 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
            title="เลื่อนไปด้านล่างสุด (Bottom)"
          >
            <ArrowDown size={18} className="stroke-[2.5] sm:w-[22px] sm:h-[22px]" />
          </button>
        </div>
      </div>

      {/* Input Area */}
      <div className="p-2 sm:p-4 bg-white border-t border-slate-200 space-y-1.5 sm:space-y-2 flex-shrink-0">
        {isAdminMode && (
          <div className="text-[11px] sm:text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-emerald-200 font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            โหมดเจ้าหน้าที่ตอบเอง (Takeover Active)
          </div>
        )}

        {/* Listening Speech Indicator Banner */}
        {isListening && (
          <div className="flex items-center justify-between bg-red-50 border border-red-200 text-red-700 px-3 py-2.5 rounded-xl text-xs font-medium animate-pulse shadow-sm flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
              </span>
              <span>🎙️ กำลังฟังเสียงพูดภาษาไทย... พูดจบระบบจะตอบและอ่านออกเสียงให้อัตโนมัติ</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => {
                  if (recognitionRef.current) {
                    try { recognitionRef.current.stop(); } catch (e) {}
                  }
                  if (input.trim()) {
                    handleSend(input.trim(), true);
                  }
                }}
                className="text-xs font-bold bg-[#0033A2] hover:bg-[#002880] text-white px-2.5 py-1 rounded-lg transition-colors cursor-pointer shadow-xs flex items-center gap-1"
                title="ส่งคำถามทันที"
              >
                <span>ส่งคำถาม</span>
                <Send size={12} />
              </button>
              <button
                type="button"
                onClick={toggleListening}
                className="text-xs font-medium bg-white hover:bg-red-100 text-red-700 border border-red-200 px-2 py-1 rounded-lg transition-colors cursor-pointer"
              >
                หยุดฟัง
              </button>
            </div>
          </div>
        )}

        <div className="relative flex items-center">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? "กำลังแปลงเสียงพูดเป็นข้อความ..."
                : isAdminMode
                ? "พิมพ์ข้อความถึงเจ้าหน้าที่..."
                : "พิมพ์คำถาม หรือกดปุ่มไมค์เพื่อพูด เช่น ต่อใบอนุญาตใช้เอกสารอะไรบ้าง?, ค่าธรรมเนียมต่อใบอนุญาต..."
            }
            className={`w-full bg-slate-50/80 border rounded-xl pl-3 pr-20 sm:pr-32 py-2.5 sm:py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2] resize-none text-xs sm:text-[15px] transition-colors ${
              isListening ? 'border-red-400 bg-red-50/20' : 'border-slate-300'
            }`}
            rows={1}
            style={{ minHeight: '44px', maxHeight: '120px' }}
          />
          <div className="absolute right-1.5 sm:right-2 flex items-center gap-1 sm:gap-2">
            
            {/* Microphone Voice Button */}
            <button
              type="button"
              onClick={toggleListening}
              title={isListening ? "กำลังรับฟังเสียงพูด (คลิกเพื่อหยุด)" : "กดเพื่อพูดด้วยไมโครโฟน (ภาษาไทย)"}
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all shadow-xs cursor-pointer ${
                isListening
                  ? 'bg-red-600 text-white animate-pulse shadow-md shadow-red-200'
                  : 'bg-slate-100 hover:bg-[#0033A2]/10 text-slate-700 hover:text-[#0033A2] border border-slate-200'
              }`}
            >
              {isListening ? (
                <MicOff size={17} className="animate-bounce text-white" />
              ) : (
                <Mic size={17} className="text-[#0033A2]" />
              )}
            </button>

            {/* Send Button */}
            <button 
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading}
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl text-white flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer ${
                isAdminMode ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#0033A2] hover:bg-[#002880] text-white border border-[#FCAF17]/30'
              }`}
              title="ส่งคำถาม (Enter)"
            >
              <Send size={16} className="ml-0.5 sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        </div>
        <div className="text-center mt-1 sm:mt-2.5">
          <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium flex items-center justify-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FCAF17]"></span>
            บริษัท วิริยะประกันภัย จำกัด (มหาชน) • "ความเป็นธรรม คือ นโยบาย"
          </p>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
        @keyframes fadeInDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-down {
          animation: fadeInDown 0.3s ease-out;
        }
      `}} />
    </div>
  );
}
