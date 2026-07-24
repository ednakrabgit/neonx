# Software Requirements Specification (SRS)
**โครงการ:** ระบบผู้ช่วย AI ศูนย์ฝึกอบรมและพัฒนานักประกันภัย (IPTC AI Assistant Platform)
**เวอร์ชัน:** 1.0
**จัดทำโดย:** System Analyst & AI Engineer (ประสบการณ์ 30 ปี)

---

## 1. บทนำ (Introduction)
### 1.1 วัตถุประสงค์ (Purpose)
เอกสารฉบับนี้จัดทำขึ้นเพื่อกำหนดข้อกำหนดทางซอฟต์แวร์ (Software Requirements) สำหรับการพัฒนาระบบ Web Application "ผู้ช่วย AI ศูนย์ฝึกอบรมและพัฒนานักประกันภัย" ของ บมจ.วิริยะประกันภัย โดยระบบจะทำหน้าที่เป็นส่วนติดต่อผู้ใช้งาน (Frontend) ที่เชื่อมต่อกับ Google Agent Platform Studio (Vertex AI) เพื่อให้บริการถาม-ตอบอัตโนมัติ และมีระบบจัดการหลังบ้าน (Admin Portal) สำหรับจัดการฐานความรู้ (Knowledge Base)

### 1.2 ขอบเขตของระบบ (Scope)
ระบบประกอบด้วย 2 ส่วนหลัก:
1. **User Interface (Chat Assistant):** หน้าต่างสนทนาสำหรับตัวแทน/นายหน้า เพื่อสอบถามข้อมูล
2. **Admin Portal:** ระบบจัดการหลังบ้าน ประกอบด้วย 5 โมดูลย่อย ได้แก่ จัดการ FAQ, คลังเอกสาร (RAG), ฐานข้อมูลเว็บไซต์, รายงานคำถามที่ตอบไม่ได้ และการตั้งค่าระบบ

---

## 2. สถาปัตยกรรมระบบ (System Architecture)
เพื่อให้สามารถนำไป Deploy บน **Google Cloud Storage (GCS)** ได้ตามความต้องการ สถาปัตยกรรมจะถูกออกแบบเป็น **Serverless Single Page Application (SPA)**
*   **Frontend:** React 18 (TypeScript), Tailwind CSS (สำหรับการออกแบบ UX/UI ให้ตรงตามแบบ 100%)
*   **Hosting:** Google Cloud Storage (Static Website Hosting) + Cloud CDN
*   **AI Engine:** Google Agent Platform Studio (Vertex AI Agent Builder) / Gemini API
*   **Backend/Database (Future Phase):** Firebase Firestore (สำหรับเก็บ FAQ, Logs) และ Cloud Functions (สำหรับจัดการ API Keys และ File Uploads อย่างปลอดภัย) *หมายเหตุ: ในเวอร์ชันนี้ Frontend จะจำลอง UI ตามแบบทั้งหมด*

---

## 3. ข้อกำหนดทางฟังก์ชัน (Functional Requirements)

### 3.1 โมดูลถามตอบด้วย AI (Chat Assistant)
*   **UI:** หน้าต่างแชทแสดงข้อความต้อนรับอัตโนมัติ มีช่องพิมพ์ข้อความพร้อม Placeholder ตามที่กำหนด
*   **Logic:** เชื่อมต่อกับ Gemini API / Agent Platform ส่ง Prompt Package (System Instruction) ที่กำหนดไว้ เพื่อควบคุมพฤติกรรม (Persona), ลำดับความสำคัญของข้อมูล, และ Guardrails
*   **Fallback:** หาก AI ตอบไม่ได้ จะต้องแสดงข้อความ Fallback ที่กำหนด และเรียกใช้ Function `log_unanswered_question`

### 3.2 โมดูลคำถามที่พบบ่อย (FAQ)
*   **UI:** แถบค้นหา, Dropdown เลือกหมวดหมู่, ปุ่มสร้าง FAQ ใหม่, และพื้นที่แสดงรายการ (หรือ Empty State)
*   **Logic:** ระบบ CRUD สำหรับจัดการคำถาม-คำตอบพื้นฐาน เพื่อนำไปเป็น Data Store ลำดับที่ 1

### 3.3 โมดูลคลังเอกสาร & สื่อการอบรม (Document Library / RAG)
*   **UI:** แบ่งหน้าจอเป็น 2 ส่วน ซ้ายคือโครงสร้างโฟลเดอร์ ขวาคือพื้นที่แสดงผล/อัปโหลด
*   **Upload Modal:** รองรับการนำเข้าข้อมูล 8 รูปแบบ (Local, Google Drive, GCS, OneDrive, SharePoint, API, RSS, Google News)
*   **Logic:** ฟอร์มสำหรับระบุชื่อ, หมวดหมู่, เนื้อหา (Text), และ Tags เพื่อส่งข้อมูลเข้าสู่ Vertex AI Search Data Store

### 3.4 โมดูลฐานข้อมูลเว็บไซต์ (Website Sources)
*   **UI:** ฟอร์มเพิ่ม URL และ Tags, แสดงผลรายการเว็บไซต์ที่ดึงข้อมูลมาแล้วในรูปแบบ Card (เช่น viriyah.co.th, oic.or.th) พร้อมสถานะการดึงข้อมูลล่าสุด

### 3.5 โมดูลรายงานคำถามที่ AI ตอบไม่ได้ (Unanswered Questions)
*   **UI:** Dashboard แสดงตัวเลขสถิติ 4 หมวดหมู่ (ใบอนุญาต, ค่าธรรมเนียม, เอกสาร, อื่นๆ) และตารางแสดงรายละเอียดคำถาม
*   **Logic:** ดึงข้อมูลจาก Database ที่ถูกบันทึกผ่าน Function Calling ของ AI

### 3.6 โมดูลจัดการแชท (Admin Settings)
*   **UI:** ฟอร์มตั้งค่าระยะเวลาจัดเก็บแชท, จัดการ API Keys (หลัก, สำรอง 1, สำรอง 2), ตั้งค่า Microsoft API, เปลี่ยนรหัสผ่าน, และปุ่ม Export Excel

---

## 4. ข้อกำหนดด้าน UX/UI (ตามแบบ 100%)
*   **Color Palette:**
    *   Primary Blue: `#012b70` (Header)
    *   Active Blue: `#003399` (Active Tabs, Buttons)
    *   Background: `#F3F4F6` (Light Gray)
    *   Accent Yellow: `#FFCC00` (Admin Badge, Icons)
*   **Typography:** ฟอนต์ตระกูล Sans-serif ที่อ่านง่าย (เช่น Prompt หรือ Sarabun)
*   **Layout:** Card-based design, ขอบมน (Rounded corners), มีเงา (Drop shadow) เล็กน้อยเพื่อมิติ

---
*ในฐานะ SA และ Dev ผมได้เตรียม Source Code ฉบับสมบูรณ์ (React + Tailwind) ที่จำลอง UX/UI ตามภาพของคุณแบบ 100% ไว้ในไฟล์แนบแล้ว คุณสามารถนำไปรันและ Deploy บน GCS ได้ทันที*
