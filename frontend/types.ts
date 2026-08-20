export enum TabType {
  CHAT = 'CHAT',
  FAQ = 'FAQ',
  DOCS = 'DOCS',
  WEB = 'WEB',
  WEEKLY_REPORT = 'WEEKLY_REPORT',
  UNANSWERED = 'UNANSWERED',
  REPORT = 'REPORT',
  ADMIN = 'ADMIN'
}


export interface Attachment {
  type: string; // 'image' | 'file' or mime type
  dataUrl: string;
  name: string;
  size?: number;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  category?: string;
  matchedDocs?: number;
  suggestions?: string[];
  originalQuestion?: string;
  attachment?: Attachment;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string;
  youtubeUrl?: string;
  videoUrl?: string;
}

export interface DocItem {
  id: string;
  title: string;
  category: string;
  content: string;
  tags: string;
  source: string;
  date: string;
  youtubeUrl?: string;
  videoUrl?: string;
  downloadUrl?: string;
  fileName?: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  time: string;
  attachment?: Attachment;
}

export interface ChatSession {
  id: string;
  date: string;
  title: string;
  messages: ChatMessage[];
  adminMode?: boolean;
}

export interface UnansweredQuestion {
  id: string;
  date: string;
  question: string;
  category: string;
  sessionId: string;
}

export interface WeeklyActionItem {
  id: string;
  title: string;
  category: 'knowledge' | 'prompt' | 'technical' | 'policy';
  status: 'pending' | 'in_progress' | 'completed';
  assignedTo?: string;
  week: string;
}

