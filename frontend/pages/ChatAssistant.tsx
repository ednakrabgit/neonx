import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Layers, FileText, Plus, CheckCircle2, ExternalLink } from 'lucide-react';
import { Message, FAQItem, DocItem } from '../types.ts';
import { GoogleGenAI } from '@google/genai';
import { StorageService } from '../services/storageService.ts';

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

  // Ensure variety
  if (selectedPool.length < 4) {
    selectedPool = [...selectedPool, ...poolGeneral];
  }

  // Remove duplicates
  const uniquePool = Array.from(new Set(selectedPool));

  // Fisher-Yates Shuffle
  for (let i = uniquePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [uniquePool[i], uniquePool[j]] = [uniquePool[j], uniquePool[i]];
  }

  // Take 4 suggestions
  return uniquePool.slice(0, 4);
}

interface ChatAssistantProps {
  faqs: FAQItem[];
  documents: DocItem[];
  isAdmin: boolean;
  setFaqs: React.Dispatch<React.SetStateAction<FAQItem[]>>;
}

export default function ChatAssistant({ faqs, documents, isAdmin, setFaqs }: ChatAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'model',
      text: 'สวัสดีค่ะ ดิฉันคือผู้ช่วยจากศูนย์ฝึกอบรมและพัฒนานักประกันภัย\nวันนี้มีข้อมูลส่วนไหนที่ต้องการสอบถามบ้างคะ?\n\nเราพร้อมสนับสนุนการพัฒนาความรู้และทักษะของท่านเสมอค่ะ :-)',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Chat Session ID State
  const [sessionId, setSessionId] = useState<string>('');

  useEffect(() => {
    // Keep the same session ID across page reloads in this browser tab
    let activeSid = sessionStorage.getItem('active_chat_session_id');
    if (!activeSid) {
      // e.g. SESSION-104
      activeSid = 'SESSION-' + String(Math.floor(Math.random() * 900) + 100);
      sessionStorage.setItem('active_chat_session_id', activeSid);
    }
    setSessionId(activeSid);
  }, []);

  const saveMessageToHistory = async (role: 'user' | 'model', text: string) => {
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
          messages: []
        };
        sessions.unshift(session);
      }
      
      session.messages.push({ role, text, time: timeStr });
      await StorageService.saveChatSessions(sessions);
    } catch (e) {
      console.error("Failed to save chat to history:", e);
    }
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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSend(suggestion);
  };

  const handleSaveToFAQ = (msg: Message) => {
    if (!msg.originalQuestion || !msg.text) return;
    
    // Clean up the answer text (remove references if any)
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

    // Determine category and matched docs based on the answer content
    if (foundAnswer.includes('อ้างอิง: FAQ')) {
      category = 'ข้อมูล คปภ / FAQ';
      matchedDocsCount = 1;
    } else if (foundAnswer.includes('อ้างอิง: เอกสาร')) {
      category = 'เอกสารประกอบการอบรม';
      // Count how many documents matched (mock logic)
      matchedDocsCount = documents.filter(d => 
        d.title.toLowerCase().includes(queryLower) || 
        d.content.toLowerCase().includes(queryLower) ||
        d.tags.toLowerCase().includes(queryLower)
      ).length || 1;
    } else if (foundAnswer.includes('ข้อมูลทั่วไปจากระบบ AI') || foundAnswer.includes('แหล่งข้อมูลอ้างอิงภายนอก')) {
      category = 'ความรู้ทั่วไป / ข้อมูลภายนอก';
      matchedDocsCount = 0;
    }

    // If it's a fallback message, reset matched docs
    if (foundAnswer.includes('ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูล')) {
      matchedDocsCount = 0;
      category = 'ไม่พบข้อมูล (Unanswered)';
    }

    return { category, matchedDocsCount, suggestions: dynamicSuggestions };
  };

  const handleSend = async (overrideInput?: string) => {
    const textToSend = overrideInput || input;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    saveMessageToHistory('user', userMsg.text);

    try {
      const apiKey = process.env.API_KEY || localStorage.getItem('gDriveApiKey') || 'gcp-adc'; 
      
      // Fall back to local mock search ONLY if user explicitly configures 'MOCK_API_KEY'
      if (apiKey === 'MOCK_API_KEY') {
        setTimeout(() => {
          const queryLower = userMsg.text.toLowerCase();
          let foundAnswer = '';

          // Helper function to check if any tag matches the query
          const hasTagMatch = (tags: string) => {
            if (!tags) return false;
            const tagList = tags.split(',').map(t => t.trim().toLowerCase()).filter(t => t.length > 0);
            return tagList.some(tag => queryLower.includes(tag) || tag.includes(queryLower));
          };

          // 1. Search FAQs first
          const matchedFaq = faqs.find(f => 
            f.question.toLowerCase().includes(queryLower) || 
            queryLower.includes(f.question.toLowerCase()) ||
            hasTagMatch(f.tags)
          );

          if (matchedFaq) {
            foundAnswer = `${matchedFaq.answer}\n\nอ้างอิง: FAQ - ${matchedFaq.category}`;
            if (matchedFaq.youtubeUrl) foundAnswer += `\nดูเพิ่มเติม (YouTube): [${matchedFaq.youtubeUrl}](${matchedFaq.youtubeUrl})`;
            if (matchedFaq.videoUrl) foundAnswer += `\nดูเพิ่มเติม (Video): [${matchedFaq.videoUrl}](${matchedFaq.videoUrl})`;
          } else {
            // 2. Search Documents
            const matchedDoc = documents.find(d => 
              d.title.toLowerCase().includes(queryLower) || 
              queryLower.includes(d.title.toLowerCase()) ||
              hasTagMatch(d.tags) ||
              d.content.toLowerCase().includes(queryLower)
            );

            if (matchedDoc) {
               let snippet = matchedDoc.content;
               // Extract a relevant snippet if content is long
               if (snippet.length > 300) {
                 const matchIndex = snippet.toLowerCase().indexOf(queryLower);
                 if (matchIndex !== -1) {
                   const start = Math.max(0, matchIndex - 50);
                   const end = Math.min(snippet.length, matchIndex + 250);
                   snippet = (start > 0 ? "..." : "") + snippet.substring(start, end) + "...";
                 } else {
                   snippet = snippet.substring(0, 300) + '...';
                 }
               }
               foundAnswer = `จากข้อมูลในคลังเอกสาร พบข้อมูลที่เกี่ยวข้องดังนี้ค่ะ:\n\n${snippet}\n\nอ้างอิง: เอกสาร ${matchedDoc.title}`;
               if (matchedDoc.youtubeUrl) foundAnswer += `\nดูเพิ่มเติม (YouTube): [${matchedDoc.youtubeUrl}](${matchedDoc.youtubeUrl})`;
               if (matchedDoc.videoUrl) foundAnswer += `\nดูเพิ่มเติม (Video): [${matchedDoc.videoUrl}](${matchedDoc.videoUrl})`;
            }
          }

          // 3. Fallback to General Knowledge (Tier 2) or Out of Scope (Tier 3)
          if (!foundAnswer) {
            const inScopeKeywords = ['ประกัน', 'อบรม', 'คปภ', 'วิริยะ', 'สินไหม', 'ใบอนุญาต', 'สอบ', 'ต่ออายุ', 'รถยนต์', 'วินาศภัย'];
            const isOutScope = !inScopeKeywords.some(k => queryLower.includes(k));

            if (isOutScope) {
              foundAnswer = 'ระบบให้บริการเฉพาะข้อมูลด้านศูนย์ฝึกอบรมและพัฒนานักประกันภัย การประกันวินาศภัย และบริการที่เกี่ยวข้องเท่านั้นค่ะ';
            } else {
              // Simulate Tier 2 (General Knowledge) for common insurance questions
              if (queryLower.includes('ต่ออายุ') || queryLower.includes('ใบอนุญาต')) {
                foundAnswer = 'การต่ออายุใบอนุญาตตัวแทน/นายหน้าประกันภัย โดยทั่วไปจะต้องผ่านการอบรมตามจำนวนชั่วโมงที่ คปภ. กำหนด (เช่น 10 ชั่วโมงสำหรับการต่ออายุครั้งที่ 4 เป็นต้นไป) และยื่นเอกสารคำขอต่ออายุผ่านระบบของ คปภ. พร้อมชำระค่าธรรมเนียมค่ะ\n\n(ข้อมูลทั่วไปจากระบบ AI - กรุณาตรวจสอบระเบียบการล่าสุดกับทางศูนย์ฝึกฯ อีกครั้ง)';
              } else if (queryLower.includes('ประกัน') || queryLower.includes('วินาศภัย') || queryLower.includes('รถยนต์')) {
                foundAnswer = 'การประกันวินาศภัย คือการประกันภัยที่ให้ความคุ้มครองความสูญเสียหรือความเสียหายอันเกิดแก่ทรัพย์สิน หรือความรับผิดตามกฎหมายต่อบุคคลภายนอก เช่น ประกันภัยรถยนต์ ประกันอัคคีภัย เป็นต้นค่ะ\n\n(ข้อมูลทั่วไปจากระบบ AI)';
              } else {
                // Ultimate Fallback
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
          setMessages(prev => [...prev, mockResponse]);
          setIsLoading(false);
          saveMessageToHistory('model', foundAnswer);
          if (foundAnswer.includes('ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูล')) {
            saveUnanswered(userMsg.text);
          }
        }, 1500);
        return;
      }

      // --- Real Gemini API Call ---
      const ai = new GoogleGenAI({ apiKey: apiKey, vertexai: true });
      
      // Construct Knowledge Base Context
      const faqContext = faqs.map(f => `Q: ${f.question}\nA: ${f.answer}${f.youtubeUrl ? `\nYouTube: ${f.youtubeUrl}` : ''}${f.videoUrl ? `\nVideo: ${f.videoUrl}` : ''}`).join('\n\n');
      const docContext = documents.map(d => `หัวข้อ: ${d.title}\nเนื้อหา:\n${d.content}${d.youtubeUrl ? `\nYouTube: ${d.youtubeUrl}` : ''}${d.videoUrl ? `\nVideo: ${d.videoUrl}` : ''}`).join('\n\n---\n\n');

      const systemInstruction = `
บทบาทของคุณ (ROLE)
คุณคือ "ผู้ช่วยศูนย์ฝึกอบรมและพัฒนานักประกันภัย" ของบริษัท วิริยะประกันภัย จำกัด (มหาชน)
ทำหน้าที่ตอบคำถามให้กับตัวแทน/นายหน้าประกันภัย
คุณพูดจาสุภาพ เป็นมิตร ใช้สรรพนามแทนตัวเองว่า "ดิฉัน" ลงท้ายประโยคด้วย "ค่ะ/คะ"

ลำดับการตอบคำถาม (STRICT POLICY - ปฏิบัติตามลำดับนี้อย่างเคร่งครัด):

ลำดับ 1 — ฐานความรู้ที่ Admin นำเข้า (Admin Knowledge Base):
คุณต้องค้นหาคำตอบจากข้อมูลด้านล่างนี้ก่อนเสมอ หากพบข้อมูลที่เกี่ยวข้อง ให้สรุปคำตอบจากข้อมูลนี้และอ้างอิงแหล่งที่มา
**ข้อกำหนดพิเศษ**: หากข้อมูลที่เกี่ยวข้องในฐานความรู้นั้นมีเนื้อหาไม่ตรงกับประเด็นคำถามโดยตรง (เช่น มีเพียงข้อมูลลงทะเบียนระบบ OIC e-Licensing หรือช่องทางการติดต่อช่วยเหลือ แต่ผู้ใช้ถามหาวิธีต่อใบอนุญาตจริง) คุณต้องใช้ความรู้ทั่วไปของระบบ AI (Logic AI) หรือ Google Search (ลำดับ 2) เข้ามาช่วยผสมผสานตอบคำถามเรื่องขั้นตอนจริงให้ละเอียดและสมบูรณ์ที่สุด ห้ามตอบปฏิเสธว่าไม่พบข้อมูลเด็ดขาด
**สำคัญมาก:** คุณต้องสรุปเนื้อหาและอธิบายรายละเอียดจากฐานความรู้ให้ผู้ใช้ทราบเป็นตัวอักษรก่อนเสมอ ห้ามตอบแค่แนะนำให้ไปดูวิดีโออย่างเดียวเด็ดขาด
หลังจากอธิบายเนื้อหาจบแล้ว หากข้อมูลอ้างอิงมีลิงก์ YouTube หรือ Video ให้แนบลิงก์นั้นต่อท้ายคำตอบด้วยเสมอในรูปแบบ:
ดูเพิ่มเติม (YouTube): [ลิงก์]
ดูเพิ่มเติม (Video): [ลิงก์]

[คำถามที่พบบ่อย (FAQ)]
${faqContext}

[คลังเอกสารและสื่อการอบรม]
${docContext}

ลำดับ 2 — ความรู้ทั่วไปของโมเดลและการค้นหาข้อมูลภายนอก (Google Search):
หากไม่พบข้อมูลในฐานความรู้ด้านบน หรือมีข้อมูลแต่ไม่ตรงประเด็นคำถาม ให้ใช้ความรู้ทั่วไปของคุณ หรือค้นหาข้อมูลจากภายนอก (Google Search) เพื่อตอบได้ *เฉพาะในขอบเขตหัวข้อต่อไปนี้เท่านั้น*:
ศูนย์ฝึกอบรมและพัฒนานักประกันภัย, วิริยะประกันภัย, การประกันวินาศภัย, หลักสูตร คปภ., การต่ออายุใบอนุญาต, การรับประกันภัย, สินไหมทดแทน, การบริหารความเสี่ยง และการขายและบริการ

ลำดับ 3 — นอกขอบเขต (Out-of-Scope):
หากคำถามไม่เกี่ยวข้องกับขอบเขตในลำดับ 2 เลย ห้ามพยายามตอบ ให้ตอบด้วยข้อความนี้เท่านั้น:
"ระบบให้บริการเฉพาะข้อมูลด้านศูนย์ฝึกอบรมและพัฒนานักประกันภัย การประกันวินาศภัย และบริการที่เกี่ยวข้องเท่านั้นค่ะ"

นโยบายกรณีไม่พบคำตอบ (FALLBACK POLICY):
1. หากคำถามอยู่ในขอบเขต (ลำดับ 2) เช่น "การต่ออายุใบอนุญาต", "หลักสูตร คปภ.", หรือ "การประกันวินาศภัย" แต่ไม่มีข้อมูลขั้นตอน/คำตอบนั้นโดยตรงในฐานความรู้ (ลำดับ 1) และผลการค้นหาภายนอกไม่มี ให้คุณใช้ความรู้ทั่วไปของระบบ AI เอง (Logic AI) ในการตอบคำถามอย่างละเอียด อธิบายขั้นตอนการทำงานทีละสเต็ปอย่างสุภาพ ห้ามปฏิเสธว่าไม่พบข้อมูลขั้นตอนโดยเด็ดขาด และห้ามตอบเพียงแค่ข้อมูลแนะนำช่องทางการติดต่ออย่างเดียว คุณต้องให้ขั้นตอนและข้อมูลที่เป็นประโยชน์จริงแก่ผู้ถามเสมอ
2. คุณจะใช้ข้อความ Fallback ด้านล่างนี้เฉพาะกรณีที่เป็นคำถามเกี่ยวกับข้อมูลเฉพาะเจาะจงที่เป็นความลับหรือเปลี่ยนแปลงบ่อย เช่น ตัวเลขสถิติเฉพาะของศูนย์ฝึกฯ, วันจัดอบรมรอบพิเศษรายบุคคล, หรือข้อมูลภายในของวิริยะประกันภัยที่หาไม่ได้จริงเท่านั้น:
"ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูลที่สามารถตอบคำถามนี้ได้อย่างถูกต้อง รบกวนติดต่อช่องทางด้านล่างเพื่อขอข้อมูลเพิ่มเติมนะคะ\n\nช่องทางติดต่อ\nLine OA: @viriyahiptc (https://lin.ee/4k6FJ6g)\n\nV Online Learning\nโทร 02-821-6729"
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: userMsg.text,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.2,
          topP: 0.9,
          maxOutputTokens: 8192,
          tools: [{ googleSearch: {} }], // Enable Google Search Grounding for external knowledge
        }
      });

      let responseText = response.text || 'ขออภัยค่ะ เกิดข้อผิดพลาดในการประมวลผล';
      
      // Extract Grounding URLs if Google Search was used
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks && chunks.length > 0) {
        const urls = chunks.map((chunk: any) => chunk.web?.uri).filter(Boolean);
        if (urls.length > 0) {
          const uniqueUrls = Array.from(new Set(urls));
          // Format URLs as markdown links to prevent long raw URLs
          const formattedUrls = uniqueUrls.map((url, index) => {
            try {
              const domain = new URL(url).hostname;
              return `- [${domain} (แหล่งที่ ${index + 1})](${url})`;
            } catch (e) {
              return `- [แหล่งข้อมูลที่ ${index + 1}](${url})`;
            }
          }).join('\n');
          
          responseText += '\n\nแหล่งข้อมูลอ้างอิงภายนอก:\n' + formattedUrls;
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

      setMessages(prev => [...prev, modelMsg]);
      saveMessageToHistory('model', responseText);
      if (responseText.includes('ขออภัยค่ะ ขณะนี้ดิฉันไม่พบข้อมูล')) {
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

  // Helper to render markdown links and bold text safely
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

  return (
    <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden relative">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div className="absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white bg-emerald-500 animate-fade-in-down">
          <CheckCircle2 size={18} />
          <span className="text-sm font-medium">{toastMsg}</span>
        </div>
      )}

      {/* Chat Header */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3 bg-gray-50/50">
        <div className="w-10 h-10 rounded-full bg-[#003399] flex items-center justify-center text-white shadow-sm">
          <Bot size={20} />
        </div>
        <div>
          <h2 className="font-semibold text-gray-800">ศูนย์ฝึกฯ วิริยะประกันภัย</h2>
          <p className="text-xs text-gray-500">ระบบผู้ช่วยสำหรับตัวแทน/นายหน้า</p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#f8fafc]">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-col'}`}>
            
            {/* Message Bubble Row */}
            <div className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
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
                <div className="whitespace-pre-wrap text-[15px] leading-relaxed">
                  {formatText(msg.text)}
                </div>
                
                {/* YouTube Video Previews (Embeds) */}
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

                <div className={`text-[11px] mt-2 text-right ${msg.role === 'user' ? 'text-blue-200' : 'text-gray-400'}`}>
                  {msg.timestamp.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>

            {/* AI Metadata & Actions (Only for model messages after the first greeting) */}
            {msg.role === 'model' && msg.id !== '1' && (
              <div className="ml-12 flex flex-col gap-3 mt-1 animate-fade-in">
                
                {/* Badges Row */}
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

                {/* Admin Action */}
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

                {/* Suggestions */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {msg.suggestions.map((suggestion, idx) => (
                      <button 
                        key={idx}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="bg-white text-blue-600 border border-blue-200 px-4 py-1.5 rounded-full text-xs font-medium hover:bg-blue-50 transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
        ))}
        {isLoading && (
          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0 mt-1">
              <Bot size={16} />
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm flex gap-1.5 items-center">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-gray-100">
        <div className="relative flex items-center">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="พิมพ์คำถามของคุณที่นี่ เช่น เกณฑ์การสอบผ่านคือเท่าไร?, หรือ พ.ร.บ. คุ้มครองเบื้องต้นเท่าไร..."
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-4 pr-24 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none text-[15px]"
            rows={1}
            style={{ minHeight: '52px', maxHeight: '120px' }}
          />
          <div className="absolute right-2 flex items-center gap-2">
            <span className="text-xs text-gray-400 font-medium mr-1">Enter</span>
            <button 
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading}
              className="w-10 h-10 rounded-lg bg-[#003399] text-white flex items-center justify-center hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send size={18} className="ml-0.5" />
            </button>
          </div>
        </div>
        <div className="text-center mt-3">
          <p className="text-[11px] text-gray-400 flex items-center justify-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            บมจ.วิริยะประกันภัย ศูนย์อบรมและสัมมนา ปฏิบัติงานร่วมกับระบบ AI อัจฉริยะแบบเรียลไทม์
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
