import { DocItem, FAQItem, ChatSession, UnansweredQuestion } from '../types.ts';

const GCS_BUCKET_NAME = 'viriyah-knowledge-base';

/**
 * StorageService
 * 
 * Used for persisting documents, faqs, chat sessions, and unanswered questions in localStorage.
 */
export const StorageService = {
  async getDocuments(): Promise<DocItem[]> {
    return new Promise((resolve) => {
      setTimeout(() => {
        console.log(`[GCS] Downloading documents.json from gs://${GCS_BUCKET_NAME}/...`);
        const data = localStorage.getItem('gcs_mock_documents');
        if (data) {
          const docs = JSON.parse(data).filter((d: any) => d.id !== '1' && d.title !== 'หลักการประกันวินาศภัย บทที่ 1-3');
          resolve(docs);
        } else {
          // Default initial data is empty (no mockups)
          resolve([]);
        }
      }, 800); // Simulate network latency
    });
  },

  async saveDocuments(docs: DocItem[]): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        localStorage.setItem('gcs_mock_documents', JSON.stringify(docs));
        console.log(`[GCS] Successfully uploaded documents.json to gs://${GCS_BUCKET_NAME}/`);
        resolve();
      }, 1200); // Simulate upload time
    });
  },

  async getFaqs(): Promise<FAQItem[]> {
    return new Promise((resolve) => {
      setTimeout(() => {
        console.log(`[GCS] Downloading faqs.json from gs://${GCS_BUCKET_NAME}/...`);
        const data = localStorage.getItem('gcs_mock_faqs');
        if (data) {
          const faqs = JSON.parse(data).filter((f: any) => f.id !== '1' && f.question !== 'การต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมง?');
          resolve(faqs);
        } else {
          // Default initial data is empty (no mockups)
          resolve([]);
        }
      }, 800);
    });
  },

  async saveFaqs(faqs: FAQItem[]): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        localStorage.setItem('gcs_mock_faqs', JSON.stringify(faqs));
        console.log(`[GCS] Successfully uploaded faqs.json to gs://${GCS_BUCKET_NAME}/`);
        resolve();
      }, 1200);
    });
  },

  // --- Real Chat Sessions Storage ---
  async getChatSessions(): Promise<ChatSession[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem('iptc_chat_sessions');
      if (data) {
        resolve(JSON.parse(data));
      } else {
        resolve([]);
      }
    });
  },

  async saveChatSessions(sessions: ChatSession[]): Promise<void> {
    return new Promise((resolve) => {
      localStorage.setItem('iptc_chat_sessions', JSON.stringify(sessions));
      resolve();
    });
  },

  async deleteChatSession(id: string): Promise<void> {
    const sessions = await this.getChatSessions();
    const filtered = sessions.filter(s => s.id !== id);
    await this.saveChatSessions(filtered);
  },

  // --- Real Unanswered Questions Storage ---
  async getUnansweredQuestions(): Promise<UnansweredQuestion[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem('iptc_unanswered_questions');
      if (data) {
        resolve(JSON.parse(data));
      } else {
        resolve([]);
      }
    });
  },

  async saveUnansweredQuestion(q: UnansweredQuestion): Promise<void> {
    const questions = await this.getUnansweredQuestions();
    // Check if the question already exists in this session to avoid duplicates
    const exists = questions.some(item => item.question === q.question && item.sessionId === q.sessionId);
    if (!exists) {
      questions.unshift(q); // Newest first
      localStorage.setItem('iptc_unanswered_questions', JSON.stringify(questions));
    }
  },

  async clearUnansweredQuestions(): Promise<void> {
    localStorage.setItem('iptc_unanswered_questions', JSON.stringify([]));
  }
};

