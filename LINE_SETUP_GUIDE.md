# คู่มือการเชื่อมต่อ LINE Official Account (LINE OA) กับระบบ IPTC AI Assistant

คู่มือนี้จะแนะนำขั้นตอนการนำ **LINE Official Account** ของท่านมาเชื่อมต่อกับระบบ **IPTC AI Assistant (ศูนย์ฝึกอบรมและพัฒนานักประกันภัย วิริยะประกันภัย)** เพื่อให้ AI ตอบคำถามตัวแทน/นายหน้าประกันภัยได้ตลอด 24 ชั่วโมง โดยอ้างอิงข้อมูลจากคลังเอกสารและคำถามที่พบบ่อย (FAQ) ในระบบ

---

## 📋 สรุปขั้นตอนทั้งหมด

```
1. สร้าง LINE Official Account (หากยังไม่มี)
   └── https://manager.line.biz
2. เปิดใช้งาน Messaging API บน LINE Developers Console
   └── https://developers.line.biz/console/
3. คัดลอก Channel Secret & Channel Access Token
4. นำ Webhook URL ของระบบไปกรอกใน LINE Developers Console
5. ปิดบอท Auto-reply เดิมของ LINE OA (เพื่อไม่ให้ตอบซ้ำซ้อน)
6. บันทึกข้อมูลและทดสอบในหน้า Admin Settings
```

---

## 🛠️ ขั้นตอนที่ 1: สร้าง LINE Official Account

1. เข้าสู่เว็บไซต์ [LINE Official Account Manager](https://manager.line.biz)
2. เข้าสู่ระบบด้วย LINE บัญชีส่วนตัว หรือ Business Account
3. กดปุ่ม **"สร้างบัญชีทางการ" (Create Account)**
4. กรอกข้อมูลชื่อบัญชี (เช่น *ศูนย์ฝึกอบรมและพัฒนานักประกันภัย วิริยะประกันภัย*), อีเมล, และเลือกหมวดหมู่ธุรกิจ

---

## 🛠️ ขั้นตอนที่ 2: เปิดใช้งาน LINE Developers & Messaging API

1. เข้าสู่เว็บไซต์ [LINE Developers Console](https://developers.line.biz/console/)
2. เข้าสู่ระบบด้วยบัญชี LINE เดียวกัน
3. หากเข้าใช้งานครั้งแรก ให้กดยอมรับและสร้าง **Developer Profile**
4. ในหน้า Console ให้เลือก **Create a new provider** (เช่น ตั้งชื่อว่า *Viriyah Insurance*)
5. ใน Provider ที่สร้างขึ้น ให้กด **Create a Messaging API channel**:
   - **Channel type**: Messaging API
   - **Channel name**: ชื่อเดียวกับ LINE OA
   - **Channel description**: รายละเอียด เช่น *AI Chatbot ศูนย์ฝึกอบรม*
   - **Category / Subcategory**: เลือกหมวดหมู่ที่ตรงกัน
   - ติ๊กยอมรับเงื่อนไขและกด **Create**

---

## 🛠️ ขั้นตอนที่ 3: รับ Channel Secret และ Channel Access Token

### 3.1 รับ Channel Secret:
1. ในหน้า Channel ที่สร้างขึ้น ให้คลิกที่แท็บ **"Basic settings"**
2. เลื่อนลงมาที่หัวข้อ **Channel secret**
3. คัดลอกค่า Channel Secret เก็บไว้

### 3.2 รับ Channel Access Token:
1. คลิกที่แท็บ **"Messaging API"**
2. เลื่อนลงมาที่หัวข้อย่อย **Channel access token (long-lived)** ด้านล่างสุด
3. กดปุ่ม **"Issue"**
4. คัดลอกค่า Token ยาวๆ ที่ปรากฏขึ้นมาเก็บไว้

---

## 🛠️ ขั้นตอนที่ 4: ตั้งค่า Webhook URL

1. ในแท็บ **"Messaging API"** บน LINE Developers Console
2. เลื่อนมาที่หัวข้อ **Webhook settings**
3. ที่ช่อง **Webhook URL** ให้กด **Edit** แล้วใส่ URL ของระบบ:
   ```text
   https://<โดเมนระบบของคุณ>/api/line/webhook
   ```
   *(หมายเหตุ: สามารถกดปุ่ม "คัดลอก" Webhook URL ได้จากหน้าต่างตั้งค่าใน Admin Settings ของระบบ)*
4. กดปุ่ม **Update**
5. เปิดสวิตช์ **"Use webhook"** ให้เป็น **On (สีเขียว)**
6. กดปุ่ม **Verify** เพื่อตรวจสอบว่าระบบตอบกลับ Success (HTTP 200)

---

## 🛠️ ขั้นตอนที่ 5: ปิดข้อความตอบกลับอัตโนมัติของ LINE เพื่อให้ AI ตอบอย่างเดียว

เพื่อให้ข้อความไม่ซ้ำซ้อนกับระบบตอบกลับอัตโนมัติเดิมของ LINE:
1. เข้าไปที่ [LINE Official Account Manager](https://manager.line.biz)
2. เลือกบัญชี LINE OA ของท่าน
3. ไปที่เมนู **ตั้งค่า (Settings)** มุมขวาบน > **การตั้งค่าการตอบกลับ (Response settings)**
4. ตั้งค่าดังนี้:
   - **โหมดการตอบกลับ (Response mode)**: เลือก **แชท (Chat)** หรือ **บอท (Bot)**
   - **ข้อความตอบกลับอัตโนมัติ (Auto-response messages)**: เลือก **ปิด (Disabled)**
   - **Webhook**: เลือก **เปิด (Enabled)**

---

## 🛠️ ขั้นตอนที่ 6: นำ Token มาบันทึกในระบบ IPTC AI Assistant

1. เข้าสู่หน้าเว็บ **Admin Settings** ของระบบ IPTC AI Assistant
2. คลิกที่การ์ด **"LINE Official Account"** ในเมนูด้านซ้าย แล้วกดปุ่ม **"ตั้งค่า & ดู Webhook URL"**
3. นำค่าที่คัดลอกมาใส่ในช่อง:
   - **Channel Secret**
   - **Channel Access Token**
4. กดปุ่ม **"บันทึกการตั้งค่า LINE OA"**
5. สามารถพิมพ์ข้อความทดสอบในกล่อง **"ทดสอบการตอบคำถามของ AI บน LINE (Live Sandbox)"** เพื่อตรวจสอบความถูกต้องของคำตอบ
6. ทดลองใช้มือถือสแกน QR Code ของ LINE OA แล้วพิมพ์คำถาม เช่น:
   - *"ใบอนุญาตตัวแทนหมดอายุ 2 ปี ต้องสอบใหม่ไหม"*
   - *"หลักสูตรขอรับใบอนุญาตนายหน้าต้องอบรมกี่ชั่วโมง"*

---

## 💡 คำแนะนำเพิ่มเติม

- **การอัปเดตข้อมูล:** เมื่อมีการเพิ่ม/แก้ไขเอกสารใน **คลังเอกสาร (Document Library)** หรือ **คำถามที่พบบ่อย (FAQ)** บนเว็บ AI ใน LINE OA จะใช้ข้อมูลใหม่ตอบทันทีโดยไม่ต้องตั้งค่าใหม่
- **ความปลอดภัย:** ระบบใช้การตรวจสอบ Signature แบบ HMAC-SHA256 ทุกครั้งที่ได้รับข้อความจาก LINE เพื่อป้องกันการปลอมแปลง Request
