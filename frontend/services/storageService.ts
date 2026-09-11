import { DocItem, FAQItem, ChatSession, UnansweredQuestion, WeeklyActionItem } from '../types.ts';


const GCS_BUCKET_NAME = 'viriyah-knowledge-base-86010b3e';

export const DEFAULT_DOCUMENTS: DocItem[] = [
  {
    id: 'doc-101',
    title: 'ประกาศ คปภ. เรื่อง กำหนดหลักสูตร อบรม และอัตราค่าธรรมเนียมใบอนุญาตประกันวินาศภัย',
    category: 'ระเบียบ คปภ.',
    content: `คู่มือระเบียบและข้อบังคับ สำนักงาน คปภ. เกี่ยวกับการขอรับและต่ออายุใบอนุญาตตัวแทน/นายหน้าประกันวินาศภัย พ.ศ. 2564

1. อัตราค่าธรรมเนียมการต่ออายุใบอนุญาต (ตามระเบียบ คปภ.):
* สำหรับบุคคลธรรมดา (ตัวแทนประกันวินาศภัย และ นายหน้าประกันวินาศภัย):
  * การต่ออายุใบอนุญาต ครั้งที่ 1 และครั้งที่ 2 (มีอายุ 1 ปี): ค่าธรรมเนียม 200 บาท
  * การต่ออายุใบอนุญาต ครั้งที่ 3 เป็นต้นไป (มีอายุ 5 ปี): ค่าธรรมเนียม 800 บาท
* สำหรับนิติบุคคล (นายหน้าประกันวินาศภัย):
  * การต่ออายุใบอนุญาตประเภท 1 ปี: ค่าธรรมเนียม 5,000 บาท
  * การต่ออายุใบอนุญาตประเภท 5 ปี: ค่าธรรมเนียม 20,000 บาท

2. การอบรมความรู้ตามหลักสูตรขอต่ออายุใบอนุญาต (CPD):
* การต่ออายุครั้งที่ 1 (อายุ 1 ปี): ผ่านการอบรม 10 ชั่วโมง
* การต่ออายุครั้งที่ 2 (อายุ 1 ปี): ผ่านการอบรม 10 ชั่วโมง
* การต่ออายุครั้งที่ 3 (อายุ 1 ปี): ผ่านการอบรม 10 ชั่วโมง
* การต่ออายุครั้งที่ 4 เป็นต้นไป (อายุ 5 ปี): ผ่านการอบรม 50 ชั่วโมง (หรืออบรมเก็บสะสมรายปีตามเกณฑ์ คปภ.)

3. เอกสารที่ต้องใช้ในการยื่นต่ออายุ:
- สำเนาบัตรประชาชนพร้อมลงนามรับรองสำเนา
- รูปถ่าย 1 นิ้ว (ไม่เกิน 6 เดือน)
- หนังสือรับรองผ่านการอบรม CPD
- หลักฐานการชำระค่าธรรมเนียม`,
    tags: 'ค่าธรรมเนียม, ต่ออายุ, ใบอนุญาต, คปภ, 200 บาท, 800 บาท, 5000 บาท, 20000 บาท, บุคคลธรรมดา, นิติบุคคล, อบรม, CPD, เอกสาร',
    moreInfoUrl: 'https://www.oic.or.th'
  },
  {
    id: 'doc-102',
    title: 'คู่มือเตรียมสอบใบอนุญาตตัวแทนประกันวินาศภัย (หมวดจรรยาบรรณและหลักการประกันภัย)',
    category: 'คู่มือการสอบ',
    content: `หลักเกณฑ์และเนื้อหาการสอบขอรับใบอนุญาตตัวแทนและนายหน้าประกันวินาศภัย สำนักงาน คปภ.

1. เกณฑ์คะแนนการสอบผ่าน:
- หมวดจรรยาบรรณและศีลธรรมตัวแทนประกันภัย: ต้องได้คะแนนไม่น้อยกว่า 70% (14 ข้อจาก 20 ข้อ)
- หมวดวิชาความรู้ทั่วไปและกฎหมายประกันวินาศภัย: ต้องได้คะแนนรวมทุกหมวดไม่น้อยกว่า 60%

2. ขั้นตอนหลังสอบผ่าน:
- เข้ารับการอบรมหลักสูตร "ขอรับใบอนุญาตเป็นตัวแทน/นายหน้าประกันวินาศภัย" (อบรม 12 ชั่วโมง)
- ยื่นคำขอรับใบอนุญาตพร้อมชำระค่าธรรมเนียมขอรับใบอนุญาต 300 บาท`,
    tags: 'สอบ, ใบอนุญาต, คปภ, เกณฑ์ผ่าน, จรรยาบรรณ, 70%, 60%, ค่าธรรมเนียม',
    moreInfoUrl: 'https://www.oic.or.th'
  }
];

export const DEFAULT_FAQS: FAQItem[] = [
  {
    id: 'faq-201',
    question: 'ค่าธรรมเนียมต่อใบอนุญาตเท่าไหร่',
    category: 'ข้อมูล คปภ',
    answer: `ค่าธรรมเนียมการต่ออายุใบอนุญาตตัวแทนและนายหน้าประกันวินาศภัย มีรายละเอียดตามที่ คปภ. กำหนดดังนี้ค่ะ:

* **สำหรับบุคคลธรรมดา (ตัวแทนประกันวินาศภัย และ นายหน้าประกันวินาศภัย)**
  * การต่ออายุใบอนุญาต **ครั้งที่ 1 และครั้งที่ 2** (มีอายุ 1 ปี): ค่าธรรมเนียม **200 บาท**
  * การต่ออายุใบอนุญาต **ครั้งที่ 3 เป็นต้นไป** (มีอายุ 5 ปี): ค่าธรรมเนียม **800 บาท**

* **สำหรับนิติบุคคล (นายหน้าประกันวินาศภัย)**
  * การต่ออายุใบอนุญาตประเภท 1 ปี: ค่าธรรมเนียม **5,000 บาท**
  * การต่ออายุใบอนุญาตประเภท 5 ปี: ค่าธรรมเนียม **20,000 บาท**`,
    tags: 'ค่าธรรมเนียม, ต่ออายุ, ใบอนุญาต, เท่าไหร่, 200 บาท, 800 บาท, 5000 บาท, 20000 บาท, คปภ, บุคคลธรรมดา, นิติบุคคล'
  },
  {
    id: 'faq-202',
    question: 'การต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมง',
    category: 'การอบรม CPD',
    answer: 'การต่ออายุใบอนุญาตตัวแทน/นายหน้าประกันวินาศภัย ครั้งที่ 4 เป็นต้นไป (ใบอนุญาตอายุ 5 ปี) จะต้องผ่านการอบรมหลักสูตรต่ออายุใบอนุญาต (CPD) รวมทั้งสิ้น 50 ชั่วโมงค่ะ โดยสามารถอบรมเก็บสะสมชั่วโมงรายปีตามหลักเกณฑ์ที่ คปภ. กำหนดได้ค่ะ',
    tags: 'ต่ออายุ, ครั้งที่ 4, 50 ชั่วโมง, CPD, อบรม, คปภ'
  },
  {
    id: 'faq-203',
    question: 'ต่อใบอนุญาตใช้เอกสารอะไรบ้าง',
    category: 'ข้อมูล คปภ',
    answer: `เอกสารสำคัญที่ต้องใช้ในการยื่นขอต่ออายุใบอนุญาตตัวแทน/นายหน้าประกันวินาศภัย ได้แก่:
1. สำเนาบัตรประชาชน (พร้อมลงนามรับรองสำเนาถูกต้อง)
2. รูปถ่ายหน้าตรง ขนาด 1 นิ้ว (ถ่ายไว้ไม่เกิน 6 เดือน)
3. หนังสือรับรองผ่านการอบรมหลักสูตรขอต่ออายุใบอนุญาต (CPD) ตามเกณฑ์ คปภ.
4. สำเนาใบอนุญาตเดิม
5. หลักฐานการชำระค่าธรรมเนียมการต่ออายุใบอนุญาต`,
    tags: 'ต่อใบอนุญาต, เอกสาร, บัตรประชาชน, รูปถ่าย, หนังสือรับรอง, CPD'
  }
];

export const DEFAULT_UNANSWERED_QUESTIONS: UnansweredQuestion[] = [
  {
    id: 'unans-101',
    date: '22 ก.ค. 2569 10:15',
    question: 'มีศูนย์สอบ คปภ. สัญจร ต่างจังหวัด ที่เปิดสอบในเดือนนี้จังหวัดใดบ้าง',
    category: 'ใบอนุญาต / การอบรม',
    sessionId: 'SESSION-108'
  },
  {
    id: 'unans-102',
    date: '22 ก.ค. 2569 11:30',
    question: 'ชำระค่าธรรมเนียมต่ออายุใบอนุญาตผ่านสแกน QR Code พร้อมเพย์ได้หรือไม่',
    category: 'ค่าธรรมเนียม / การชำระเงิน',
    sessionId: 'SESSION-112'
  }
];

/**
 * StorageService
 * 
 * Used for persisting documents, faqs, chat sessions, and unanswered questions in localStorage and GCS.
 */
export const StorageService = {
  async getDocuments(): Promise<DocItem[]> {
    try {
      console.log(`[GCS] Real download of documents.json from gs://${GCS_BUCKET_NAME}/...`);
      const response = await fetch('/api/documents');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          return data;
        }
      }
    } catch (e) {
      console.warn('[StorageService] Error loading documents from real GCS, falling back to localStorage/defaults:', e);
    }
    const localData = localStorage.getItem('gcs_mock_documents');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (err) {}
    }
    return DEFAULT_DOCUMENTS;
  },

  async saveDocuments(docs: DocItem[]): Promise<void> {
    // Always persist to localStorage immediately
    try {
      localStorage.setItem('gcs_mock_documents', JSON.stringify(docs));
    } catch (err) {
      console.warn('[StorageService] LocalStorage quota or storage error:', err);
    }
    
    try {
      console.log(`[GCS] Real save of documents.json to gs://${GCS_BUCKET_NAME}/...`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docs),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
    } catch (e) {
      console.warn('[StorageService] GCS save fallback to localStorage:', e);
    }
  },

  async getFaqs(): Promise<FAQItem[]> {
    try {
      console.log(`[GCS] Real download of faqs.json from gs://${GCS_BUCKET_NAME}/...`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch('/api/faqs', { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          try {
            localStorage.setItem('gcs_mock_faqs', JSON.stringify(data));
          } catch (e) {}
          return data;
        }
      }
    } catch (e) {
      console.warn('[StorageService] Error loading faqs from real GCS, falling back to localStorage/defaults:', e);
    }
    try {
      const localData = localStorage.getItem('gcs_mock_faqs');
      if (localData) {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (err) {}
    return DEFAULT_FAQS;
  },

  async saveFaqs(faqs: FAQItem[]): Promise<void> {
    // Always persist to localStorage immediately
    try {
      localStorage.setItem('gcs_mock_faqs', JSON.stringify(faqs));
    } catch (e) {}

    try {
      console.log(`[GCS] Real save of faqs.json to gs://${GCS_BUCKET_NAME}/...`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('/api/faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(faqs),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
    } catch (e) {
      console.warn('[StorageService] GCS save faqs fallback to localStorage:', e);
    }
  },



  // --- Real Chat Sessions Storage (Cross-Tab & Cross-Device Sync) ---
  async getChatSessions(): Promise<ChatSession[]> {
    try {
      const response = await fetch('/api/chat-sessions');
      if (response.ok) {
        const serverSessions = await response.json();
        if (Array.isArray(serverSessions) && serverSessions.length > 0) {
          localStorage.setItem('iptc_chat_sessions', JSON.stringify(serverSessions));
          return serverSessions;
        }
      }
    } catch (e) {
      // Backend unavailable, fallback to local storage
    }

    const data = localStorage.getItem('iptc_chat_sessions');
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  async saveChatSessions(sessions: ChatSession[]): Promise<void> {
    localStorage.setItem('iptc_chat_sessions', JSON.stringify(sessions));
    
    // Dispatch local events for same-machine cross-tab sync
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new CustomEvent('iptc_chat_updated', { detail: sessions }));

    // Send to backend for cross-device sync (different machines)
    try {
      await fetch('/api/chat-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessions)
      });
    } catch (e) {
      console.warn('[StorageService] Error syncing chat sessions to backend:', e);
    }
  },

  async deleteChatSession(id: string): Promise<void> {
    const sessions = await this.getChatSessions();
    const filtered = sessions.filter(s => s.id !== id);
    await this.saveChatSessions(filtered);
  },

  // --- Real Unanswered Questions Storage (GCS & Backend Sync) ---
  async getUnansweredQuestions(): Promise<UnansweredQuestion[]> {
    try {
      const response = await fetch('/api/unanswered-questions');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          localStorage.setItem('iptc_unanswered_questions', JSON.stringify(data));
          return data;
        }
      }
    } catch (e) {
      console.warn('[StorageService] Error getting unanswered questions from backend:', e);
    }
    const localData = localStorage.getItem('iptc_unanswered_questions');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {}
    }
    return DEFAULT_UNANSWERED_QUESTIONS;
  },

  async saveUnansweredQuestions(questions: UnansweredQuestion[]): Promise<void> {
    localStorage.setItem('iptc_unanswered_questions', JSON.stringify(questions));
    try {
      await fetch('/api/unanswered-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(questions)
      });
    } catch (e) {
      console.warn('[StorageService] Error syncing unanswered questions to backend:', e);
    }
  },

  async saveUnansweredQuestion(q: UnansweredQuestion): Promise<void> {
    const questions = await this.getUnansweredQuestions();
    const exists = questions.some(item => item.question === q.question && item.sessionId === q.sessionId);
    if (!exists) {
      questions.unshift(q); // Newest first
      await this.saveUnansweredQuestions(questions);
    }
  },

  async deleteUnansweredQuestion(id: string): Promise<void> {
    const questions = await this.getUnansweredQuestions();
    const filtered = questions.filter(q => q.id !== id);
    await this.saveUnansweredQuestions(filtered);
  },

  async clearUnansweredQuestions(): Promise<void> {
    await this.saveUnansweredQuestions([]);
  },

  // --- Weekly Action Plan Items ---
  async getWeeklyActionItems(): Promise<WeeklyActionItem[]> {
    const defaultItems: WeeklyActionItem[] = [
      {
        id: 'act-1',
        title: 'เพิ่มเอกสารคู่มือ "การต่ออายุใบอนุญาตนายหน้าประกันวินาศภัย 2569" ลงในคลังเอกสาร',
        category: 'knowledge',
        status: 'completed',
        assignedTo: 'ทีมวิชาการ',
        week: 'current'
      },
      {
        id: 'act-2',
        title: 'สร้าง FAQ เรื่อง "การชำระค่าธรรมเนียมผ่าน QR Code พร้อมเพย์"',
        category: 'knowledge',
        status: 'completed',
        assignedTo: 'Admin',
        week: 'current'
      },
      {
        id: 'act-3',
        title: 'ปรับปรุง System Prompt ให้ตอบสั้นกระชับและรองรับ LINE Mobile Screen ได้ดียิ่งขึ้น',
        category: 'prompt',
        status: 'in_progress',
        assignedTo: 'ทีมพัฒนา AI',
        week: 'current'
      },
      {
        id: 'act-4',
        title: 'เพิ่มตารางการสอบ คปภ. สัญจร ประจำไตรมาสที่ 3 ในคลังเอกสาร',
        category: 'knowledge',
        status: 'pending',
        assignedTo: 'ทีมข้อมูลศูนย์ฝึก',
        week: 'current'
      }
    ];

    const local = localStorage.getItem('iptc_weekly_action_items');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return defaultItems;
  },

  async saveWeeklyActionItems(items: WeeklyActionItem[]): Promise<void> {
    localStorage.setItem('iptc_weekly_action_items', JSON.stringify(items));
  }
};


