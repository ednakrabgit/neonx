import { DocItem, FAQItem, ChatSession, UnansweredQuestion } from '../types.ts';

const GCS_BUCKET_NAME = 'viriyah-knowledge-base';

/**
 * StorageService
 * 
 * Used for persisting documents, faqs, chat sessions, and unanswered questions in localStorage.
 */
export const StorageService = {
  async getDocuments(): Promise<DocItem[]> {
    try {
      console.log(`[GCS] Real download of documents.json from gs://${GCS_BUCKET_NAME}/...`);
      const response = await fetch('/api/documents');
      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
      return await response.json();
    } catch (e) {
      console.warn('[StorageService] Error loading documents from real GCS, falling back to localStorage:', e);
      const data = localStorage.getItem('gcs_mock_documents');
      if (data) {
        return JSON.parse(data).filter((d: any) => d.id !== '1' && d.title !== 'หลักการประกันวินาศภัย บทที่ 1-3');
      }
      return [];
    }
  },

  async saveDocuments(docs: DocItem[]): Promise<void> {
    try {
      console.log(`[GCS] Real save of documents.json to gs://${GCS_BUCKET_NAME}/...`);
      const response = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docs)
      });
      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
    } catch (e) {
      console.warn('[StorageService] Error saving documents to real GCS, saving to localStorage:', e);
      localStorage.setItem('gcs_mock_documents', JSON.stringify(docs));
    }
  },

  async getFaqs(): Promise<FAQItem[]> {
    try {
      console.log(`[GCS] Real download of faqs.json from gs://${GCS_BUCKET_NAME}/...`);
      const response = await fetch('/api/faqs');
      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
      return await response.json();
    } catch (e) {
      console.warn('[StorageService] Error loading faqs from real GCS, falling back to localStorage:', e);
      const data = localStorage.getItem('gcs_mock_faqs');
      if (data) {
        return JSON.parse(data).filter((f: any) => f.id !== '1' && f.question !== 'การต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมง?');
      }
      return [];
    }
  },

  async saveFaqs(faqs: FAQItem[]): Promise<void> {
    try {
      console.log(`[GCS] Real save of faqs.json to gs://${GCS_BUCKET_NAME}/...`);
      const response = await fetch('/api/faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(faqs)
      });
      if (!response.ok) {
        throw new Error(`Failed: ${response.statusText}`);
      }
    } catch (e) {
      console.warn('[StorageService] Error saving faqs to real GCS, saving to localStorage:', e);
      localStorage.setItem('gcs_mock_faqs', JSON.stringify(faqs));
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
        if (Array.isArray(data)) {
          localStorage.setItem('iptc_unanswered_questions', JSON.stringify(data));
          return data;
        }
      }
    } catch (e) {
      console.warn('[StorageService] Error getting unanswered questions from backend:', e);
    }
    const localData = localStorage.getItem('iptc_unanswered_questions');
    return localData ? JSON.parse(localData) : [];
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
  }
};

