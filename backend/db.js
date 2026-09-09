import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, 'iptc_analytics.db');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode for high concurrency
try {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
} catch (e) {}

// Initialize Schema
export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT 'anonymous',
      channel TEXT DEFAULT 'web', -- 'web', 'desktop', 'line'
      title TEXT,
      total_messages INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active', -- 'active', 'closed'
      satisfaction_score INTEGER, -- 1 to 5
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      sender_role TEXT, -- 'user', 'assistant', 'system'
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
      status TEXT DEFAULT 'pending', -- 'pending', 'resolved', 'ignored'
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
}

function seedInitialData() {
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

  const checkFaqs = db.prepare('SELECT COUNT(*) as count FROM faqs').get();
  if (checkFaqs.count === 0) {
    const insertFaq = db.prepare(`
      INSERT OR REPLACE INTO faqs (id, category, question, answer, tags, view_count)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertFaq.run(
      'faq-201',
      'ข้อมูล คปภ',
      'ค่าธรรมเนียมต่อใบอนุญาตเท่าไหร่',
      'บุคคลธรรมดา: ครั้งที่ 1-2 (1 ปี) 200 บาท, ครั้งที่ 3 เป็นต้นไป (5 ปี) 800 บาท. นิติบุคคล: 1 ปี 5,000 บาท, 5 ปี 20,000 บาท',
      'ค่าธรรมเนียม, ต่ออายุ, ใบอนุญาต',
      128
    );

    insertFaq.run(
      'faq-202',
      'การอบรม CPD',
      'การต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมง',
      'การต่ออายุครั้งที่ 4 เป็นต้นไป (ใบอนุญาตอายุ 5 ปี) จะต้องผ่านการอบรมหลักสูตร CPD รวมทั้งสิ้น 50 ชั่วโมงค่ะ',
      'ต่ออายุ, ครั้งที่ 4, 50 ชั่วโมง, CPD',
      95
    );
  }

  const checkUnans = db.prepare('SELECT COUNT(*) as count FROM unanswered_questions').get();
  if (checkUnans.count === 0) {
    const insertUnans = db.prepare(`
      INSERT OR REPLACE INTO unanswered_questions (id, session_id, question_text, category, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertUnans.run('unans-101', 'SESSION-108', 'มีศูนย์สอบ คปภ. สัญจร ต่างจังหวัด ที่เปิดสอบในเดือนนี้จังหวัดใดบ้าง', 'ใบอนุญาต / การอบรม', 'pending', '2026-07-22 10:15:00');
    insertUnans.run('unans-102', 'SESSION-112', 'ชำระค่าธรรมเนียมต่ออายุใบอนุญาตผ่านสแกน QR Code พร้อมเพย์ได้หรือไม่', 'ค่าธรรมเนียม / การชำระเงิน', 'pending', '2026-07-22 11:30:00');
    insertUnans.run('unans-103', 'SESSION-119', 'กรณีใบอนุญาตขาดอายุเกิน 1 ปี ต้องสอบใหม่หรือเข้าอบรมอย่างเดียว', 'ระเบียบ คปภ.', 'resolved', '2026-08-05 14:20:00');
    insertUnans.run('unans-104', 'SESSION-125', 'ขอหนังสือรับรองผลการอบรม CPD ย้อนหลังได้จากช่องทางใด', 'การอบรม CPD', 'pending', '2026-08-18 09:45:00');
  }

  const checkSessions = db.prepare('SELECT COUNT(*) as count FROM chat_sessions').get();
  if (checkSessions.count === 0) {
    const insertSession = db.prepare(`
      INSERT INTO chat_sessions (id, user_id, channel, title, total_messages, status, satisfaction_score, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertMsg = db.prepare(`
      INSERT INTO chat_messages (session_id, sender_role, message_text, token_count, channel, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertSession.run('sess-001', 'user-thai-1', 'web', 'สอบถามค่าธรรมเนียมต่ออายุใบอนุญาต', 2, 'closed', 5, '2026-09-01 09:12:00');
    insertMsg.run('sess-001', 'user', 'ค่าธรรมเนียมต่อใบอนุญาตตัวแทนประกันวินาศภัยเท่าไหร่ครับ', 18, 'web', '2026-09-01 09:12:05');
    insertMsg.run('sess-001', 'assistant', 'สำหรับบุคคลธรรมดา ครั้งที่ 1-2 (1 ปี) ค่าธรรมเนียม 200 บาท และครั้งที่ 3 เป็นต้นไป (5 ปี) 800 บาทครับ', 42, 'web', '2026-09-01 09:12:10');

    insertSession.run('sess-002', 'user-line-88', 'line', 'สอบถามเรื่องการอบรม CPD 50 ชั่วโมง', 2, 'closed', 5, '2026-09-02 11:05:00');
    insertMsg.run('sess-002', 'user', 'ต่ออายุใบอนุญาตครั้งที่ 4 ต้องอบรมกี่ชั่วโมงคะ', 14, 'line', '2026-09-02 11:05:02');
    insertMsg.run('sess-002', 'assistant', 'การต่ออายุใบอนุญาตครั้งที่ 4 เป็นต้นไป จะต้องผ่านการอบรมหลักสูตร CPD รวม 50 ชั่วโมงค่ะ', 38, 'line', '2026-09-02 11:05:08');
  }
}

export function logInteraction({ sessionId, role, text, channel = 'web', tokenCount = 0 }) {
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
