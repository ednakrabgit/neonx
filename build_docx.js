import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal ZIP generator in pure Node.js
class SimpleZip {
  constructor() {
    this.files = [];
  }

  addFile(name, content) {
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const deflated = zlib.deflateRawSync(buffer);
    const crc = this.crc32(buffer);
    this.files.push({
      name,
      buffer,
      deflated,
      crc,
      uncompressedSize: buffer.length,
      compressedSize: deflated.length
    });
  }

  crc32(buf) {
    let crc = 0 ^ (-1);
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ SimpleZip.crcTable[(crc ^ buf[i]) & 0xFF];
    }
    return (crc ^ (-1)) >>> 0;
  }

  build() {
    const localHeaders = [];
    const centralHeaders = [];
    let offset = 0;

    for (const file of this.files) {
      const nameBuf = Buffer.from(file.name, 'utf8');
      
      // Local file header (30 bytes + name)
      const local = Buffer.alloc(30 + nameBuf.length);
      local.writeUInt32LE(0x04034b50, 0); // signature
      local.writeUInt16LE(20, 4);         // version needed
      local.writeUInt16LE(0, 6);          // flags
      local.writeUInt16LE(8, 8);          // compression (8 = deflate)
      local.writeUInt16LE(0, 10);         // time
      local.writeUInt16LE(0, 12);         // date
      local.writeUInt32LE(file.crc, 14);  // crc32
      local.writeUInt32LE(file.compressedSize, 18);   // comp size
      local.writeUInt32LE(file.uncompressedSize, 22); // uncomp size
      local.writeUInt16LE(nameBuf.length, 26);        // name length
      local.writeUInt16LE(0, 28);                     // extra length
      nameBuf.copy(local, 30);

      const localOffset = offset;
      localHeaders.push(local, file.deflated);
      offset += local.length + file.deflated.length;

      // Central directory header (46 bytes + name)
      const central = Buffer.alloc(46 + nameBuf.length);
      central.writeUInt32LE(0x02014b50, 0); // signature
      central.writeUInt16LE(20, 4);         // version made by
      central.writeUInt16LE(20, 6);         // version needed
      central.writeUInt16LE(0, 8);          // flags
      central.writeUInt16LE(8, 10);         // compression
      central.writeUInt16LE(0, 12);         // time
      central.writeUInt16LE(0, 14);         // date
      central.writeUInt32LE(file.crc, 16);  // crc32
      central.writeUInt32LE(file.compressedSize, 20);
      central.writeUInt32LE(file.uncompressedSize, 24);
      central.writeUInt16LE(nameBuf.length, 28);
      central.writeUInt16LE(0, 30);         // extra len
      central.writeUInt16LE(0, 32);         // comment len
      central.writeUInt16LE(0, 34);         // disk start
      central.writeUInt16LE(0, 36);         // internal attr
      central.writeUInt32LE(0, 38);         // external attr
      central.writeUInt32LE(localOffset, 42); // offset
      nameBuf.copy(central, 46);

      centralHeaders.push(central);
    }

    const centralStart = offset;
    let centralSize = 0;
    for (const c of centralHeaders) centralSize += c.length;

    // End of central directory (22 bytes)
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4); // disk number
    eocd.writeUInt16LE(0, 6); // start disk
    eocd.writeUInt16LE(this.files.length, 8);  // entries on disk
    eocd.writeUInt16LE(this.files.length, 10); // total entries
    eocd.writeUInt32LE(centralSize, 12);       // size of central dir
    eocd.writeUInt32LE(centralStart, 16);      // offset of central dir
    eocd.writeUInt16LE(0, 20);                 // comment len

    return Buffer.concat([...localHeaders, ...centralHeaders, eocd]);
  }
}

SimpleZip.crcTable = (() => {
  let table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
    }
    table[i] = c;
  }
  return table;
})();

// OpenXML DOCX template parts
const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const documentRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
        <w:sz w:val="32"/>
        <w:szCs w:val="32"/>
        <w:color w:val="222222"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

function escapeXml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function p(text, { bold = false, size = 32, color = "222222", align = "left", spaceAfter = 120 } = {}) {
  const jc = align === 'center' ? '<w:jc w:val="center"/>' : (align === 'right' ? '<w:jc w:val="right"/>' : '');
  const boldTag = bold ? '<w:b/><w:bCs/>' : '';
  return `
    <w:p>
      <w:pPr>
        ${jc}
        <w:spacing w:after="${spaceAfter}" w:line="276" w:lineRule="auto"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
          ${boldTag}
          <w:color w:val="${color}"/>
          <w:sz w:val="${size}"/>
          <w:szCs w:val="${size}"/>
        </w:rPr>
        <w:t>${escapeXml(text)}</w:t>
      </w:r>
    </w:p>`;
}

function h1(text) {
  return p(text, { bold: true, size: 44, color: "003399", spaceAfter: 160 });
}

function h2(text) {
  return p(text, { bold: true, size: 36, color: "003399", spaceAfter: 140 });
}

function h3(text, color = "0055aa") {
  return p(text, { bold: true, size: 32, color, spaceAfter: 100 });
}

function bullet(text, boldPrefix = '') {
  return `
    <w:p>
      <w:pPr>
        <w:ind w:left="400"/>
        <w:spacing w:after="80" w:line="260" w:lineRule="auto"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
          <w:color w:val="003399"/>
          <w:sz w:val="32"/>
          <w:szCs w:val="32"/>
        </w:rPr>
        <w:t>• </w:t>
      </w:r>
      ${boldPrefix ? `
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
          <w:b/><w:bCs/>
          <w:color w:val="111111"/>
          <w:sz w:val="32"/>
          <w:szCs w:val="32"/>
        </w:rPr>
        <w:t>${escapeXml(boldPrefix)} </w:t>
      </w:r>` : ''}
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
          <w:color w:val="333333"/>
          <w:sz w:val="32"/>
          <w:szCs w:val="32"/>
        </w:rPr>
        <w:t>${escapeXml(text)}</w:t>
      </w:r>
    </w:p>`;
}

function tableRow(cells, isHeader = false) {
  const bg = isHeader ? '003399' : 'FFFFFF';
  const textColor = isHeader ? 'FFFFFF' : '222222';
  const bold = isHeader;

  return `
    <w:tr>
      ${cells.map(c => `
        <w:tc>
          <w:tcPr>
            <w:shd w:val="clear" w:color="auto" w:fill="${isHeader ? '003399' : (c.bg || 'FFFFFF')}"/>
            <w:tcBorders>
              <w:top w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/>
              <w:left w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/>
              <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/>
              <w:right w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/>
            </w:tcBorders>
            <w:tcMar>
              <w:top w:w="120" w:type="dxa"/>
              <w:left w:w="140" w:type="dxa"/>
              <w:bottom w:w="120" w:type="dxa"/>
              <w:right w:w="140" w:type="dxa"/>
            </w:tcMar>
          </w:tcPr>
          <w:p>
            <w:pPr>
              <w:jc w:val="${c.align || (isHeader ? 'center' : 'left')}"/>
              <w:spacing w:after="0" w:line="240" w:lineRule="auto"/>
            </w:pPr>
            <w:r>
              <w:rPr>
                <w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:cs="TH Sarabun New"/>
                ${bold ? '<w:b/><w:bCs/>' : ''}
                <w:color w:val="${c.color || textColor}"/>
                <w:sz w:val="28"/>
                <w:szCs w:val="28"/>
              </w:rPr>
              <w:t>${escapeXml(c.text)}</w:t>
            </w:r>
          </w:p>
        </w:tc>
      `).join('')}
    </w:tr>`;
}

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${p("ศูนย์ฝึกอบรมและพัฒนานักประกันภัย (IPTC) • บริษัท วิริยะประกันภัย จำกัด (มหาชน)", { bold: true, size: 28, color: "555555" })}
    ${h1("แผนข้อเสนอแนะการพัฒนาและต่อยอดระบบ Local AI Assistant")}
    ${p("ฉบับสมบูรณ์: ยกระดับสู่ Enterprise AI Training & Management Platform สำหรับผู้เรียน ตัวแทน วิทยากร และผู้บริหาร", { bold: true, size: 32, color: "0066cc", spaceAfter: 200 })}

    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="0" w:type="auto"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:color="003399"/>
          <w:bottom w:val="single" w:sz="6" w:color="003399"/>
          <w:left w:val="none"/>
          <w:right w:val="none"/>
          <w:insideH w:val="single" w:sz="4" w:color="E0E0E0"/>
          <w:insideV w:val="none"/>
        </w:tblBorders>
      </w:tblPr>
      ${tableRow([
        { text: "ผู้จัดทำ: ทีมพัฒนาระบบ AI Assistant" },
        { text: "วันที่จัดทำ: 20 สิงหาคม 2569" },
        { text: "เวอร์ชัน: 2.0 (Full DOCX)" },
        { text: "สถานะ: Production Ready" }
      ], false)}
    </w:tbl>

    ${h2("1. บทนำและเป้าหมายเชิงกลยุทธ์")}
    ${p("จากความสำเร็จในการพัฒนาระบบ IPTC AI Assistant Platform ในปัจจุบัน ที่สามารถเชื่อมต่อคลังข้อมูลความรู้ (RAG), การจัดเก็บเอกสารบน Google Cloud Storage (GCS), ระบบการจัดการคำถามที่พบบ่อย (FAQ), ระบบรายงานสรุป 2 มิติสำหรับผู้บริหารและปรับปรุงระบบ, ตลอดจนการเชื่อมต่อบริการผ่าน LINE Official Account")}
    ${p("เพื่อยกระดับศูนย์ฝึกอบรมฯ สู่การเป็น AI-Driven Insurance Training Center ชั้นนำ เอกสารฉบับนี้จึงสรุปข้อเสนอแนะการต่อยอดฟังก์ชันการทำงานอย่างละเอียด ครอบคลุมทั้งมุมผู้ใช้งาน (ตัวแทน/นายหน้า/ผู้เรียน) และมุมผู้ดูแลระบบ (วิทยากร/แอดมิน/ผู้บริหาร) ดังนี้:")}

    ${h2("2. ฟังก์ชันสำหรับผู้ใช้งาน: ตัวแทน, นายหน้า และผู้เข้าอบรม (User Capabilities)")}
    
    ${h3("USER 1: ระบบจำลองการสอบ คปภ. เสมือนจริง (AI Mock Exam & Quiz Engine)")}
    ${bullet("AI สุ่มสร้างข้อสอบปรนัย (4 ตัวเลือก) ตามสัดส่วนหมวดวิชาจริงของ คปภ. เช่น จรรยาบรรณวิชาชีพ, พ.ร.บ., กฎหมายประกันภัย, ประกันอัคคีภัย, และประกันเบ็ดเตล็ด", "การสุ่มข้อสอบตามเกณฑ์ คปภ.:")}
    ${bullet("จับเวลาเสมือนอยู่ในห้องสอบจริง พร้อมแจ้งเตือนเมื่อเวลาใกล้หมด", "ระบบจับเวลาเสมือนจริง (Exam Timer):")}
    ${bullet("เมื่อส่งคำตอบ AI จะตรวจข้อสอบและเฉลยเหตุผลอย่างละเอียดทันที พร้อมอ้างอิงเนื้อหาจากคู่มือ", "ตรวจและเฉลยทันที (Instant Explanations):")}
    ${bullet("วิเคราะห์จุดแข็ง-จุดอ่อนรายบุคคลออกมาเป็นกราฟเรดาร์ แนะนำเนื้อหาที่ผู้เรียนควรอ่านทบทวนเพิ่ม", "วิเคราะห์จุดอ่อนรายบุคคล (Competency Gap):")}

    ${h3("USER 2: ระบบจำลองสถานการณ์การขายและการบริการ (AI Role-Play Simulation)")}
    ${bullet("ผู้เรียนสามารถฝึกพูดคุยถาม-ตอบกับลูกค้าจำลอง (AI Persona) หลากหลายระดับความยาก (เช่น ลูกค้าเน้นราคาถูก, ลูกค้าจุกจิกเรื่องข้อยกเว้น, ลูกค้าที่ต้องการเคลมไม่มีคู่กรณี)", "จำลองบทสนทนากับลูกค้า (AI Customer Persona):")}
    ${bullet("AI ให้คะแนนและประเมินทักษะ 3 ด้าน: 1) ความถูกต้องตามเงื่อนไข 2) จรรยาบรรณและความสุภาพ 3) ทักษะการโน้มน้าวใจ พร้อมแนะนำรูปประโยคที่ควรใช้", "การประเมินทักษะและให้คะแนน (Coaching Feedback):")}

    ${h3("USER 3: ระบบมัลติมีเดียและเสียงสั่งการภาษาไทย (Thai Voice & Audio Learning)")}
    ${bullet("ตัวแทนกดไมค์สอบถามเงื่อนไขกรมธรรม์ด้วยเสียงพูด และ AI อ่านคำตอบภาษาไทยที่เป็นธรรมชาติ เหมาะสำหรับใช้งานขณะเดินทางหรือขับรถ", "ถาม-ตอบด้วยเสียงภาษาไทย (STT & TTS):")}
    ${bullet("แปลงเนื้อหาเอกสารวิชาชีพขนาดยาวให้ออกมาเป็นคลิปเสียงสรุปบทเรียน 3-5 นาที สะดวกต่อการเปิดฟังทบทวน", "บทเรียนเสียงสรุปย่อ (Mini Audio Podcast):")}

    ${h3("USER 4: สืบค้นและอ้างอิงเอกสารระดับหน้า (Precision Page Citation & In-line Viewer)")}
    ${bullet("ทุกคำตอบของ AI ระบุเลขหน้าและข้อความอ้างอิงในคู่มือ คปภ. เช่น [อ้างอิง: คู่มือตัวแทน หน้า 42 ย่อหน้า 2]", "การแสดงหลักฐานอ้างอิงแม่นยำ:")}
    ${bullet("คลิกป้ายอ้างอิงแล้วเปิดหน้าต่างแสดงเอกสาร PDF ต้นฉบับตรงหน้าที่อ้างอิงทันที สร้างความมั่นใจในความถูกต้อง", "In-line PDF Viewer:")}

    ${h3("USER 5: เครื่องมือช่วยงานขายตัวแทน (Agent Sales Copilot)")}
    ${bullet("สั่งเปรียบเทียบความคุ้มครอง เช่น 'เปรียบเทียบ ป.1 vs 2+ vs 3+' แล้ว AI สังเคราะห์เป็นตารางเปรียบเทียบเข้าใจง่าย", "สร้างตารางเปรียบเทียบความคุ้มครอง (Comparison Matrix):")}
    ${bullet("ระบุข้อมูลรถและงบประมาณ AI ช่วยร่างข้อความจุดเด่นความคุ้มครองพร้อมคัดลอกส่งให้ลูกค้าทาง LINE ได้ทันที", "ระบบร่างข้อความเสนอขาย (Sales Pitch Generator):")}

    ${h2("3. ฟังก์ชันสำหรับผู้ดูแลระบบ: วิทยากร, แอดมิน และผู้บริหาร (Admin Capabilities)")}

    ${h3("ADMIN 1: ระบบคลังข้อสอบและออกชุดข้อสอบอัตโนมัติ (AI Exam Builder & Bank Management)", "e65100")}
    ${bullet("วิทยากรอัปโหลดคู่มือหรือสไลด์การสอน AI สกัดเนื้อหาออกมาเป็นข้อสอบปรนัยพร้อมเฉลยให้อัตโนมัติในไม่กี่วินาที", "Auto-Generate Exam from Documents:")}
    ${bullet("กำหนดโครงสร้างชุดข้อสอบได้ตามต้องการ เช่น ออกข้อสอบ 50 ข้อ แบ่งสัดส่วนตามหมวดวิชาของ คปภ.", "Exam Paper Customizer:")}
    ${bullet("ส่งออกชุดข้อสอบพร้อมกระดาษคำตอบและเฉลยเป็นไฟล์ Word (.docx) หรือ PDF เพื่อจัดสอบในห้องเรียนได้ทันที", "Export to Word / PDF:")}

    ${h3("ADMIN 2: แดชบอร์ดวิเคราะห์ผลสัมฤทธิ์และจุดอ่อนผู้เรียน (Trainee Analytics & Heatmap)", "e65100")}
    ${bullet("แสดงแผนภาพความร้อนของหมวดวิชาและหัวข้อที่ผู้เข้าอบรมตอบผิดบ่อยที่สุด เพื่อให้วิทยากรปรับเน้นเนื้อหาในการสอนสด", "Learning Heatmap:")}
    ${bullet("เปรียบเทียบผลคะแนนเฉลี่ยแยกตามรุ่นการอบรม, ศูนย์ฝึกอบรมสาขา, หรือกลุ่มตัวแทนใหม่ vs มืออาชีพ", "Branch & Batch Benchmarking:")}
    ${bullet("ส่งออกรายงานสถิติผลการทดสอบรายบุคคลและรายกลุ่มเข้าสู่งานประเมินผลของฝ่ายทรัพยากรบุคคล", "Export Executive Excel Report:")}

    ${h3("ADMIN 3: ระบบช่วยตอบคำถามตกค้างและอนุมัติ FAQ ด้วย AI (1-Click Unanswered to FAQ)", "e65100")}
    ${bullet("สำหรับคำถามที่ AI ตอบไม่ได้ AI จะค้นหาข้อมูลเชิงลึกและร่างคำตอบที่ถูกต้องที่สุดเสนอให้แอดมินพิจารณา", "AI Suggested Resolution:")}
    ${bullet("แอดมินหรือวิทยากรตรวจสอบคำตอบ แก้ไขข้อความเล็กน้อย แล้วกดปุ่ม 'อนุมัติเข้าสู่ระบบ FAQ/คลังเอกสาร' ได้ทันที", "1-Click Publish to Knowledge Base:")}

    ${h3("ADMIN 4: ระบบตรวจสุขภาพคลังความรู้และความถูกต้อง (Knowledge Health & Conflict Audit)", "e65100")}
    ${bullet("ตรวจจับหัวข้อที่ตัวแทนถามเข้ามาบ่อยแต่ยังไม่มีเอกสารรองรับในระบบ เพื่อแจ้งเตือนให้ทีมฝึกอบรมจัดทำเนื้อหาเพิ่ม", "Knowledge Gap Detection:")}
    ${bullet("ตรวจสอบเอกสารที่มีเนื้อหาขัดแย้งกัน หรือเอกสารที่ไม่มีการปรับปรุงเกิน 1 ปี เพื่อป้องกันการให้ข้อมูลคลาดเคลื่อน", "Contradiction & Outdated Alert:")}

    ${h3("ADMIN 5: ระบบบรอดแคสต์และส่งเสริมการเรียนรู้ผ่าน LINE (Automated Learning Scheduler)", "e65100")}
    ${bullet("ตั้งเวลาส่งข้อสอบสั้นวันละ 1 ข้อ หรือเกร็ดความรู้สั้นๆ (Tip of the Day) ไปยัง LINE ของตัวแทนทุกเช้า", "Daily Quiz Push:")}
    ${bullet("ส่งข้อความแจ้งเตือนหรือเนื้อหาติวสอบเฉพาะกลุ่ม เช่น ส่งให้กลุ่มตัวแทนที่จะสอบรับใบอนุญาตสัปดาห์หน้า", "Targeted Broadcast:")}
    ${bullet("วิทยากรสามารถสลับเข้ามารับแชทสนทนากับตัวแทนผ่านระบบ Admin Portal ได้แบบ Real-time", "Takeover & Live Coaching:")}

    ${h3("ADMIN 6: ระบบควบคุมสิทธิ์และประวัติการเปลี่ยนแปลง (RBAC & Audit Trail)", "e65100")}
    ${bullet("กำหนดสิทธิ์ผู้ใช้งานแยกตามบทบาท: Super Admin, Instructor (วิทยากร), และ Executive (ผู้บริหาร)", "Role-Based Access Control (RBAC):")}
    ${bullet("บันทึกประวัติการเพิ่ม แก้ไข หรือลบเอกสาร ใครเป็นผู้ทำรายการ และทำเมื่อวันเวลาใดอย่างครบถ้วน", "Detailed Audit Logs:")}

    ${h2("4. แผนงานและการจัดลำดับความสำคัญ (Implementation Roadmap)")}
    
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="0" w:type="auto"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:color="003399"/>
          <w:bottom w:val="single" w:sz="6" w:color="003399"/>
          <w:left w:val="single" w:sz="4" w:color="CCCCCC"/>
          <w:right w:val="single" w:sz="4" w:color="CCCCCC"/>
          <w:insideH w:val="single" w:sz="4" w:color="E0E0E0"/>
          <w:insideV w:val="single" w:sz="4" w:color="E0E0E0"/>
        </w:tblBorders>
      </w:tblPr>
      ${tableRow([
        { text: "โมดูลฟังก์ชัน", align: "center" },
        { text: "กลุ่มเป้าหมาย", align: "center" },
        { text: "ประโยชน์ทางธุรกิจและการฝึกอบรม", align: "center" },
        { text: "ระยะเวลา", align: "center" },
        { text: "ความสำคัญ", align: "center" }
      ], true)}
      ${tableRow([
        { text: "1. AI Mock Exam & Quiz Engine" },
        { text: "ผู้เรียน / ตัวแทน" },
        { text: "เพิ่มอัตราการสอบผ่าน คปภ. ของตัวแทนใหม่ได้อย่างก้าวกระโดด" },
        { text: "เฟส 1 (2 สัปดาห์)", align: "center" },
        { text: "สูงมาก (P1)", align: "center", color: "D9534F" }
      ])}
      ${tableRow([
        { text: "2. AI Exam Builder (ออกข้อสอบ)" },
        { text: "วิทยากร / แอดมิน" },
        { text: "ลดเวลาการเตรียมข้อสอบของวิทยากรจากหลายวันเหลือไม่กี่นาที" },
        { text: "เฟส 1 (2 สัปดาห์)", align: "center" },
        { text: "สูงมาก (P1)", align: "center", color: "D9534F" }
      ])}
      ${tableRow([
        { text: "3. 1-Click Unanswered to FAQ" },
        { text: "วิทยากร / แอดมิน" },
        { text: "ปิดช่องว่างความรู้ในระบบได้อย่างรวดเร็ว ไม่ทิ้งคำถามตกค้าง" },
        { text: "เฟส 1 (1 สัปดาห์)", align: "center" },
        { text: "สูงมาก (P1)", align: "center", color: "D9534F" }
      ])}
      ${tableRow([
        { text: "4. Precise Page & In-line Viewer" },
        { text: "ตัวแทน / วิทยากร" },
        { text: "สร้างความน่าเชื่อถือ ตรวจสอบหลักฐานอ้างอิงจากต้นฉบับได้ทันที" },
        { text: "เฟส 2 (2 สัปดาห์)", align: "center" },
        { text: "ปานกลาง (P2)", align: "center", color: "F0AD4E" }
      ])}
      ${tableRow([
        { text: "5. Trainee Analytics Heatmap" },
        { text: "วิทยากร / ผู้บริหาร" },
        { text: "มองเห็นภาพรวมจุดอ่อนของผู้เรียนเพื่อวางแผนการสอนได้ตรงจุด" },
        { text: "เฟส 2 (2 สัปดาห์)", align: "center" },
        { text: "ปานกลาง (P2)", align: "center", color: "F0AD4E" }
      ])}
      ${tableRow([
        { text: "6. Thai Voice Interaction (STT/TTS)" },
        { text: "ตัวแทนภาคสนาม" },
        { text: "เพิ่มความสะดวกในการใช้งานขณะเดินทางหรือขับรถ" },
        { text: "เฟส 2 (3 สัปดาห์)", align: "center" },
        { text: "ปานกลาง (P2)", align: "center", color: "F0AD4E" }
      ])}
      ${tableRow([
        { text: "7. Automated LINE Daily Push" },
        { text: "ตัวแทน / นายหน้า" },
        { text: "กระตุ้นการเรียนรู้แบบ Micro-learning ทุกเช้าอย่างต่อเนื่อง" },
        { text: "เฟส 3 (2 สัปดาห์)", align: "center" },
        { text: "ระยะถัดไป (P3)", align: "center", color: "5CB85C" }
      ])}
      ${tableRow([
        { text: "8. AI Customer Role-Play Simulator" },
        { text: "ผู้เข้าอบรมเข้มข้น" },
        { text: "ฝึกทักษะการเจรจาและการปิดการขายในสถานการณ์เสมือนจริง" },
        { text: "เฟส 3 (3 สัปดาห์)", align: "center" },
        { text: "ระยะถัดไป (P3)", align: "center", color: "5CB85C" }
      ])}
    </w:tbl>

    ${h2("5. สรุปและข้อเสนอแนะ")}
    ${p("การต่อยอดระบบด้วยชุดฟังก์ชันข้างต้น จะทำให้ IPTC AI Assistant พัฒนาเป็นแพลตฟอร์มการเรียนรู้และบริหารจัดการองค์ความรู้อัจฉริยะ (Enterprise Training Copilot) ที่สร้างประโยชน์สูงสุดแก่ทั้งตัวแทน, วิทยากร, และฝ่ายบริหารของ บมจ.วิริยะประกันภัย อย่างยั่งยืน")}

    ${p("จัดทำโดย: ทีมพัฒนาระบบปัญญาประดิษฐ์ IPTC AI Assistant • ศูนย์ฝึกอบรมและพัฒนานักประกันภัย บมจ.วิริยะประกันภัย", { bold: true, size: 24, color: "777777", align: "right", spaceAfter: 0 })}
  </w:body>
</w:document>`;

const zip = new SimpleZip();
zip.addFile('[Content_Types].xml', contentTypesXml);
zip.addFile('_rels/.rels', rootRelsXml);
zip.addFile('word/_rels/document.xml.rels', documentRelsXml);
zip.addFile('word/styles.xml', stylesXml);
zip.addFile('word/document.xml', documentXml);

const docxBuffer = zip.build();

const outPath1 = path.resolve(__dirname, '..', 'ข้อเสนอแนะการพัฒนา_Local_AI_ศูนย์ฝึกอบรมวิริยะประกันภัย.docx');
const outPath2 = path.resolve(__dirname, 'ข้อเสนอแนะการพัฒนา_Local_AI_ศูนย์ฝึกอบรมวิริยะประกันภัย.docx');

fs.writeFileSync(outPath1, docxBuffer);
fs.writeFileSync(outPath2, docxBuffer);

console.log('Successfully generated native .docx file at:', outPath1);
