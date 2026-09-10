import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, 'iptc_analytics.db');
let db = null;

// Initialize Schema safely without crashing older Node.js runtimes
export async function initDatabase() {
  try {
    const sqliteModule = await import('node:sqlite').catch(() => null);
    if (!sqliteModule || !sqliteModule.DatabaseSync) {
      console.log('[SQLite] Native DatabaseSync not available on this Node runtime. Operating in stateless mode.');
      return;
    }

    db = new sqliteModule.DatabaseSync(DB_PATH);

    // Enable WAL mode for high concurrency
    try {
      db.exec('PRAGMA journal_mode = WAL;');
      db.exec('PRAGMA synchronous = NORMAL;');
    } catch (e) {}

    db.exec(`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'anonymous',
        channel TEXT DEFAULT 'web',
        title TEXT,
        total_messages INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active',
        satisfaction_score INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT,
        sender_role TEXT,
        message_text TEXT,
        token_count INTEGER DEFAULT 0,
        channel TEXT DEFAULT 'web',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(session_id) REFERENCES chat_sessions(id)
      );

      CREATE TABLE IF NOT EXISTS unanswered_questions (
        id TEXT PRIMARY KEY,
        session_id TEXT,
        question_text TEXT NOT NULL,
        category TEXT DEFAULT 'ทั่วไป',
        status TEXT DEFAULT 'pending',
        suggested_answer TEXT,
        resolved_by TEXT,
        resolved_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS faqs (
        id TEXT PRIMARY KEY,
        category TEXT,
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        tags TEXT,
        view_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT,
        tags TEXT,
        more_info_url TEXT,
        content TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS line_interactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        line_user_id TEXT,
        user_message TEXT NOT NULL,
        ai_reply TEXT,
        response_time_ms INTEGER,
        status TEXT DEFAULT 'success',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS daily_metrics (
        date TEXT PRIMARY KEY,
        total_conversations INTEGER DEFAULT 0,
        total_messages INTEGER DEFAULT 0,
        unanswered_count INTEGER DEFAULT 0,
        line_messages_count INTEGER DEFAULT 0,
        avg_satisfaction REAL DEFAULT 5.0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    seedInitialData();
    console.log('[SQLite] IPTC Analytics database initialized successfully');
  } catch (err) {
    console.warn('[SQLite] SQLite initialization notice:', err.message);
  }
}

function seedInitialData() {
  if (!db) return;
  try {
    const checkDocs = db.prepare('SELECT COUNT(*) as count FROM documents').get();
    if (checkDocs.count === 0) {
      const insertDoc = db.prepare(`
        INSERT OR REPLACE INTO documents (id, title, category, tags, more_info_url, content)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      insertDoc.run(
        'doc-101',
        'ประกาศ คปภ. เรื่อง กำหนดหลักสูตร อบรม และอัตราค่าธรรมเนียมใบอนุญาตประกันวินาศภัย',
        'ระเบียบ คปภ.',
        'ค่าธรรมเนียม, ต่ออายุ, ใบอนุญาต, คปภ, 200 บาท, 800 บาท, CPD',
        'https://www.oic.or.th',
        'คู่มือระเบียบและข้อบังคับ สำนักงาน คปภ. เกี่ยวกับการขอรับและต่ออายุใบอนุญาตตัวแทน/นายหน้าประกันวินาศภัย พ.ศ. 2564'
      );

      insertDoc.run(
        'doc-102',
        'คู่มือเตรียมสอบใบอนุญาตตัวแทนประกันวินาศภัย (หมวดจรรยาบรรณและหลักการประกันภัย)',
        'คู่มือการสอบ',
        'สอบ, ใบอนุญาต, คปภ, เกณฑ์ผ่าน, จรรยาบรรณ, 70%, 60%',
        'https://www.oic.or.th',
        'หลักเกณฑ์และเนื้อหาการสอบขอรับใบอนุญาตตัวแทนและนายหน้าประกันวินาศภัย สำนักงาน คปภ.'
      );
    }
  } catch (e) {}
}

export function logInteraction({ sessionId, role, text, channel = 'web', tokenCount = 0 }) {
  if (!db) return;
  try {
    if (sessionId) {
      const sessionExists = db.prepare('SELECT id FROM chat_sessions WHERE id = ?').get(sessionId);
      if (!sessionExists) {
        db.prepare('INSERT INTO chat_sessions (id, channel, title, total_messages) VALUES (?, ?, ?, 1)')
          .run(sessionId, channel, text ? text.substring(0, 40) : 'การสนทนาใหม่');
      } else {
        db.prepare('UPDATE chat_sessions SET total_messages = total_messages + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run(sessionId);
      }
    }

    db.prepare(`
      INSERT INTO chat_messages (session_id, sender_role, message_text, token_count, channel)
      VALUES (?, ?, ?, ?, ?)
    `).run(sessionId || 'anonymous', role, text, tokenCount, channel);
  } catch (e) {
    console.error('[SQLite] Error logging chat interaction:', e);
  }
}

export function logUnansweredQuestion({ id, sessionId, question, category = 'ทั่วไป' }) {
  if (!db) return;
  try {
    const unansId = id || `unans-${Date.now()}`;
    db.prepare(`
      INSERT OR REPLACE INTO unanswered_questions (id, session_id, question_text, category, status)
      VALUES (?, ?, ?, ?, 'pending')
    `).run(unansId, sessionId || 'anonymous', question, category);
  } catch (e) {
    console.error('[SQLite] Error logging unanswered question:', e);
  }
}

export function logLineMessage({ lineUserId, userMessage, aiReply, responseTimeMs = 0 }) {
  if (!db) return;
  try {
    db.prepare(`
      INSERT INTO line_interactions (line_user_id, user_message, ai_reply, response_time_ms)
      VALUES (?, ?, ?, ?)
    `).run(lineUserId || 'unknown', userMessage, aiReply, responseTimeMs);
  } catch (e) {
    console.error('[SQLite] Error logging LINE interaction:', e);
  }
}

export { db, DB_PATH };
