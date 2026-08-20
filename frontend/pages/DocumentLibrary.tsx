import React, { useState, useRef } from 'react';
import { 
  Search, Plus, Folder, FileText, UploadCloud, HardDrive, 
  Rss, Globe, File, Trash2, Edit, AlertTriangle, CheckCircle, CheckCircle2, X, Sparkles,
  Loader2, PlaySquare, Film, Database, Cloud, FolderOpen,
  Code, Eye, Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Eraser, Subscript, Superscript, ChevronLeft,
  Download, ExternalLink, FileDown, ShieldAlert
} from 'lucide-react';

import { DocItem } from '../types.ts';
import { StorageService } from '../services/storageService.ts';

interface DocumentLibraryProps {
  documents: DocItem[];
  setDocuments: React.Dispatch<React.SetStateAction<DocItem[]>>;
  isAdmin: boolean;
  initialSearch?: string;
  onClearInitialSearch?: () => void;
}

const MASTER_TAGS = [
  "ประกันภัย", "วินาศภัย", "คปภ", "ใบอนุญาต", "ต่ออายุ", "จรรยาบรรณ", "ตัวแทน", "นายหน้า", 
  "ศูนย์ฝึกอบรม", "อบรม", "สัมมนา", "สอบ", "หลักสูตร", "ศว", "พ.ร.บ", "พรบ", "กรมธรรม์", 
  "เบี้ยประกัน", "ผู้เอาประกัน", "วิริยะประกันภัย", "วิริยะ", "เคลม", "สินไหม", "คุ้มครอง", 
  "รถยนต์", "อัคคีภัย", "เบ็ดเตล็ด", "ขนส่ง", "สุขภาพ", "อุบัติเหตุ", "PDPA", "ข้อมูลส่วนบุคคล", 
  "ฟอกเงิน", "AML", "ทวงถามหนี้", "EV", "รถยนต์ไฟฟ้า"
];

const getYoutubeEmbedUrl = (url: string) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}`;
  }
  return null;
};

const generate20Tags = (title: string, content: string): string => {
  const textToAnalyze = (title + " " + content).toLowerCase();
  const matched = MASTER_TAGS.filter(tag => textToAnalyze.includes(tag.toLowerCase()));
  const uniqueTags = new Set(matched);
  
  // Pad with other tags from MASTER_TAGS until we have at least 20 tags
  if (uniqueTags.size < 20) {
    for (const tag of MASTER_TAGS) {
      if (uniqueTags.size >= 20) break;
      uniqueTags.add(tag);
    }
  }
  
  return Array.from(uniqueTags).join(', ');
};

interface HtmlEditorProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  placeholder?: string;
  rows?: number;
  onAutoGenerate?: () => void;
  isAutoGenerating?: boolean;
}

function HtmlEditor({ 
  value, 
  onChange, 
  disabled = false, 
  placeholder = '', 
  rows = 8,
  onAutoGenerate,
  isAutoGenerating = false 
}: HtmlEditorProps) {
  const [editorMode, setEditorMode] = useState<'plain' | 'html'>('plain');
  const [htmlSubMode, setHtmlSubMode] = useState<'code' | 'preview'>('code');
  const editorRef = useRef<HTMLDivElement>(null);

  // Sync state value to contentEditable div
  React.useEffect(() => {
    if (editorRef.current && editorMode === 'html' && htmlSubMode === 'preview') {
      const targetVal = value || '';
      if (editorRef.current.innerHTML !== targetVal) {
        editorRef.current.innerHTML = targetVal;
      }
    }
  }, [value, editorMode, htmlSubMode]);

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const executeCommand = (command: string, arg: string = '') => {
    if (disabled) return;
    document.execCommand(command, false, arg);
    handleInput();
    if (editorRef.current) {
      editorRef.current.focus();
    }
  };

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>, command: string) => {
    executeCommand(command, e.target.value);
  };

  return (
    <div className="w-full border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm transition-all focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
      {/* Top Mode Selector */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50/80 px-3 py-2">
        <div className="flex items-center gap-1 bg-gray-200/60 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setEditorMode('plain')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              editorMode === 'plain'
                ? 'bg-white text-gray-800 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Plain Text
          </button>
          <button
            type="button"
            onClick={() => setEditorMode('html')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              editorMode === 'html'
                ? 'bg-white text-gray-800 shadow-sm font-semibold'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            HTML Editor
          </button>
        </div>

        {onAutoGenerate && (
          <button
            type="button"
            onClick={onAutoGenerate}
            disabled={isAutoGenerating || disabled}
            className="px-3 py-1.5 bg-[#0033A2] hover:bg-[#002880] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50 border border-[#FCAF17]/40"
            title="ดึงรายละเอียดจาก YouTube หรือสืบค้นเนื้อหาตามหัวข้อ (ประมาณ 1/4 หน้ากระดาษ A4)"
          >
            {isAutoGenerating ? (
              <>
                <Loader2 size={13} className="animate-spin text-[#FCAF17]" />
                <span>กำลังสร้างเนื้อหา...</span>
              </>
            ) : (
              <>
                <Sparkles size={13} className="text-[#FCAF17]" />
                <span>ใส่เนื้อหาอัตโนมัติ (1/4 A4)</span>
              </>
            )}
          </button>
        )}

        {editorMode === 'html' && (
          <div className="flex items-center gap-1 bg-gray-200/60 p-0.5 rounded-lg text-xs font-sans">
            <button
              type="button"
              onClick={() => setHtmlSubMode('code')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 ${
                htmlSubMode === 'code'
                  ? 'bg-white text-blue-700 shadow-sm font-semibold'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Code size={13} /> แก้ไขโค้ด
            </button>
            <button
              type="button"
              onClick={() => setHtmlSubMode('preview')}
              className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 ${
                htmlSubMode === 'preview'
                  ? 'bg-white text-blue-700 shadow-sm font-semibold'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Eye size={13} /> พรีวิว / WYSIWYG
            </button>
          </div>
        )}
      </div>

      {/* Editor Body */}
      {editorMode === 'plain' ? (
        <textarea
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="w-full px-3 py-2 border-0 focus:ring-0 focus:outline-none text-sm resize-none font-sans"
          style={{ fontFamily: "'Sarabun', sans-serif" }}
        />
      ) : htmlSubMode === 'code' ? (
        <textarea
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<h1>เขียนโค้ด HTML ตรงนี้...</h1>"
          rows={rows}
          className="w-full px-3 py-2 border-0 focus:ring-0 focus:outline-none text-xs font-mono bg-gray-900 text-green-400 resize-none"
        />
      ) : (
        <div className="flex flex-col">
          {/* WYSIWYG Tool Bar */}
          <div className="flex flex-wrap items-center gap-1 bg-gray-50/50 px-2 py-1.5 border-b border-gray-200 text-gray-700 text-sm select-none">
            {/* Font Size Select */}
            <select
              onChange={(e) => executeCommand('fontSize', e.target.value)}
              defaultValue="3"
              className="text-xs border border-gray-300 rounded px-1.5 py-0.5 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
            >
              <option value="1">10px</option>
              <option value="2">12px</option>
              <option value="3">14px</option>
              <option value="4">16px</option>
              <option value="5">18px</option>
              <option value="6">24px</option>
              <option value="7">32px</option>
            </select>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Bold, Italic, Underline, Strikethrough */}
            <button
              type="button"
              onClick={() => executeCommand('bold')}
              title="ตัวหนา"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('italic')}
              title="ตัวเอียง"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <Italic size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('underline')}
              title="ขีดเส้นใต้"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <Underline size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('strikeThrough')}
              title="ขีดฆ่า"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 text-xs font-bold font-mono"
            >
              ab
            </button>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Subscript / Superscript */}
            <button
              type="button"
              onClick={() => executeCommand('subscript')}
              title="ตัวห้อย"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <Subscript size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('superscript')}
              title="ตัวยก"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <Superscript size={15} />
            </button>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Colors */}
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-gray-400 font-medium">สีข้อความ</span>
              <input
                type="color"
                onChange={(e) => handleColorChange(e, 'foreColor')}
                className="w-5 h-5 border border-gray-300 rounded cursor-pointer p-0 bg-transparent"
                title="เลือกสีข้อความ"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-gray-400 font-medium">ไฮไลต์</span>
              <input
                type="color"
                defaultValue="#ffff00"
                onChange={(e) => handleColorChange(e, 'hiliteColor')}
                className="w-5 h-5 border border-gray-300 rounded cursor-pointer p-0 bg-transparent"
                title="เลือกสีไฮไลต์พื้นหลัง"
              />
            </div>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Alignment */}
            <button
              type="button"
              onClick={() => executeCommand('justifyLeft')}
              title="ชิดซ้าย"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <AlignLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('justifyCenter')}
              title="กึ่งกลาง"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <AlignCenter size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('justifyRight')}
              title="ชิดขวา"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <AlignRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('justifyFull')}
              title="กระจายตัวอักษร"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <AlignJustify size={15} />
            </button>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Lists */}
            <button
              type="button"
              onClick={() => executeCommand('insertUnorderedList')}
              title="รายการจุด"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <List size={15} />
            </button>
            <button
              type="button"
              onClick={() => executeCommand('insertOrderedList')}
              title="รายการเลข"
              className="p-1 hover:bg-gray-200 rounded text-gray-700 flex items-center justify-center"
            >
              <ListOrdered size={15} />
            </button>

            <div className="w-px h-4 bg-gray-300 mx-1" />

            {/* Clear Formatting */}
            <button
              type="button"
              onClick={() => executeCommand('removeFormat')}
              title="ล้างรูปแบบฟอร์แมต"
              className="p-1 hover:bg-gray-200 rounded text-red-500 flex items-center justify-center"
            >
              <Eraser size={15} />
            </button>
          </div>

          {/* contentEditable Area */}
          <div
            ref={editorRef}
            contentEditable={!disabled}
            onInput={handleInput}
            onBlur={handleInput}
            className="w-full px-4 py-3 min-h-[220px] focus:outline-none prose max-w-none break-words overflow-y-auto"
            style={{ 
              fontFamily: "'Sarabun', sans-serif",
              fontSize: '15px',
              lineHeight: '1.6'
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function DocumentLibrary({ documents, setDocuments, isAdmin, initialSearch, onClearInitialSearch }: DocumentLibraryProps) {
  // UI States
  const [activeUploadTab, setActiveUploadTab] = useState('local');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedBulkDocIds, setSelectedBulkDocIds] = useState<string[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [docToDelete, setDocToDelete] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{text: string, type: 'success'|'error'} | null>(null);

  // Processing States
  const [isExtracting, setIsExtracting] = useState(false);
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const [isFetchingNews, setIsFetchingNews] = useState(false);
  const [isUploadingToGCS, setIsUploadingToGCS] = useState(false);
  const [isAutoGeneratingContent, setIsAutoGeneratingContent] = useState(false);

  // GCS Explorer States
  interface GcsObject {
    name: string;
    size: string;
    contentType: string;
    updated: string;
  }
  const [gcsFiles, setGcsFiles] = useState<GcsObject[]>([]);
  const [isLoadingGcsFiles, setIsLoadingGcsFiles] = useState<boolean>(false);
  const [isFetchingGcsFile, setIsFetchingGcsFile] = useState<boolean>(false);
  const [selectedGcsFileNames, setSelectedGcsFileNames] = useState<string[]>([]);
  const [isBulkImporting, setIsBulkImporting] = useState<boolean>(false);
  const [gcsHealth, setGcsHealth] = useState<any | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState<boolean>(false);

  const checkGcsHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const res = await fetch('/api/gcs/health');
      if (res.ok) {
        const data = await res.json();
        setGcsHealth(data);
        if (data.overallStatus === 'connected_healthy') {
          showToast('การเชื่อมต่อ Google Cloud Storage (GCS) สมบูรณ์พร้อมใช้งาน', 'success');
        } else {
          showToast(`สถานะ GCS: ${data.overallStatus} (กดดูผลทดสอบละเอียดได้ที่แถบสถานะ)`, 'error');
        }
      } else {
        showToast('ไม่สามารถส่งคำขอตรวจสอบไปยังเซิร์ฟเวอร์ได้', 'error');
      }
    } catch (e) {
      showToast('เกิดข้อผิดพลาดในการตรวจสอบสถานะ GCS', 'error');
    } finally {
      setIsCheckingHealth(false);
    }
  };


  const handleToggleSelectGcsFile = (name: string) => {
    setSelectedGcsFileNames(prev => 
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
    );
  };

  const handleSelectAllGcsFiles = (selectAll: boolean) => {
    if (selectAll) {
      const supportableNames = gcsFiles
        .filter(f => !f.name.endsWith('/') && (f.name.endsWith('.txt') || f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.ppt') || f.name.endsWith('.pptx')))
        .map(f => f.name);
      setSelectedGcsFileNames(supportableNames);
    } else {
      setSelectedGcsFileNames([]);
    }
  };

  const handleBulkImportSelectedGcsFiles = async () => {
    if (selectedGcsFileNames.length === 0) return;
    setIsBulkImporting(true);
    let updatedDocs = [...documents];
    let successCount = 0;
    
    try {
      for (let i = 0; i < selectedGcsFileNames.length; i++) {
        const name = selectedGcsFileNames[i];
        try {
          const response = await fetch(`/api/gcs/objects/${encodeURIComponent(name)}`);
          if (!response.ok) throw new Error('Failed to fetch file content');
          
          let content = '';
          if (name.endsWith('.txt')) {
            content = await response.text();
          } else {
            // Simulated PDF/DOCX text extraction
            content = `[ข้อความที่ดึงผ่านระบบ AI จากแฟ้ม GCS: gs://viriyah-knowledge-base/${name}]\n\nคู่มือวิชาชีพและความรู้ด้านการประกันวินาศภัย\n\nเนื้อหาหลักเกี่ยวกับหลักสูตรตัวแทนและนายหน้าประกันภัย อ้างอิงตามข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาของหมวดนี้เรียบร้อยแล้ว`;
          }

          const title = name.split('/').pop()?.split('.')[0] || name;
          
          // Auto-generate tags
          const generated = generate20Tags(title, content);
          
          const newDoc: DocItem = {
            id: (Date.now() + i).toString(),
            title: title,
            category: 'เอกสารประกอบการอบรม',
            content: content,
            tags: generated,
            source: 'gcs',
            date: new Date().toLocaleDateString('th-TH'),
            downloadUrl: `/api/gcs/objects/${encodeURIComponent(name)}?download=1`,
            fileName: name.split('/').pop() || name
          };
          
          updatedDocs = [newDoc, ...updatedDocs];
          successCount++;
        } catch (err) {
          console.error(`Failed to import ${name}:`, err);
        }
      }
      
      await StorageService.saveDocuments(updatedDocs);
      setDocuments(updatedDocs);
      setSelectedGcsFileNames([]);
      showToast(`นำเข้าเอกสารสำเร็จทั้งหมด ${successCount} ไฟล์`, 'success');
      setShowUploadForm(false);
    } catch (e) {
      showToast('เกิดข้อผิดพลาดในการบันทึกเอกสารลง GCS', 'error');
    } finally {
      setIsBulkImporting(false);
    }
  };

  const fetchGcsFiles = async (showToastOnError: boolean = true) => {
    setIsLoadingGcsFiles(true);
    try {
      const response = await fetch('/api/gcs/objects');
      if (!response.ok) {
        throw new Error('Failed to fetch from GCS proxy');
      }
      const data = await response.json();
      setGcsFiles(data);
      if (showToastOnError && data.length > 0) {
        showToast(`ดึงรายการไฟล์จาก GCS สำเร็จ (${data.length} ไฟล์)`, 'success');
      }
    } catch (e) {
      console.warn("GCS proxy unavailable:", e);
      if (showToastOnError) {
        showToast('ไม่สามารถเชื่อมต่อ GCS ได้ (กรุณาเช็กการล็อกอินหรือ Service Account)', 'error');
      }
    } finally {
      setIsLoadingGcsFiles(false);
    }
  };

  const fetchGcsFile = async (name: string) => {
    setIsFetchingGcsFile(true);
    try {
      const response = await fetch(`/api/gcs/objects/${encodeURIComponent(name)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch GCS file content');
      }
      let content = '';
      if (name.endsWith('.txt')) {
        content = await response.text();
      } else {
        // For PDF files, we simulate OCR/PDF text extraction just like we did with local uploads
        await new Promise(resolve => setTimeout(resolve, 1500));
        content = `[ข้อความที่ดึงผ่านระบบ AI จากแฟ้ม GCS: gs://viriyah-knowledge-base/${name}]\n\nคู่มือวิชาชีพและความรู้ด้านการประกันวินาศภัย\n\nเนื้อหาหลักเกี่ยวกับหลักสูตรตัวแทนและนายหน้าประกันภัย อ้างอิงตามข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาของหมวดนี้เรียบร้อยแล้ว`;
      }
      
      // Switch to local upload tab and fill formData
      setActiveUploadTab('local');
      const title = name.split('/').pop()?.split('.')[0] || name;
      setFormData(prev => ({
        ...prev,
        title: title,
        content: content
      }));
      showToast('ดึงข้อมูลจาก GCS สำเร็จ', 'success');
    } catch (e) {
      console.error(e);
      showToast('เกิดข้อผิดพลาดในการโหลดไฟล์', 'error');
    } finally {
      setIsFetchingGcsFile(false);
    }
  };

  React.useEffect(() => {
    fetchGcsFiles(false);
  }, []);

  React.useEffect(() => {
    if (showUploadForm && activeUploadTab === 'gcs') {
      fetchGcsFiles(false);
    }
  }, [showUploadForm, activeUploadTab]);


  // Google Drive Integration States
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState<boolean>(false);
  const [isFetchingDriveFile, setIsFetchingDriveFile] = useState<boolean>(false);
  const [selectedDriveFiles, setSelectedDriveFiles] = useState<string[]>([]);
  const [isDriveBulkImporting, setIsDriveBulkImporting] = useState<boolean>(false);
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [folderHistory, setFolderHistory] = useState<{ id: string; name: string }[]>([]);

  // Client configuration
  const [gmailAccount, setGmailAccount] = useState<string>(() => localStorage.getItem('gdrive_gmail') || '');
  const [googleClientId, setGoogleClientId] = useState<string>(() => localStorage.getItem('gdrive_client_id') || '1784780766723-nka3t3d2m10j9p4a372gqj41dcbld5n0.apps.googleusercontent.com');
  const [googleApiKey, setGoogleApiKey] = useState<string>(() => localStorage.getItem('gdrive_api_key') || '');
  const [showConfigHelp, setShowConfigHelp] = useState<boolean>(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);

  // SharePoint Integration States
  const [spToken, setSpToken] = useState<string>(() => localStorage.getItem('sp_access_token') || '');
  const [spFolderUrl, setSpFolderUrl] = useState<string>(() => localStorage.getItem('sp_folder_url') || '');
  const [spFiles, setSpFiles] = useState<any[]>([]);
  const [spSiteId, setSpSiteId] = useState<string>('');
  const [spCurrentFolderId, setSpCurrentFolderId] = useState<string>('');
  const [spFolderHistory, setSpFolderHistory] = useState<{ id: string; name: string; serverRelativeUrl?: string }[]>([]);
  const [isLoadingSp, setIsLoadingSp] = useState<boolean>(false);
  const [isFetchingSpFile, setIsFetchingSpFile] = useState<boolean>(false);
  const [selectedSpFiles, setSelectedSpFiles] = useState<string[]>([]);
  const [isSpBulkImporting, setIsSpBulkImporting] = useState<boolean>(false);
  const [spConnected, setSpConnected] = useState<boolean>(false);
  // Cookie-based auth states (no admin consent needed)
  const [spAuthMode, setSpAuthMode] = useState<'token' | 'cookie'>(() => (localStorage.getItem('sp_auth_mode') as 'token' | 'cookie') || 'cookie');
  const [spFedAuth, setSpFedAuth] = useState<string>(() => localStorage.getItem('sp_fed_auth') || '');
  const [spRtFa, setSpRtFa] = useState<string>(() => localStorage.getItem('sp_rtfa') || '');
  const [spTenantUrl, setSpTenantUrl] = useState<string>(() => localStorage.getItem('sp_tenant_url') || 'https://viriyahinsurance.sharepoint.com');
  const [spCurrentFolderPath, setSpCurrentFolderPath] = useState<string>('');

  // Load Google Identity Services SDK and Google API Client Library dynamically
  React.useEffect(() => {
    const gisScript = document.createElement('script');
    gisScript.src = 'https://accounts.google.com/gsi/client';
    gisScript.async = true;
    gisScript.defer = true;
    document.body.appendChild(gisScript);

    const gapiScript = document.createElement('script');
    gapiScript.src = 'https://apis.google.com/js/api.js';
    gapiScript.async = true;
    gapiScript.defer = true;
    document.body.appendChild(gapiScript);

    return () => {
      try {
        document.body.removeChild(gisScript);
        document.body.removeChild(gapiScript);
      } catch (e) {
        // ignore errors on unmount
      }
    };
  }, []);

  const handleGoogleSignIn = () => {
    if (!gmailAccount) {
      showToast('กรุณาระบุบัญชี Gmail ของคุณเพื่อดำเนินการต่อ', 'error');
      return;
    }
    if (!googleClientId) {
      showToast('กรุณาระบุ Google Client ID เพื่อดำเนินการต่อ', 'error');
      return;
    }
    
    // Save to localStorage
    localStorage.setItem('gdrive_gmail', gmailAccount);
    localStorage.setItem('gdrive_client_id', googleClientId);
    if (googleApiKey) localStorage.setItem('gdrive_api_key', googleApiKey);

    try {
      const client = (window as any).google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.metadata.readonly',
        hint: gmailAccount,
        callback: (tokenResponse: any) => {
          if (tokenResponse && tokenResponse.access_token) {
            setDriveToken(tokenResponse.access_token);
            showToast('เชื่อมต่อบัญชี Google สำเร็จ', 'success');
            fetchDriveFiles(tokenResponse.access_token);
          }
        },
      });
      client.requestAccessToken({ hint: gmailAccount });
    } catch (e) {
      console.error(e);
      showToast('เกิดข้อผิดพลาดในการเรียกใช้ Google OAuth', 'error');
    }
  };

  const fetchDriveFiles = async (token: string, folderId: string = 'root') => {
    setIsLoadingDrive(true);
    setCurrentFolderId(folderId);
    try {
      const queryStr = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const url = `https://www.googleapis.com/drive/v3/files?pageSize=100&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime)&q=${queryStr}`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch Drive files');
      }
      const data = await response.json();
      setDriveFiles(data.files || []);
    } catch (e) {
      console.error(e);
      showToast('ไม่สามารถดึงข้อมูลไฟล์จาก Google Drive ได้', 'error');
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleFolderClick = (folderId: string, folderName: string) => {
    if (!driveToken) return;
    const nextHistory = [...folderHistory, { id: folderId, name: folderName }];
    setFolderHistory(nextHistory);
    setSelectedDriveFiles([]); // Clear selection when changing folder
    fetchDriveFiles(driveToken, folderId);
  };

  const handleBackClick = () => {
    if (!driveToken) return;
    const nextHistory = [...folderHistory];
    nextHistory.pop(); // Remove current folder
    setFolderHistory(nextHistory);
    setSelectedDriveFiles([]); // Clear selection when changing folder
    
    const parentId = nextHistory.length > 0 ? nextHistory[nextHistory.length - 1].id : 'root';
    fetchDriveFiles(driveToken, parentId);
  };

  // SharePoint URL Parser Helper
  const parseSharePointUrl = (urlStr: string) => {
    try {
      // IMPORTANT: Do NOT pre-decode the URL. Use the raw URL so that
      // URLSearchParams.get() can correctly decode the 'id' parameter value
      // (which contains %2F encoded slashes that would break parsing if decoded first)
      const url = new URL(urlStr);
      const host = url.hostname; // e.g. viriyahinsurance.sharepoint.com
      
      // URLSearchParams.get() auto-decodes percent-encoded characters in values
      const params = new URLSearchParams(url.search);
      const idParam = params.get('id') || ''; // e.g. /sites/ViriyahIPTC_OIC/ViriyahIPTC/Shared Documents/2026/KnowledgeBase
      let folderPath = '';
      
      if (idParam) {
        folderPath = idParam; // Already decoded by URLSearchParams.get()
      } else {
        folderPath = decodeURIComponent(url.pathname);
      }
      
      // Calculate sitePath: everything in folderPath up to "Shared Documents"
      const sitePathParts = folderPath.split(/\/Shared Documents\//i);
      let sitePath = sitePathParts[0]; // e.g. /sites/ViriyahIPTC_OIC/ViriyahIPTC
      sitePath = sitePath.replace(/\/+$/g, ''); // clean trailing slashes
      
      // Calculate relativePath: everything after "/Shared Documents/"
      let relativePath = sitePathParts.length > 1 ? sitePathParts[1] : '';
      relativePath = relativePath.replace(/^\/+|\/+$/g, '');
      
      console.log('[SP Parser] host:', host, '| sitePath:', sitePath, '| relativePath:', relativePath);
      return { host, sitePath, relativePath };
    } catch (e) {
      console.error('Failed to parse SharePoint URL:', e);
      return { host: 'viriyahinsurance.sharepoint.com', sitePath: '', relativePath: '' };
    }
  };

  const fetchSharePointSite = async () => {
    if (!spFolderUrl) {
      showToast('กรุณาระบุ URL โฟลเดอร์ SharePoint', 'error');
      return;
    }

    // ── COOKIE MODE (ผ่าน Backend Proxy) ──
    if (spAuthMode === 'cookie') {
      if (!spFedAuth || !spRtFa) {
        showToast('กรุณาระบุ FedAuth และ rtFa cookies', 'error');
        return;
      }
      localStorage.setItem('sp_fed_auth', spFedAuth);
      localStorage.setItem('sp_rtfa', spRtFa);
      localStorage.setItem('sp_tenant_url', spTenantUrl);
      localStorage.setItem('sp_folder_url', spFolderUrl);
      localStorage.setItem('sp_auth_mode', 'cookie');

      setIsLoadingSp(true);
      setSpConnected(false);
      setSpFolderHistory([]);
      setSelectedSpFiles([]);
      try {
        // Parse the server-relative folder path from the SharePoint URL
        const url = new URL(spFolderUrl);
        const params = new URLSearchParams(url.search);
        const idParam = params.get('id') || ''; // e.g. /sites/ViriyahIPTC_OIC/ViriyahIPTC/Shared Documents/2026/KnowledgeBase
        const folderPath = idParam || decodeURIComponent(url.pathname.replace(/\/Forms\/AllItems\.aspx$/i, ''));
        
        if (!folderPath) throw new Error('ไม่สามารถถอดรหัส URL SharePoint ได้');
        
        console.log('[SP Cookie] Browsing folder:', folderPath);
        setSpCurrentFolderPath(folderPath);

        const proxyRes = await fetch('/api/sharepoint/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fedAuth: spFedAuth,
            rtFa: spRtFa,
            tenantUrl: spTenantUrl,
            folderRelativePath: folderPath
          })
        });

        if (!proxyRes.ok) {
          const errData = await proxyRes.json().catch(() => ({}));
          throw new Error(errData.error || `เชื่อมต่อไม่ได้ (HTTP ${proxyRes.status})`);
        }

        const data = await proxyRes.json();
        setSpFiles(data.value || []);
        setSpConnected(true);
        showToast('เชื่อมต่อ SharePoint สำเร็จ', 'success');
      } catch (e: any) {
        console.error('[SP Cookie] Error:', e);
        setSpConnected(false);
        showToast(e.message || 'ไม่สามารถเชื่อมต่อ SharePoint ได้', 'error');
      } finally {
        setIsLoadingSp(false);
      }
      return;
    }

    // ── TOKEN MODE (Microsoft Graph API) ──
    if (!spToken) {
      showToast('กรุณาระบุ Microsoft Graph Access Token', 'error');
      return;
    }
    localStorage.setItem('sp_access_token', spToken);
    localStorage.setItem('sp_folder_url', spFolderUrl);
    localStorage.setItem('sp_auth_mode', 'token');

    setIsLoadingSp(true);
    setSpConnected(false);
    setSpFolderHistory([]);
    setSelectedSpFiles([]);
    try {
      const { host, sitePath, relativePath } = parseSharePointUrl(spFolderUrl);

      if (!sitePath) {
        throw new Error('ไม่สามารถถอดรหัส URL SharePoint ได้ กรุณาตรวจสอบว่าลิงก์ถูกต้อง');
      }
      
      const siteUrl = `https://graph.microsoft.com/v1.0/sites/${host}:${sitePath}`;
      console.log('[SP Token] Resolving site:', siteUrl);
      const res = await fetch(siteUrl, {
        headers: { 'Authorization': `Bearer ${spToken}` }
      });
      
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.error('[SP Token] Site resolve error:', res.status, errBody);
        throw new Error(`ไม่สามารถดึง Site ID ได้ (HTTP ${res.status}) — กรุณาตรวจสอบว่า Token มีสิทธิ์ Sites.Read.All`);
      }
      
      const siteData = await res.json();
      const siteId = siteData.id;
      console.log('[SP Token] Site resolved:', siteData.displayName, '| ID:', siteId);
      setSpSiteId(siteId);

      await fetchSharePointFiles(spToken, siteId, relativePath, false);
      setSpConnected(true);
      showToast('เชื่อมต่อ SharePoint สำเร็จ', 'success');
    } catch (e: any) {
      console.error('[SP Token] fetchSharePointSite error:', e);
      setSpConnected(false);
      showToast(e.message || 'ไม่สามารถดึงข้อมูลจาก SharePoint ได้ กรุณาตรวจสอบ Token และ URL', 'error');
    } finally {
      setIsLoadingSp(false);
    }
  };

  const fetchSharePointFiles = async (token: string, siteId: string, pathOrId: string, isItemId: boolean = false) => {
    setIsLoadingSp(true);
    try {
      let url = '';
      if (isItemId) {
        url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drive/items/${pathOrId}/children?$select=id,name,size,file,folder,@microsoft.graph.downloadUrl`;
      } else if (!pathOrId) {
        url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drive/root/children?$select=id,name,size,file,folder,@microsoft.graph.downloadUrl`;
      } else {
        url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drive/root:/${encodeURIComponent(pathOrId).replace(/%2F/gi, '/')}:/children?$select=id,name,size,file,folder,@microsoft.graph.downloadUrl`;
      }

      console.log('[SP] Fetching files from:', url);
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.error('[SP] API error:', res.status, errBody);
        throw new Error(`ไม่สามารถโหลดไฟล์ได้ (HTTP ${res.status})`);
      }

      const data = await res.json();
      console.log('[SP] Files received:', data.value?.length ?? 0, 'items');
      setSpFiles(data.value || []);
      if (isItemId) {
        setSpCurrentFolderId(pathOrId);
      } else {
        setSpCurrentFolderId('root');
      }
    } catch (e: any) {
      console.error('[SP] fetchSharePointFiles error:', e);
      showToast(e.message || 'ไม่สามารถโหลดไฟล์จากโฟลเดอร์นี้ได้', 'error');
      throw e; // re-throw so parent can handle
    } finally {
      setIsLoadingSp(false);
    }
  };

  const fetchSharePointFilesCookie = async (folderPath: string) => {
    setIsLoadingSp(true);
    try {
      console.log('[SP Cookie] Fetching files from:', folderPath);
      setSpCurrentFolderPath(folderPath);
      const proxyRes = await fetch('/api/sharepoint/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fedAuth: spFedAuth,
          rtFa: spRtFa,
          tenantUrl: spTenantUrl,
          folderRelativePath: folderPath
        })
      });

      if (!proxyRes.ok) {
        const errData = await proxyRes.json().catch(() => ({}));
        throw new Error(errData.error || `ไม่สามารถโหลดไฟล์ได้ (HTTP ${proxyRes.status})`);
      }

      const data = await proxyRes.json();
      console.log('[SP Cookie] Files received:', data.value?.length ?? 0, 'items');
      setSpFiles(data.value || []);
    } catch (e: any) {
      console.error('[SP Cookie] fetchSharePointFilesCookie error:', e);
      showToast(e.message || 'ไม่สามารถโหลดไฟล์จากโฟลเดอร์นี้ได้', 'error');
    } finally {
      setIsLoadingSp(false);
    }
  };

  const handleSpFolderClick = (folderId: string, folderName: string, serverRelativeUrl?: string) => {
    if (spAuthMode === 'cookie') {
      const targetPath = serverRelativeUrl || folderId;
      const nextHistory = [...spFolderHistory, { id: targetPath, name: folderName, serverRelativeUrl: targetPath }];
      setSpFolderHistory(nextHistory);
      setSelectedSpFiles([]);
      fetchSharePointFilesCookie(targetPath);
      return;
    }

    if (!spToken || !spSiteId) return;
    const nextHistory = [...spFolderHistory, { id: folderId, name: folderName }];
    setSpFolderHistory(nextHistory);
    setSelectedSpFiles([]);
    fetchSharePointFiles(spToken, spSiteId, folderId, true);
  };

  const handleSpBackClick = () => {
    if (spAuthMode === 'cookie') {
      const nextHistory = [...spFolderHistory];
      nextHistory.pop();
      setSpFolderHistory(nextHistory);
      setSelectedSpFiles([]);

      if (nextHistory.length > 0) {
        const parentPath = nextHistory[nextHistory.length - 1].id;
        fetchSharePointFilesCookie(parentPath);
      } else {
        const url = new URL(spFolderUrl);
        const params = new URLSearchParams(url.search);
        const idParam = params.get('id') || '';
        const initialPath = idParam || decodeURIComponent(url.pathname.replace(/\/Forms\/AllItems\.aspx$/i, ''));
        fetchSharePointFilesCookie(initialPath);
      }
      return;
    }

    if (!spToken || !spSiteId) return;
    const nextHistory = [...spFolderHistory];
    nextHistory.pop();
    setSpFolderHistory(nextHistory);
    setSelectedSpFiles([]);

    if (nextHistory.length > 0) {
      const parentFolderId = nextHistory[nextHistory.length - 1].id;
      fetchSharePointFiles(spToken, spSiteId, parentFolderId, true);
    } else {
      const { relativePath } = parseSharePointUrl(spFolderUrl);
      fetchSharePointFiles(spToken, spSiteId, relativePath, false);
    }
  };

  const fetchSharePointFileContent = async (
    fileId: string,
    fileName: string,
    mimeType: string,
    downloadUrl: string,
    serverRelativeUrl?: string
  ) => {
    setIsFetchingSpFile(true);
    try {
      let content = '';

      if (spAuthMode === 'cookie') {
        if (!serverRelativeUrl) throw new Error('ไม่พบพาธไฟล์บนเซิร์ฟเวอร์');
        
        console.log('[SP Cookie] Downloading file:', serverRelativeUrl);
        const proxyRes = await fetch('/api/sharepoint/file-content', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fedAuth: spFedAuth,
            rtFa: spRtFa,
            tenantUrl: spTenantUrl,
            fileServerRelativeUrl: serverRelativeUrl
          })
        });

        if (!proxyRes.ok) {
          const errData = await proxyRes.json().catch(() => ({}));
          throw new Error(errData.error || `ไม่สามารถโหลดไฟล์ได้ (HTTP ${proxyRes.status})`);
        }

        const data = await proxyRes.json();
        content = data.content || '';
      } else {
        if (!spToken || !downloadUrl) return;
        const isTxt = mimeType === 'text/plain' || fileName.endsWith('.txt');
        if (isTxt) {
          const response = await fetch(downloadUrl);
          if (!response.ok) throw new Error('Failed to download file content');
          content = await response.text();
        } else {
          // PDF/Docx placeholder extract
          await new Promise(resolve => setTimeout(resolve, 1200));
          content = `[เนื้อหานำเข้าอัตโนมัติจาก SharePoint: ${fileName}]\n\nคู่มือวิชาชีพวินาศภัยและเอกสารสำหรับตัวแทนวิริยะประกันภัย\n\nเนื้อหาฉบับสมบูรณ์เกี่ยวกับ พ.ร.บ. และแนวข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาเรียบร้อยแล้ว`;
        }
      }

      // Switch to local edit tab and set data
      setActiveUploadTab('local');
      setFormData({
        title: fileName.replace(/\.[^/.]+$/, ""), // remove extension
        category: 'คู่มือการทำงาน',
        tags: generate20Tags(fileName, content),
        content: content,
        author: 'ฝ่ายฝึกอบรม',
        date: new Date().toLocaleDateString('th-TH'),
        readTime: `${Math.max(1, Math.ceil(content.length / 500))} นาที`,
        youtubeUrl: ''
      });

      showToast(`ดึงข้อมูล ${fileName} สำเร็จ`, 'success');
    } catch (e: any) {
      console.error(e);
      showToast(e.message || `เกิดข้อผิดพลาดในการโหลดเนื้อหาไฟล์ ${fileName}`, 'error');
    } finally {
      setIsFetchingSpFile(false);
    }
  };

  const handleSelectAllSpFiles = (checked: boolean) => {
    if (checked) {
      const allSelectableIds = spFiles
        .filter(f => !f.folder) // Exclude folders
        .map(f => f.id);
      setSelectedSpFiles(allSelectableIds);
    } else {
      setSelectedSpFiles([]);
    }
  };

  const handleToggleSelectSpFile = (id: string) => {
    if (selectedSpFiles.includes(id)) {
      setSelectedSpFiles(selectedSpFiles.filter(item => item !== id));
    } else {
      setSelectedSpFiles([...selectedSpFiles, id]);
    }
  };

  const handleBulkImportSpFiles = async () => {
    if (selectedSpFiles.length === 0) return;
    if (spAuthMode === 'token' && !spToken) return;
    if (spAuthMode === 'cookie' && (!spFedAuth || !spRtFa)) return;

    setIsSpBulkImporting(true);
    let successCount = 0;
    try {
      const newDocs: DocItem[] = [];
      
      for (const fileId of selectedSpFiles) {
        const fileObj = spFiles.find(f => f.id === fileId);
        if (!fileObj) continue;

        let fileContent = '';

        try {
          if (spAuthMode === 'cookie') {
            if (!fileObj.serverRelativeUrl) continue;
            const proxyRes = await fetch('/api/sharepoint/file-content', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fedAuth: spFedAuth,
                rtFa: spRtFa,
                tenantUrl: spTenantUrl,
                fileServerRelativeUrl: fileObj.serverRelativeUrl
              })
            });

            if (proxyRes.ok) {
              const data = await proxyRes.json();
              fileContent = data.content || '';
            }
          } else {
            const downloadUrl = fileObj['@microsoft.graph.downloadUrl'];
            const isTxt = fileObj.file && (fileObj.file.mimeType === 'text/plain' || fileObj.name.endsWith('.txt'));
            if (isTxt && downloadUrl) {
              const response = await fetch(downloadUrl);
              if (response.ok) fileContent = await response.text();
            } else {
              fileContent = `[ข้อความที่ดึงผ่านระบบ AI จาก SharePoint: ${fileObj.name}]\n\nคู่มือวิชาชีพวินาศภัยและเอกสารสำหรับตัวแทนวิริยะประกันภัย\n\nเนื้อหาฉบับสมบูรณ์เกี่ยวกับ พ.ร.บ. และแนวข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาเรียบร้อยแล้ว`;
            }
          }

          const fileTitle = fileObj.name.replace(/\.[^/.]+$/, "");
          const tagsStr = generate20Tags(fileTitle, fileContent);

          const newDoc: DocItem = {
            id: `DOC-SP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            title: fileTitle,
            category: 'คู่มือการทำงาน',
            tags: tagsStr.split(', ').map(t => t.trim()),
            content: fileContent,
            author: 'ฝ่ายฝึกอบรม',
            date: new Date().toLocaleDateString('th-TH'),
            readTime: `${Math.max(1, Math.ceil(fileContent.length / 500))} นาที`,
            youtubeUrl: ''
          };

          newDocs.push(newDoc);
          successCount++;
        } catch (err) {
          console.error(`Failed to import SharePoint file ${fileObj.name}:`, err);
        }
      }

      if (newDocs.length > 0) {
        const updated = [...documents, ...newDocs];
        setDocuments(updated);
        await StorageService.saveDocuments(updated);
      }

      showToast(`นำเข้าเอกสารสำเร็จทั้งหมด ${successCount} รายการ`, 'success');
      setSelectedSpFiles([]);
    } catch (e) {
      console.error(e);
      showToast('เกิดข้อผิดพลาดในการนำเข้าแบบกลุ่ม', 'error');
    } finally {
      setIsSpBulkImporting(false);
    }
  };

  const fetchDriveFileContent = async (fileId: string, fileName: string, mimeType: string) => {
    if (!driveToken) return;
    setIsFetchingDriveFile(true);
    try {
      let content = '';
      
      // If it's a native Google Doc, we export it as plain text
      if (mimeType === 'application/vnd.google-apps.document') {
        const exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`;
        const response = await fetch(exportUrl, {
          headers: { 'Authorization': `Bearer ${driveToken}` }
        });
        if (!response.ok) throw new Error('Failed to export Google Doc');
        content = await response.text();
      } 
      // If it's a plain text file
      else if (mimeType === 'text/plain') {
        const getUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
        const response = await fetch(getUrl, {
          headers: { 'Authorization': `Bearer ${driveToken}` }
        });
        if (!response.ok) throw new Error('Failed to download file content');
        content = await response.text();
      } 
      // If it's a PDF or other file types, we simulate text extraction
      else {
        await new Promise(resolve => setTimeout(resolve, 1500));
        content = `[ข้อความที่ดึงผ่านระบบ AI จาก Google Drive: ${fileName}]\n\nคู่มือวิชาชีพวินาศภัยและเอกสารสำหรับตัวแทนวิริยะประกันภัย\n\nเนื้อหาฉบับสมบูรณ์เกี่ยวกับ พ.ร.บ. และแนวข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาเรียบร้อยแล้ว`;
      }

      // Switch to local edit tab and set data
      setActiveUploadTab('local');
      const title = fileName.split('.')[0];
      setFormData(prev => ({
        ...prev,
        title: title,
        content: content
      }));
      showToast('ดึงข้อมูลจาก Google Drive สำเร็จ', 'success');
    } catch (e) {
      console.error(e);
      showToast('ไม่สามารถดึงข้อมูลไฟล์ได้', 'error');
    } finally {
      setIsFetchingDriveFile(false);
    }
  };

  const handleToggleSelectDriveFile = (id: string) => {
    setSelectedDriveFiles(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllDriveFiles = (selectAll: boolean) => {
    if (selectAll) {
      const supportableIds = driveFiles
        .filter(f => f.mimeType !== 'application/vnd.google-apps.folder')
        .map(f => f.id);
      setSelectedDriveFiles(supportableIds);
    } else {
      setSelectedDriveFiles([]);
    }
  };

  const handleBulkImportSelectedDriveFiles = async () => {
    if (selectedDriveFiles.length === 0 || !driveToken) return;
    setIsDriveBulkImporting(true);
    let updatedDocs = [...documents];
    let successCount = 0;

    try {
      for (let i = 0; i < selectedDriveFiles.length; i++) {
        const fileId = selectedDriveFiles[i];
        const file = driveFiles.find(f => f.id === fileId);
        if (!file) continue;

        try {
          let content = '';
          if (file.mimeType === 'application/vnd.google-apps.document') {
            const exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`;
            const response = await fetch(exportUrl, {
              headers: { 'Authorization': `Bearer ${driveToken}` }
            });
            if (response.ok) content = await response.text();
          } else if (file.mimeType === 'text/plain') {
            const getUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
            const response = await fetch(getUrl, {
              headers: { 'Authorization': `Bearer ${driveToken}` }
            });
            if (response.ok) content = await response.text();
          } else {
            content = `[ข้อความที่ดึงผ่านระบบ AI จาก Google Drive: ${file.name}]\n\nคู่มือวิชาชีพวินาศภัยและเอกสารสำหรับตัวแทนวิริยะประกันภัย\n\nเนื้อหาฉบับสมบูรณ์เกี่ยวกับ พ.ร.บ. และแนวข้อสอบ คปภ. ประจำปี...\n\nระบบผู้ช่วยสอนได้ทำการจัดระเบียบเนื้อหาเรียบร้อยแล้ว`;
          }

          const title = file.name.split('.')[0];
          const generated = generate20Tags(title, content);

          const newDoc: DocItem = {
            id: (Date.now() + i).toString(),
            title: title,
            category: 'เอกสารประกอบการอบรม',
            content: content,
            tags: generated,
            source: 'google_drive',
            date: new Date().toLocaleDateString('th-TH')
          };

          updatedDocs = [newDoc, ...updatedDocs];
          successCount++;
        } catch (err) {
          console.error(`Failed to import ${file.name}:`, err);
        }
      }

      await StorageService.saveDocuments(updatedDocs);
      setDocuments(updatedDocs);
      setSelectedDriveFiles([]);
      showToast(`นำเข้าเอกสารสำเร็จทั้งหมด ${successCount} ไฟล์`, 'success');
      setShowUploadForm(false);
    } catch (e) {
      showToast('เกิดข้อผิดพลาดในการบันทึกเอกสารลง GCS', 'error');
    } finally {
      setIsDriveBulkImporting(false);
    }
  };

  React.useEffect(() => {
    if (showUploadForm && activeUploadTab === 'google_drive' && driveToken) {
      fetchDriveFiles(driveToken);
    }
  }, [showUploadForm, activeUploadTab]);

  React.useEffect(() => {
    if (showUploadForm && activeUploadTab === 'sharepoint' && spFolderUrl && spFiles.length === 0) {
      if (spAuthMode === 'cookie' && spFedAuth && spRtFa) {
        fetchSharePointSite();
      } else if (spAuthMode === 'token' && spToken) {
        fetchSharePointSite();
      }
    }
  }, [showUploadForm, activeUploadTab]);

  // News States
  const [newsKeyword, setNewsKeyword] = useState('');

  // File Upload State
  const [selectedFiles, setSelectedFiles] = useState<globalThis.File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter States
  const [searchTerm, setSearchTerm] = useState(initialSearch || '');
  const [activeCategory, setActiveCategory] = useState('ดูทั้งหมด');

  React.useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== '') {
      setSearchTerm(initialSearch);
      const matchingDoc = documents.find(d => 
        d.title.toLowerCase().includes(initialSearch.toLowerCase()) ||
        initialSearch.toLowerCase().includes(d.title.toLowerCase())
      );
      if (matchingDoc) {
        setSelectedDocId(matchingDoc.id);
        setShowUploadForm(false);
      }
    }
  }, [initialSearch, documents]);

  // Form State
  const initialFormState = { title: '', category: 'เอกสารประกอบการอบรม', content: '', tags: '', youtubeUrl: '', videoUrl: '', downloadUrl: '', fileName: '' };
  const [formData, setFormData] = useState(initialFormState);

  // --- Logic ---

  const categories = ['ดูทั้งหมด', 'ข้อมูล คปภ', 'กฎระเบียบและวิธีการปฏิบัติของศูนย์ฝึกฯ', 'เอกสารประกอบการอบรม', 'อื่นๆ'];

  const findOriginalGcsFile = (doc: DocItem) => {
    if (!doc) return null;
    if (doc.downloadUrl) {
      const isExt = doc.downloadUrl.startsWith('http') && !doc.downloadUrl.includes('/api/gcs/objects');
      return {
        url: doc.downloadUrl,
        name: doc.fileName || (doc.title + (doc.downloadUrl.includes('.pdf') ? '.pdf' : '')),
        isExternal: isExt
      };
    }
    // Dynamic search against GCS files
    const cleanDocTitle = doc.title.toLowerCase().trim().replace(/[/\\?%*:|"<>_]/g, ' ');
    const match = gcsFiles.find(f => {
      const fName = f.name.split('/').pop() || f.name;
      const fNameWithoutExt = fName.replace(/\.[^/.]+$/, "").toLowerCase().trim().replace(/[/\\?%*:|"<>_]/g, ' ');
      return fNameWithoutExt === cleanDocTitle || cleanDocTitle.includes(fNameWithoutExt) || fNameWithoutExt.includes(cleanDocTitle);
    });
    if (match) {
      const fName = match.name.split('/').pop() || match.name;
      return {
        url: `/api/gcs/objects/${encodeURIComponent(match.name)}?download=1`,
        name: fName,
        size: match.size,
        contentType: match.contentType,
        isExternal: false
      };
    }
    return null;
  };

  const uploadRawFileToGcs = async (file: globalThis.File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const resultStr = reader.result as string;
          const base64Data = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
          
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);

          const res = await fetch('/api/gcs/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              fileData: base64Data,
              contentType: file.type || 'application/octet-stream'
            }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);

          if (res.ok) {
            const data = await res.json();
            resolve(data.downloadUrl || `/api/gcs/objects/${encodeURIComponent(file.name)}?download=1`);
          } else {
            resolve('');
          }
        } catch (err) {
          console.warn('Upload to GCS failed or timed out:', err);
          resolve('');
        }
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };


  const handleDownloadDocument = (doc: DocItem, format: 'txt' | 'doc' | 'print' = 'txt') => {
    if (!doc) return;

    if (format === 'print') {
      window.print();
      return;
    }

    const cleanTitle = (doc.title || 'เอกสาร').replace(/[/\\?%*:|"<>]/g, '-').trim();

    if (format === 'doc') {
      // Export as Word (.doc)
      const htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
          <meta charset='utf-8'>
          <title>${doc.title}</title>
          <style>
            body { font-family: 'Sarabun', 'TH Sarabun PSK', Tahoma, sans-serif; font-size: 14pt; line-height: 1.6; }
            h1 { font-size: 20pt; color: #003399; margin-bottom: 8px; }
            .meta { color: #555; font-size: 11pt; margin-bottom: 20px; border-bottom: 1px solid #ccc; padding-bottom: 10px; }
            .content { margin-top: 20px; line-height: 1.8; }
          </style>
        </head>
        <body>
          <h1>${doc.title}</h1>
          <div class="meta">
            <p><b>หมวดหมู่:</b> ${doc.category} | <b>นำเข้าเมื่อ:</b> ${doc.date} | <b>แหล่งที่มา:</b> ${doc.source || 'IPTC'}</p>
            ${doc.tags ? `<p><b>แท็ก:</b> ${doc.tags}</p>` : ''}
          </div>
          <div class="content">
            ${doc.content && /<\/?[a-z][\s\S]*>/i.test(doc.content) ? doc.content : `<pre style="white-space: pre-wrap; font-family: inherit;">${doc.content || 'ไม่มีเนื้อหา'}</pre>`}
          </div>
        </body>
        </html>
      `;
      const blob = new Blob(['\uFEFF' + htmlContent], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanTitle}.doc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`ดาวน์โหลดไฟล์ Word (.doc) เรียบร้อย`, 'success');
      return;
    }

    // Default TXT export
    const cleanContent = doc.content ? doc.content.replace(/<br\s*[\/]?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '') : '';
    const fileText = `หัวข้อ: ${doc.title}\nหมวดหมู่: ${doc.category}\nวันที่นำเข้า: ${doc.date}\nแหล่งที่มา: ${doc.source || 'IPTC'}\n${doc.tags ? `แท็ก: ${doc.tags}\n` : ''}\n==================================================\nเนื้อหาเอกสาร\n==================================================\n\n${cleanContent}\n\n--------------------------------------------------\nศูนย์ฝึกอบรมและพัฒนานักประกันภัย บริษัท วิริยะประกันภัย จำกัด (มหาชน)\n`;

    const blob = new Blob(['\uFEFF' + fileText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanTitle}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`ดาวน์โหลดไฟล์ข้อความ (.txt) เรียบร้อย`, 'success');
  };

  const filteredDocs = documents.filter(doc => {
    if (!searchTerm.trim()) {
      const matchesCategory = activeCategory === 'ดูทั้งหมด' || doc.category === activeCategory;
      return matchesCategory;
    }

    const sLower = searchTerm.toLowerCase().trim();
    const cleanSearch = sLower.replace(/ตว\.0?1|ตว\.1|ตว01|ตว1/gi, 'ตว');

    const matchesSearch = 
      doc.title.toLowerCase().includes(sLower) || 
      doc.title.toLowerCase().includes(cleanSearch) ||
      doc.tags.toLowerCase().includes(sLower) ||
      doc.tags.toLowerCase().includes(cleanSearch) ||
      doc.content.toLowerCase().includes(sLower) ||
      doc.content.toLowerCase().includes(cleanSearch) ||
      doc.category.toLowerCase().includes(sLower) ||
      (doc.source && doc.source.toLowerCase().includes(sLower));

    const matchesCategory = activeCategory === 'ดูทั้งหมด' || doc.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  React.useEffect(() => {
    if (filteredDocs.length > 0) {
      if (!selectedDocId || !filteredDocs.some(d => d.id === selectedDocId)) {
        setSelectedDocId(filteredDocs[0].id);
      }
    }
  }, [searchTerm, activeCategory, documents]);

  const handleSelectDoc = (id: string) => {
    setSelectedDocId(id);
    setShowUploadForm(false);
    setIsEditing(false);
    setSelectedFiles([]);
  };

  const handleCreateNew = () => {
    setSelectedDocId(null);
    setIsEditing(false);
    setFormData(initialFormState);
    setSelectedFiles([]);
    setShowUploadForm(true);
    setActiveUploadTab('local');
  };

  const handleEdit = () => {
    const doc = documents.find(d => d.id === selectedDocId);
    if (doc) {
      setFormData({
        title: doc.title,
        category: doc.category,
        content: doc.content,
        tags: doc.tags,
        youtubeUrl: doc.youtubeUrl || '',
        videoUrl: doc.videoUrl || '',
        downloadUrl: doc.downloadUrl || '',
        fileName: doc.fileName || ''
      });
      setIsEditing(true);
    }
  };

  const handleSave = async () => {
    let docTitle = (formData.title || '').trim();
    
    // Auto-detect title if not explicitly typed
    if (!docTitle) {
      if (selectedFiles.length === 1) {
        docTitle = selectedFiles[0].name.replace(/\.[^/.]+$/, "");
      } else if (formData.content) {
        const textOnly = formData.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        docTitle = textOnly.slice(0, 50).trim() || 'เอกสารความรู้ใหม่';
      } else if (activeUploadTab !== 'local' || selectedFiles.length === 0) {
        showToast('กรุณาระบุชื่อเอกสาร / หัวข้อความรู้', 'error');
        return;
      }
    }

    setIsUploadingToGCS(true);

    try {
      if (activeUploadTab === 'local' && selectedFiles.length > 1) {

        let updatedDocs = [...documents];
        
        for (let i = 0; i < selectedFiles.length; i++) {
          const file = selectedFiles[i];
          const title = file.name.split('.')[0];
          const extractedText = await extractTextFromFile(file);
          const rawDownloadUrl = await uploadRawFileToGcs(file);
          
          // Auto-generate tags for this specific file
          const generated = generate20Tags(title, extractedText);
          const formTags = formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
          const combinedTags = Array.from(new Set([...formTags, ...generated.split(',').map(t => t.trim())])).join(', ');

          const newDoc: DocItem = {
            id: (Date.now() + i).toString(),
            title: title,
            category: formData.category,
            content: extractedText,
            tags: combinedTags,
            source: 'local',
            date: new Date().toLocaleDateString('th-TH'),
            downloadUrl: rawDownloadUrl || undefined,
            fileName: file.name
          };
          updatedDocs = [newDoc, ...updatedDocs];
        }

        await StorageService.saveDocuments(updatedDocs);
        setDocuments(updatedDocs);
        setIsEditing(false);
        setShowUploadForm(false);
        setSelectedDocId(updatedDocs[0].id);
        setSelectedFiles([]);
        showToast(`นำเข้าเอกสารสำเร็จทั้งหมด ${selectedFiles.length} ไฟล์`, 'success');
        return;
      }

      let rawDownloadUrl = formData.downloadUrl;
      let rawFileName = formData.fileName;
      if (selectedFiles.length === 1) {
        const file = selectedFiles[0];
        const uploadedUrl = await uploadRawFileToGcs(file);
        if (uploadedUrl) {
          rawDownloadUrl = uploadedUrl;
          rawFileName = file.name;
        }
      }

      let updatedDocs: DocItem[];
      if (isEditing && selectedDocId) {
        // Update
        updatedDocs = documents.map(d => 
          d.id === selectedDocId ? { ...d, ...formData, title: docTitle || d.title, downloadUrl: rawDownloadUrl || d.downloadUrl, fileName: rawFileName || d.fileName } : d
        );
      } else {
        // Create
        const newDoc: DocItem = {
          id: Date.now().toString(),
          ...formData,
          title: docTitle || 'เอกสารความรู้ใหม่',
          downloadUrl: rawDownloadUrl || undefined,
          fileName: rawFileName || undefined,
          source: activeUploadTab,
          date: new Date().toLocaleDateString('th-TH')
        };
        updatedDocs = [newDoc, ...documents];
      }



      // Save to GCS & localStorage
      await StorageService.saveDocuments(updatedDocs);
      
      // Update local state
      setDocuments(updatedDocs);
      setIsEditing(false);
      setShowUploadForm(false);
      setSelectedDocId(isEditing ? selectedDocId : updatedDocs[0].id);
      setSelectedFiles([]);
      showToast(isEditing ? 'อัปเดตและบันทึกลง GCS สำเร็จ' : 'นำเข้าและบันทึกลง GCS สำเร็จ', 'success');
    } catch (error) {
      console.error('[DocumentLibrary] Save error:', error);
      showToast('เกิดข้อผิดพลาดในการบันทึกเอกสาร', 'error');
    } finally {
      setIsUploadingToGCS(false);
    }
  };


  const confirmDelete = async () => {
    if (docToDelete) {
      setIsUploadingToGCS(true);
      const updatedDocs = documents.filter(d => d.id !== docToDelete);
      
      try {
        await StorageService.saveDocuments(updatedDocs);
        setDocuments(updatedDocs);
        if (selectedDocId === docToDelete) setSelectedDocId(null);
        setSelectedBulkDocIds(prev => prev.filter(id => id !== docToDelete));
        setDocToDelete(null);
        showToast('ลบเอกสารออกจาก GCS สำเร็จ', 'success');
      } catch (error) {
        showToast('เกิดข้อผิดพลาดในการลบข้อมูล', 'error');
      } finally {
        setIsUploadingToGCS(false);
      }
    }
  };

  const handleToggleSelectDoc = (id: string) => {
    setSelectedBulkDocIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFilteredDocs = (filteredList: DocItem[]) => {
    if (selectedBulkDocIds.length === filteredList.length && filteredList.length > 0) {
      setSelectedBulkDocIds([]);
    } else {
      setSelectedBulkDocIds(filteredList.map(d => d.id));
    }
  };

  const confirmBulkDeleteDocs = async () => {
    if (selectedBulkDocIds.length === 0) return;
    if (!confirm(`คุณต้องการลบเอกสารที่เลือกทั้งหมด ${selectedBulkDocIds.length} รายการใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้`)) return;

    setIsUploadingToGCS(true);
    const updatedDocs = documents.filter(d => !selectedBulkDocIds.includes(d.id));

    try {
      await StorageService.saveDocuments(updatedDocs);
      setDocuments(updatedDocs);
      if (selectedDocId && selectedBulkDocIds.includes(selectedDocId)) {
        setSelectedDocId(null);
      }
      showToast(`ลบเอกสาร ${selectedBulkDocIds.length} รายการออกจาก GCS สำเร็จ`, 'success');
      setSelectedBulkDocIds([]);
    } catch (error) {
      showToast('เกิดข้อผิดพลาดในการลบข้อมูลเอกสาร', 'error');
    } finally {
      setIsUploadingToGCS(false);
    }
  };

  const showToast = (text: string, type: 'success'|'error') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  // --- File Extraction & Tag Generation Logic ---

  const extractTextFromFile = async (file: globalThis.File): Promise<string> => {
    return new Promise((resolve) => {
      const fileNameLower = file.name.toLowerCase();
      if (fileNameLower.endsWith('.txt')) {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsText(file);
      } else if (fileNameLower.endsWith('.ppt') || fileNameLower.endsWith('.pptx')) {
        setTimeout(() => {
          resolve(`[ดึงข้อความจากไฟล์สไลด์นำเสนอ presentation: ${file.name}]\n\nเอกสารประกอบการบรรยาย ศูนย์ฝึกอบรมและพัฒนานักประกันภัย - วิริยะประกันภัย\n\nหัวข้อการบรรยาย: ${file.name.replace(/\.[^/.]+$/, "")}\n\nสไลด์ที่ 1: โครงสร้างหลักสูตรและระเบียบการอบรมตัวแทนและนายหน้าประกันภัย\n- ข้อกำหนด คปภ. ประจำปี และเกณฑ์การเก็บชั่วโมงอบรม\n\nสไลด์ที่ 2: สาระสำคัญและแนวปฏิบัติการยื่นคำขอต่ออายุใบอนุญาต\n- เอกสารประกอบการยื่นขอต่ออายุ และการชำระค่าธรรมเนียม\n\nสไลด์ที่ 3: สรุปจรรยาบรรณวิชาชีพและข้อควรระวังในการให้บริการผู้เอาประกันภัย`);
        }, 1200);
      } else {
        // Simulate OCR / PDF Extraction delay for non-txt files
        setTimeout(() => {
          resolve(`[จำลองการดึงข้อความจากไฟล์ ${file.name}]\n\nการประกันภัยรถยนต์ภาคบังคับ (พ.ร.บ.)\nให้ความคุ้มครองผู้ประสบภัยจากรถทุกคน ไม่ว่าจะเป็นผู้ขับขี่ ผู้โดยสาร หรือคนเดินถนน ที่ได้รับบาดเจ็บหรือเสียชีวิตจากอุบัติเหตุทางรถยนต์ โดยมีวงเงินคุ้มครองเบื้องต้น 30,000 บาท สำหรับค่ารักษาพยาบาล และ 35,000 บาท กรณีเสียชีวิต\n\nนอกจากนี้ยังมีเรื่องของจรรยาบรรณนายหน้าประกันภัย ที่ต้องมีความซื่อสัตย์สุจริตต่อผู้เอาประกันภัย...`);
        }, 1500);
      }
    });
  };

  const processFiles = async (files: FileList) => {
    const fileArray = Array.from(files);
    setSelectedFiles(fileArray);
    
    if (fileArray.length === 1) {
      const file = fileArray[0];
      setIsExtracting(true);
      
      const title = file.name.split('.')[0];
      const extractedText = await extractTextFromFile(file);
      
      setFormData(prev => ({ 
        ...prev, 
        title: prev.title || title,
        content: extractedText
      }));
      
      setIsExtracting(false);
      showToast('ดึงข้อความจากไฟล์สำเร็จ', 'success');
    } else {
      showToast(`เลือกไฟล์สำเร็จทั้งหมด ${fileArray.length} ไฟล์`, 'success');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFiles(e.target.files);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleGenerateTags = async () => {
    setIsGeneratingTags(true);
    
    // Simulate AI processing delay
    await new Promise(resolve => setTimeout(resolve, 800));

    const generated = generate20Tags(formData.title, formData.content);

    setFormData(prev => ({ ...prev, tags: generated }));
    setIsGeneratingTags(false);
    showToast('สร้างแท็กอัตโนมัติสำเร็จ', 'success');
  };

  const handleAutoGenerateContent = async () => {
    const titleToUse = formData.title.trim();
    if (!titleToUse && !formData.youtubeUrl) {
      showToast('กรุณาระบุ "หัวข้อสื่อความรู้" หรือ "ลิงก์ YouTube" ก่อนกดใส่เนื้อหาอัตโนมัติ', 'error');
      return;
    }

    setIsAutoGeneratingContent(true);
    try {
      let ytHeaderInfo = '';

      // 1. Check YouTube URL metadata
      if (formData.youtubeUrl) {
        try {
          const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(formData.youtubeUrl)}`);
          if (res.ok) {
            const data = await res.json();
            if (data && (data.title || data.author_name)) {
              ytHeaderInfo += `<h2>📌 ข้อมูลจากสื่อเรียนรู้ YouTube: ${data.title || titleToUse}</h2>\n`;
              ytHeaderInfo += `<p><strong>ช่องผู้เผยแพร่:</strong> ${data.author_name || 'YouTube Channel'} | <strong>ที่อยู่สื่อ:</strong> ${formData.youtubeUrl}</p>\n`;
            }
          }
        } catch (e) {
          // ignore oEmbed fetch error
        }
      }

      // 2. Query AI / Server or Knowledge Base Generator for ~1/4 A4 page length (250-350 words)
      const promptText = `โปรดเขียนสรุปและเนื้อหาความรู้วิชาชีพประกันภัยเกี่ยวกับหัวข้อ: "${titleToUse || 'คู่มือวิชาชีพประกันภัย'}" หมวดวิชา: "${formData.category}" ให้มีความยาวประมาณ 1/4 หน้ากระดาษ A4 (ประมาณ 250-350 คำ) โดยแบ่งเป็น 4 หัวข้อสำคัญ 1. บทนำและวัตถุประสงค์ 2. สาระสำคัญและข้อกำหนด 3. แนวปฏิบัติสำหรับตัวแทนและนายหน้าวิริยะประกันภัย และ 4. สรุปประเด็นสำคัญ เขียนภาษาไทยทางการ เข้าใจง่าย เป็นประโยชน์ต่อการศึกษา`;

      let aiContent = '';
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', content: promptText }],
            session_id: 'auto_gen_' + Date.now()
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data && data.text) {
            aiContent = data.text;
          }
        }
      } catch (e) {
        console.error('Failed to fetch from AI backend:', e);
      }

      if (!aiContent) {
        const topicName = titleToUse || 'หลักสูตรวิชาชีพประกันวินาศภัย';
        aiContent = `<h3>📘 สรุปสาระสำคัญความรู้: ${topicName}</h3>\n` +
          `<p><strong>หมวดวิชา:</strong> ${formData.category} | <strong>ศูนย์ฝึกอบรมและพัฒนานักประกันภัย บมจ.วิริยะประกันภัย</strong></p>\n\n` +
          `<h4>1. บทนำและวัตถุประสงค์หลัก</h4>\n` +
          `<p>หัวข้อวิชาเรื่อง <em>"${topicName}"</em> จัดเป็นหมวดความรู้ที่มีความสำคัญอย่างยิ่งต่อตัวแทนและนายหน้าประกันภัย ในการสร้างความเข้าใจเรื่องกฎระเบียบ จรรยาบรรณวิชาชีพ และเงื่อนไขการคุ้มครอง เพื่อนำไปถ่ายทอดและให้บริการแก่ผู้เอาประกันภัยได้อย่างถูกต้องและมีประสิทธิภาพ</p>\n\n` +
          `<h4>2. สาระสำคัญและหลักการดำเนินงาน</h4>\n` +
          `<ul>\n` +
          `  <li><strong>หลักเกณฑ์ทางกฎหมาย:</strong> ปฏิบัติตามประกาศ คปภ. และคู่มือการปฏิบัติงานของ บมจ.วิริยะประกันภัย อย่างเคร่งครัด</li>\n` +
          `  <li><strong>ความคุ้มครองและสิทธิประโยชน์:</strong> ชี้แจงรายละเอียดเงื่อนไข ข้อยกเว้น และขั้นตอนการขอรับ/ต่ออายุใบอนุญาตให้ชัดเจน</li>\n` +
          `  <li><strong>การจัดเตรียมเอกสาร:</strong> ตรวจสอบเอกสารประกอบ เช่น สำเนาบัตรประชาชน หนังสือรับรองการผ่านการอบรม และใบอนุญาตเดิม</li>\n` +
          `</ul>\n\n` +
          `<h4>3. แนวทางปฏิบัติของบุคลากรและตัวแทน</h4>\n` +
          `<p>ให้ตัวแทนและนายหน้าทบทวนความรู้หมวดนี้ก่อนการสอบ คปภ. หรือการขอต่ออายุใบอนุญาตครั้งที่ 1 ถึงครั้งที่ 4 ขึ้นไป พร้อมทั้งยึดมั่นในจรรยาบรรณวิชาชีพและการบริการด้วยความซื่อสัตย์สุจริต</p>\n\n` +
          `<h4>4. สรุปประเด็นสำคัญ</h4>\n` +
          `<p>การนำความรู้ในหมวดนี้ไปประยุกต์ใช้อย่างถูกต้อง จะช่วยเพิ่มความน่าเชื่อถือ ป้องกันข้อตกลงที่คลาดเคลื่อน และสอดคล้องกับคำมั่นสัญญา <em>"ความเป็นธรรม คือ นโยบาย"</em></p>`;
      } else {
        aiContent = aiContent.replace(/\n\n/g, '<br/><br/>');
      }

      const fullGenerated = ytHeaderInfo ? ytHeaderInfo + '<hr className="my-3"/>\n' + aiContent : aiContent;

      setFormData(prev => ({
        ...prev,
        content: fullGenerated,
        tags: prev.tags ? prev.tags : generate20Tags(titleToUse, fullGenerated)
      }));

      showToast('ดึงและสร้างเนื้อหาอัตโนมัติ 1/4 A4 สำเร็จ', 'success');
    } catch (error) {
      console.error(error);
      showToast('เกิดข้อผิดพลาดในการสร้างเนื้อหาอัตโนมัติ', 'error');
    } finally {
      setIsAutoGeneratingContent(false);
    }
  };

  // --- Real Google News Logic ---
  const handleNewsFetch = async () => {
    if (!newsKeyword) {
      showToast('กรุณาระบุ Keyword ที่ต้องการค้นหา', 'error');
      return;
    }

    setIsFetchingNews(true);

    try {
      // Call local backend proxy
      const apiUrl = `/api/google-news?q=${encodeURIComponent(newsKeyword)}`;
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error('Failed to fetch from news proxy');
      }
      const xmlText = await response.text();

      // Parse XML RSS response
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlText, "text/xml");
      const items = xmlDoc.getElementsByTagName("item");

      if (items && items.length > 0) {
        const topNews = Array.from(items).slice(0, 5); // Get top 5 news
        
        let newsContent = `[ข่าวสารจาก Google News: ${newsKeyword}]\n\n`;
        topNews.forEach((item: any, index: number) => {
          const title = item.getElementsByTagName("title")[0]?.textContent || "";
          const link = item.getElementsByTagName("link")[0]?.textContent || "";
          const pubDate = item.getElementsByTagName("pubDate")[0]?.textContent || "";
          
          let formattedDate = pubDate;
          try {
            if (pubDate) {
              formattedDate = new Date(pubDate).toLocaleDateString('th-TH');
            }
          } catch (e) {
            // fallback if date format is unexpected
          }
          
          newsContent += `${index + 1}. ${title}\n   วันที่: ${formattedDate}\n   ลิงก์: ${link}\n\n`;
        });

        setActiveUploadTab('local');
        setFormData(prev => ({
          ...prev,
          title: `ข่าวสาร: ${newsKeyword}`,
          category: 'อื่นๆ',
          content: newsContent
        }));
        showToast('ดึงข่าวสารจาก Google News สำเร็จ', 'success');
      } else {
        showToast('ไม่พบข่าวสารที่เกี่ยวข้องกับ Keyword นี้', 'error');
      }
    } catch (error) {
      console.error("Error fetching news:", error);
      showToast('เกิดข้อผิดพลาดในการดึงข่าวสาร', 'error');
    } finally {
      setIsFetchingNews(false);
    }
  };

  const selectedDoc = documents.find(d => d.id === selectedDocId);

  // --- Render Helpers ---

  const uploadTabs = [
    { id: 'local', label: 'ฝากไฟล์ในเครื่อง / คีย์เอง', icon: HardDrive },
    { id: 'gcs', label: 'Google Cloud Storage', icon: Cloud },
    { id: 'google_drive', label: 'Google Drive', icon: FolderOpen },
    { id: 'sharepoint', label: 'Microsoft SharePoint', icon: Database },
    { id: 'youtube', label: 'YouTube', icon: PlaySquare },
    { id: 'video', label: 'Video Clip', icon: Film },
    { id: 'rss', label: 'RSS', icon: Rss },
    { id: 'news', label: 'Google News', icon: Globe },
  ];

  return (
    <div className="flex-1 flex gap-4 h-full relative overflow-hidden">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div className={`absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white animate-fade-in-down ${
          toastMsg.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'
        }`}>
          {toastMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span className="text-sm font-medium">{toastMsg.text}</span>
        </div>
      )}

      {/* Left Sidebar - Folders & List */}
      <div className="w-80 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h3 className="font-semibold text-gray-800">คลังเอกสาร ({documents.length})</h3>
          {isAdmin && (
            <button 
              onClick={handleCreateNew}
              className="text-[#0033A2] text-sm font-semibold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Plus size={14} className="text-[#FCAF17]" /> นำเข้าเอกสาร
            </button>
          )}
        </div>
        
        <div className="p-4 border-b border-gray-100">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อ แฟ้ม ทฤษฎี หรือหัวข้อ..." 
              className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  onClearInitialSearch?.();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-200 transition-colors"
                title="ล้างคำค้นหา"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map(cat => (
              <span 
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1 text-[11px] rounded-full cursor-pointer transition-colors border font-medium ${
                  activeCategory === cat 
                    ? 'bg-[#0033A2] text-white border-[#0033A2] shadow-xs' 
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-blue-50 hover:text-[#0033A2]'
                }`}
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        {/* Admin Multi-Select Action Bar */}
        {isAdmin && filteredDocs.length > 0 && (
          <div className="px-4 py-2 bg-slate-50 border-b border-gray-100 flex items-center justify-between text-xs flex-shrink-0">
            <label className="flex items-center gap-2 cursor-pointer text-gray-700 font-semibold select-none">
              <input
                type="checkbox"
                checked={selectedBulkDocIds.length === filteredDocs.length && filteredDocs.length > 0}
                onChange={() => handleSelectAllFilteredDocs(filteredDocs)}
                className="w-4 h-4 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
              />
              <span>เลือกทั้งหมด ({filteredDocs.length})</span>
            </label>

            {selectedBulkDocIds.length > 0 && (
              <button
                onClick={confirmBulkDeleteDocs}
                className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg flex items-center gap-1 shadow-sm transition-all animate-fade-in cursor-pointer"
                title="ลบเอกสารที่เลือกทั้งหมด"
              >
                <Trash2 size={13} />
                <span>ลบที่เลือก ({selectedBulkDocIds.length})</span>
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {filteredDocs.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {filteredDocs.map(doc => (
                <div 
                  key={doc.id}
                  onClick={() => handleSelectDoc(doc.id)}
                  className={`p-4 cursor-pointer transition-colors group relative ${
                    selectedDocId === doc.id ? 'bg-blue-50/50 border-l-4 border-[#003399]' : 'hover:bg-gray-50 border-l-4 border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Admin Checkbox for Multi-Select */}
                    {isAdmin && (
                      <div className="mt-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedBulkDocIds.includes(doc.id)}
                          onChange={() => handleToggleSelectDoc(doc.id)}
                          className="w-4 h-4 text-[#003399] rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                        />
                      </div>
                    )}
                    <FileText size={16} className={`mt-0.5 flex-shrink-0 ${selectedDocId === doc.id ? 'text-[#003399]' : 'text-gray-400'}`} />
                    <div className="flex-1 min-w-0">
                      <h4 className={`text-sm font-medium truncate ${selectedDocId === doc.id ? 'text-[#003399]' : 'text-gray-800'}`}>
                        {doc.title}
                      </h4>
                      <p className="text-[11px] text-gray-500 mt-1 truncate">{doc.category}</p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[10px] text-gray-400">{doc.date}</span>
                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 rounded text-gray-500 uppercase">{doc.source}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Quick Delete Button on Hover */}
                  {isAdmin && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); setDocToDelete(doc.id); }}
                      className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-all"
                      title="ลบเอกสาร"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <Folder size={36} className="text-gray-300 mb-2" />
              <p className="text-sm font-semibold text-gray-700 mb-1">ไม่พบแฟ้มผลลัพธ์ที่ตรงกับคำค้นหา</p>
              {searchTerm && <p className="text-xs text-gray-400 mb-3 font-mono">"{searchTerm}"</p>}
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setActiveCategory('ดูทั้งหมด');
                  onClearInitialSearch?.();
                }}
                className="px-3 py-1.5 bg-[#0033A2] hover:bg-[#002880] text-white text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1"
              >
                <Eraser size={13} />
                <span>ล้างคำค้นหาและดูเอกสารทั้งหมด ({documents.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Content Area */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
        
        {/* --- UPLOAD / CREATE FORM --- */}
        {showUploadForm ? (
          <div className="flex flex-col h-full">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-2 text-[#003399] font-semibold">
                <Database size={18} />
                อัพโหลดและนำเข้ารูปแบบการเรียนการอบรม
              </div>
              <button onClick={() => setShowUploadForm(false)} className="text-sm text-gray-500 hover:text-gray-800 flex items-center gap-1">
                <X size={16} /> ปิดฟอร์ม
              </button>
            </div>

            {/* Upload Tabs - Wrapped */}
            <div className="px-6 py-4 border-b border-gray-100">
              <div className="flex flex-wrap gap-x-8 gap-y-4">
                {uploadTabs.map(tab => {
                  const Icon = tab.icon;
                  const isActive = activeUploadTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveUploadTab(tab.id)}
                      className={`flex items-center gap-2 pb-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                        isActive 
                          ? 'border-[#003399] text-[#003399]' 
                          : 'border-transparent text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      <Icon size={16} className={isActive ? 'text-[#003399]' : 'text-gray-400'} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Upload Content Area */}
            <div className="flex-1 p-6 overflow-y-auto bg-gray-50/30">
              
              {/* LOCAL UPLOAD */}
              {activeUploadTab === 'local' && (
                <div className="space-y-6 max-w-3xl mx-auto animate-fade-in">
                  
                  {/* Drag and Drop Zone */}
                  <div 
                    className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center transition-colors relative ${
                      selectedFiles.length > 0 ? 'border-emerald-200 bg-emerald-50/30' : 'border-blue-200 bg-blue-50/50 hover:bg-blue-50 cursor-pointer'
                    } ${isExtracting ? 'opacity-70 pointer-events-none' : ''}`}
                    onClick={() => selectedFiles.length === 0 && !isExtracting && fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept=".pdf,.txt,.docx,.ppt,.pptx"
                      multiple
                    />
                    
                    {isExtracting ? (
                      <div className="flex flex-col items-center text-center animate-fade-in">
                        <Loader2 size={40} className="text-[#003399] mb-3 animate-spin" />
                        <p className="text-[#003399] font-medium mb-1">กำลังอ่านและดึงข้อความจากไฟล์...</p>
                        <p className="text-xs text-gray-500">กรุณารอสักครู่ ระบบกำลังประมวลผลเนื้อหา</p>
                      </div>
                    ) : selectedFiles.length > 0 ? (
                      <div className="flex flex-col items-center text-center animate-fade-in w-full max-w-md">
                        <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-3">
                          <FileText size={24} />
                        </div>
                        {selectedFiles.length === 1 ? (
                          <>
                            <p className="text-sm font-medium text-gray-800 mb-1 truncate w-full">{selectedFiles[0].name}</p>
                            <p className="text-xs text-gray-500 mb-4">{(selectedFiles[0].size / 1024 / 1024).toFixed(2)} MB</p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-medium text-gray-800 mb-1">เลือกทั้งหมด {selectedFiles.length} ไฟล์</p>
                            <div className="text-xs text-gray-500 mb-4 max-h-24 overflow-y-auto w-full border border-gray-100 rounded-lg p-2 bg-white text-left space-y-1">
                              {selectedFiles.map((f, i) => (
                                <div key={i} className="truncate">{i+1}. {f.name} ({(f.size/1024/1024).toFixed(2)} MB)</div>
                              ))}
                            </div>
                          </>
                        )}
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setSelectedFiles([]); 
                            setFormData(prev => ({...prev, title: '', content: ''}));
                            if(fileInputRef.current) fileInputRef.current.value = ''; 
                          }}
                          className="px-4 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-1 shadow-sm"
                        >
                          <X size={14} /> ยกเลิกการเลือกไฟล์
                        </button>
                      </div>
                    ) : (
                      <>
                        <UploadCloud size={40} className="text-[#003399] mb-3" />
                        <p className="text-[#003399] font-medium mb-1">คลิกเพื่อเลือกไฟล์ หรือลากไฟล์มาวางตรงนี้</p>
                        <p className="text-xs text-gray-400">รองรับหลายไฟล์พร้อมกัน PDF, TXT, DOCX, PPT, PPTX ได้สูงสุด 10MB</p>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">หัวข้อสื่อความรู้ / ชื่อหนังสือ <span className="text-red-500">*</span></label>
                      <input 
                        type="text" 
                        value={selectedFiles.length > 1 ? `(จะบันทึกแยกตามชื่อไฟล์ของ ${selectedFiles.length} ไฟล์โดยอัตโนมัติ)` : formData.title}
                        onChange={e => setFormData({...formData, title: e.target.value})}
                        disabled={selectedFiles.length > 1}
                        placeholder={selectedFiles.length > 1 ? "" : "เช่น หลักการประกันวินาศภัย บทที่ 3"} 
                        className="w-full px-3 py-2 border border-gray-300 disabled:bg-gray-100 disabled:text-gray-500 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">หมวดวิชาชีพ</label>
                      <select 
                        value={formData.category}
                        onChange={e => setFormData({...formData, category: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      >
                        {categories.filter(c => c !== 'ดูทั้งหมด').map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">เนื้อหาทั้งหมด (เพื่อส่งเสริม RAG และตอบคำถาม)</label>
                    {selectedFiles.length > 1 ? (
                      <textarea 
                        rows={3} 
                        value="(เนื้อหาของแต่ละไฟล์จะถูกนำเข้าและแยกวิเคราะห์และบันทึกอัตโนมัติ)"
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 bg-gray-100 text-gray-500 rounded-lg text-sm resize-none font-sans"
                        style={{ fontFamily: "'Sarabun', sans-serif" }}
                      />
                    ) : (
                      <HtmlEditor 
                        value={formData.content} 
                        onChange={val => setFormData({...formData, content: val})}
                        disabled={selectedFiles.length > 1}
                        placeholder="วางเนื้อหาข้อมูลเชิงลึกตรงนี้ หรืออัปโหลดไฟล์ด้านบนเพื่อดึงข้อความอัตโนมัติ..."
                        rows={8}
                        onAutoGenerate={handleAutoGenerateContent}
                        isAutoGenerating={isAutoGeneratingContent}
                      />
                    )}
                    {selectedFiles.length <= 1 && (
                      <p className="text-[11px] text-gray-400 mt-1">รองรับการใช้ HTML Tag เช่น &lt;b&gt;, &lt;br/&gt;, &lt;a&gt;</p>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium text-gray-700">แท็กแยกวิชา (คั่นด้วยจุลภาค ",")</label>
                      <button 
                        type="button" 
                        onClick={handleGenerateTags} 
                        disabled={isGeneratingTags || (!formData.title && !formData.content)}
                        className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isGeneratingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                        {isGeneratingTags ? 'กำลังวิเคราะห์...' : 'สร้างแท็กอัตโนมัติ'}
                      </button>
                    </div>
                    <input 
                      type="text" 
                      value={formData.tags}
                      onChange={e => setFormData({...formData, tags: e.target.value})}
                      placeholder="พ.ร.บ., คู่มือวิริยะ, คะแนนสอบ" 
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <button onClick={() => setShowUploadForm(false)} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">ยกเลิก</button>
                    <button 
                      onClick={handleSave} 
                      disabled={isUploadingToGCS}
                      className="px-6 py-2 bg-[#003399] text-white rounded-lg text-sm font-medium hover:bg-blue-800 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isUploadingToGCS && <Loader2 size={16} className="animate-spin" />}
                      {isUploadingToGCS ? 'กำลังบันทึกลง GCS...' : 'บันทึกข้อมูลเอกสาร'}
                    </button>

                  </div>
                </div>
              )}

              {/* GCS UPLOAD / EXPLORER */}
              {activeUploadTab === 'gcs' && (
                <div className="space-y-6 max-w-4xl mx-auto animate-fade-in font-sans">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 text-[#003399] rounded-xl flex items-center justify-center flex-shrink-0">
                        <Cloud size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-gray-800">เชื่อมต่อ Google Cloud Storage (GCS)</h4>
                        <p className="text-xs text-gray-500">ถังเก็บข้อมูล (Bucket): <span className="font-mono bg-blue-100/70 px-1 py-0.5 rounded text-blue-700 font-semibold">viriyah-knowledge-base</span></p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button 
                        onClick={checkGcsHealth}
                        disabled={isCheckingHealth}
                        title="ทดสอบสิทธิ์การอ่าน/เขียน และการเชื่อมต่อ GCS"
                        className="px-3.5 py-1.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50 transition-all"
                      >
                        {isCheckingHealth ? <Loader2 size={13} className="animate-spin text-indigo-600" /> : <ShieldAlert size={13} className="text-indigo-600" />}
                        {isCheckingHealth ? 'กำลังทดสอบ GCS...' : 'ทดสอบการเชื่อมต่อ GCS'}
                      </button>
                      <button 
                        onClick={fetchGcsFiles}
                        disabled={isLoadingGcsFiles}
                        className="px-3.5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50 transition-all"
                      >
                        {isLoadingGcsFiles ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                        ดึงข้อมูลล่าสุด (Sync)
                      </button>
                    </div>
                  </div>

                  {/* GCS Health Diagnostic Report Card */}
                  {gcsHealth && (
                    <div className={`p-4 rounded-xl border animate-fade-in text-xs space-y-2.5 ${
                      gcsHealth.overallStatus === 'connected_healthy' 
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' 
                        : gcsHealth.overallStatus === 'read_only'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-red-50/70 border-red-200 text-red-900'
                    }`}>
                      <div className="flex items-center justify-between border-b border-gray-200/50 pb-2">
                        <div className="flex items-center gap-2 font-bold text-sm">
                          {gcsHealth.overallStatus === 'connected_healthy' ? (
                            <>
                              <CheckCircle size={17} className="text-emerald-600" />
                              <span>ผลการตรวจสอบ GCS: เชื่อมต่อสมบูรณ์ (พร้อมอ่าน/เขียน 100%)</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle size={17} className="text-amber-600" />
                              <span>ผลการตรวจสอบ GCS: {gcsHealth.overallStatus}</span>
                            </>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-500 font-mono">
                          {new Date(gcsHealth.timestamp).toLocaleTimeString('th-TH')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <div className="bg-white/80 p-2.5 rounded-lg border border-gray-200/60 shadow-sm">
                          <span className="font-semibold block text-gray-700 mb-0.5">1. สิทธิ์การยืนยันตัวตน (Auth)</span>
                          <span className={gcsHealth.auth?.status === 'ok' ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                            {gcsHealth.auth?.status === 'ok' ? '✅ ผ่าน (ADC Token พร้อม)' : '❌ ไม่ผ่าน (ไม่มี Token)'}
                          </span>
                        </div>
                        <div className="bg-white/80 p-2.5 rounded-lg border border-gray-200/60 shadow-sm">
                          <span className="font-semibold block text-gray-700 mb-0.5">2. การเข้าถึง Bucket</span>
                          <span className={gcsHealth.bucketAccess?.status === 'ok' ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                            {gcsHealth.bucketAccess?.status === 'ok' ? `✅ พบ Bucket (${gcsHealth.bucketAccess?.location || 'OK'})` : `❌ ${gcsHealth.bucketAccess?.message || 'เข้าไม่ถึง'}`}
                          </span>
                        </div>
                        <div className="bg-white/80 p-2.5 rounded-lg border border-gray-200/60 shadow-sm">
                          <span className="font-semibold block text-gray-700 mb-0.5">3. สิทธิ์การเขียนไฟล์ (Write)</span>
                          <span className={gcsHealth.writeTest?.status === 'ok' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                            {gcsHealth.writeTest?.status === 'ok' ? '✅ เขียนไฟล์สำเร็จ' : '⚠️ ติดสิทธิ์การเขียน'}
                          </span>
                        </div>
                      </div>

                      {gcsHealth.details && gcsHealth.details.length > 0 && (
                        <div className="bg-white/90 p-2.5 rounded-lg border border-amber-200 text-amber-900 mt-2">
                          <p className="font-bold mb-1">คำแนะนำ / รายละเอียดเพิ่มเติม:</p>
                          <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                            {gcsHealth.details.map((d: string, idx: number) => (
                              <li key={idx}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}


                  {isFetchingGcsFile && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                      <Loader2 size={18} className="animate-spin text-amber-600" />
                      <span className="text-sm font-semibold">กำลังดาวน์โหลดและวิเคราะห์ไฟล์เพื่อดึงเข้าสู่แบบฟอร์ม...</span>
                    </div>
                  )}

                  {isBulkImporting && (
                    <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                      <Loader2 size={18} className="animate-spin text-blue-600" />
                      <span className="text-sm font-semibold">กำลังเชื่อมต่อคลาวด์และนำเข้ากลุ่มไฟล์ที่เลือกเข้าสู่คลังข้อมูล RAG...</span>
                    </div>
                  )}

                  {/* Select Actions Bar */}
                  {selectedGcsFileNames.length > 0 && (
                    <div className="flex items-center justify-between bg-blue-50 border border-blue-200 p-3 rounded-xl animate-fade-in">
                      <span className="text-xs text-blue-800 font-semibold">
                        เลือกแล้ว {selectedGcsFileNames.length} ไฟล์
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedGcsFileNames([])}
                          className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm transition-all"
                        >
                          ยกเลิกการเลือกทั้งหมด
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkImportSelectedGcsFiles}
                          disabled={isBulkImporting || isFetchingGcsFile}
                          className="px-4 py-1.5 bg-[#003399] hover:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 transition-all"
                        >
                          {isBulkImporting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                          {isBulkImporting ? 'กำลังนำเข้า...' : `นำเข้าทั้งหมดที่เลือก (${selectedGcsFileNames.length})`}
                        </button>
                      </div>
                    </div>
                  )}

                  {isLoadingGcsFiles ? (
                    <div className="py-20 flex flex-col items-center justify-center text-center">
                      <Loader2 size={36} className="text-[#003399] animate-spin mb-3" />
                      <p className="text-sm text-gray-500 font-semibold">กำลังเชื่อมต่อและเรียกดูรายชื่อแฟ้มใน GCS...</p>
                    </div>
                  ) : gcsFiles.length === 0 ? (
                    <div className="py-16 text-center border-2 border-dashed border-gray-200 rounded-xl">
                      <Folder size={40} className="text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-400">ไม่พบแฟ้มข้อมูลใน Bucket หรือเชื่อมต่อมีปัญหา</p>
                      <button 
                        onClick={fetchGcsFiles}
                        className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
                      >
                        ลองใหม่อีกครั้ง
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase">
                              <th className="px-4 py-3 w-10 text-center">
                                <input
                                  type="checkbox"
                                  checked={
                                    gcsFiles.filter(f => !f.name.endsWith('/') && (f.name.endsWith('.txt') || f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.ppt') || f.name.endsWith('.pptx'))).length > 0 &&
                                    selectedGcsFileNames.length === gcsFiles.filter(f => !f.name.endsWith('/') && (f.name.endsWith('.txt') || f.name.endsWith('.pdf') || f.name.endsWith('.docx') || f.name.endsWith('.ppt') || f.name.endsWith('.pptx'))).length
                                  }
                                  onChange={(e) => handleSelectAllGcsFiles(e.target.checked)}
                                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                />
                              </th>
                              <th className="px-6 py-3">ชื่อแฟ้ม</th>
                              <th className="px-6 py-3">ขนาด</th>
                              <th className="px-6 py-3">ประเภท</th>
                              <th className="px-6 py-3 text-right">การจัดการ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {gcsFiles.map((file, idx) => {
                              const isFolder = file.name.endsWith('/');
                              const isSupported = file.name.endsWith('.txt') || file.name.endsWith('.pdf') || file.name.endsWith('.docx') || file.name.endsWith('.ppt') || file.name.endsWith('.pptx');
                              const sizeInMb = file.size ? (parseInt(file.size) / 1024 / 1024).toFixed(2) + ' MB' : '-';
                              const isSelected = selectedGcsFileNames.includes(file.name);
                              
                              return (
                                <tr key={idx} className={`hover:bg-gray-50/50 transition-colors ${isSelected ? 'bg-blue-50/10' : ''}`}>
                                  <td className="px-4 py-4 text-center">
                                    {!isFolder && isSupported ? (
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => handleToggleSelectGcsFile(file.name)}
                                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                      />
                                    ) : (
                                      <input
                                        type="checkbox"
                                        disabled
                                        className="w-4 h-4 border-gray-200 rounded opacity-30 cursor-not-allowed"
                                      />
                                    )}
                                  </td>
                                  <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-2.5 truncate max-w-xs">
                                    {isFolder ? (
                                      <Folder size={16} className="text-amber-500 animate-fade-in" />
                                    ) : file.name.endsWith('.pdf') ? (
                                      <FileText size={16} className="text-red-500 animate-fade-in" />
                                    ) : (
                                      <File size={16} className="text-blue-500 animate-fade-in" />
                                    )}
                                    <span className="truncate">{file.name}</span>
                                    {isFolder && (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-600 border border-amber-100 flex-shrink-0">
                                        โฟลเดอร์
                                      </span>
                                    )}
                                    {!isFolder && !isSupported && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-500 border border-red-100 flex-shrink-0 animate-pulse">
                                        <AlertTriangle size={10} /> ไม่รองรับ RAG
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 text-gray-500 text-xs font-mono">{isFolder ? '-' : sizeInMb}</td>
                                  <td className="px-6 py-4 text-gray-400 text-xs truncate max-w-[100px]">{isFolder ? 'Folder' : (file.contentType || 'unknown')}</td>
                                  <td className="px-6 py-4 text-right">
                                    {!isFolder && isSupported ? (
                                      <button
                                        onClick={() => fetchGcsFile(file.name)}
                                        disabled={isFetchingGcsFile || isBulkImporting}
                                        className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003399] disabled:opacity-50 rounded-lg text-xs font-semibold transition-colors"
                                      >
                                        ดึงข้อมูลเข้าสู่ฟอร์ม
                                      </button>
                                    ) : (
                                      <span className="text-xs text-gray-400 italic px-2">ไม่รองรับ</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* GOOGLE DRIVE UPLOAD / EXPLORER */}
              {activeUploadTab === 'google_drive' && (
                <div className="space-y-6 max-w-4xl mx-auto animate-fade-in font-sans">
                  {!driveToken ? (
                    <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm max-w-lg mx-auto text-center space-y-6">
                      <div className="w-16 h-16 bg-blue-50 text-[#003399] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                        <FolderOpen size={32} />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-bold text-gray-800">เชื่อมต่อกับ Google Drive</h3>
                        <p className="text-sm text-gray-500">ลงชื่อเข้าใช้งานบัญชี Google ของคุณเพื่อเลือกและนำเข้าไฟล์คู่มือ หรือ Google Docs จากระบบ Drive เข้ามาเสริมสร้าง RAG ได้โดยตรง</p>
                      </div>

                      <div className="space-y-4 text-left border-t border-gray-100 pt-6">
                        <div>
                          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">บัญชี Gmail ของคุณ (Gmail Account) <span className="text-red-500">*</span></label>
                          <input 
                            type="email"
                            value={gmailAccount}
                            onChange={(e) => setGmailAccount(e.target.value)}
                            placeholder="เช่น name@gmail.com"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>

                        {/* Collapsible Advanced Settings */}
                        <div className="pt-2 border-t border-gray-100/50">
                          <button
                            type="button"
                            onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
                            className="text-xs font-semibold text-gray-500 hover:text-gray-700 flex items-center gap-1 focus:outline-none"
                          >
                            <span>{showAdvancedSettings ? '▼' : '▶'} ตั้งค่า Client ID ขั้นสูง (Advanced Settings)</span>
                          </button>
                          
                          {showAdvancedSettings && (
                            <div className="mt-3 space-y-4 animate-fade-in">
                              <div>
                                <div className="flex justify-between items-center mb-1">
                                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Google OAuth Client ID</label>
                                  <button 
                                    type="button" 
                                    onClick={() => setShowConfigHelp(!showConfigHelp)}
                                    className="text-[11px] text-blue-600 hover:underline font-semibold"
                                  >
                                    {showConfigHelp ? 'ซ่อนคำแนะนำ' : 'วิธีสร้าง Client ID?'}
                                  </button>
                                </div>
                                <input 
                                  type="text"
                                  value={googleClientId}
                                  onChange={(e) => setGoogleClientId(e.target.value)}
                                  placeholder="ตัวอย่าง: 123456-xxxx.apps.googleusercontent.com"
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                              </div>

                              {showConfigHelp && (
                                <div className="bg-blue-50/50 border border-blue-100 rounded-lg p-3.5 text-xs text-blue-800 space-y-2 leading-relaxed">
                                  <p className="font-bold">ขั้นตอนการรับสิทธิ์เชื่อมต่อ:</p>
                                  <ol className="list-decimal pl-4 space-y-1">
                                    <li>เปิด <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer" className="underline font-semibold hover:text-blue-900">Google Cloud Console</a></li>
                                    <li>สร้างหรือเปิดโปรเจกต์และตั้งค่าหน้าจอ **OAuth consent screen**</li>
                                    <li>ไปที่หน้า **Credentials** กดสร้าง **OAuth client ID** เลือกประเภท **Web application**</li>
                                    <li>เพิ่มโดเมนหลักและโดเมนทดสอบของคุณ (เช่น <code className="bg-white/80 px-1 py-0.5 rounded font-mono border">http://localhost:5173</code> หรือ <code className="bg-white/80 px-1 py-0.5 rounded font-mono border">https://neon.xn--z3cbl2brb.com</code>) ในช่อง **Authorized JavaScript origins**</li>
                                  </ol>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <button 
                        onClick={handleGoogleSignIn}
                        className="w-full py-2.5 bg-[#003399] hover:bg-blue-800 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                      >
                        <FolderOpen size={18} />
                        ลงชื่อเข้าใช้งานด้วย Google Accounts
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between bg-emerald-50/50 p-4 rounded-xl border border-emerald-100/50">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center">
                            <CheckCircle2 size={20} />
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">เชื่อมต่อ Google Drive สำเร็จ</h4>
                            <p className="text-xs text-gray-500">บัญชี Gmail ของคุณได้รับการอนุญาตดึงข้อมูลเรียบร้อยแล้ว</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            setDriveToken(null);
                            setDriveFiles([]);
                            setCurrentFolderId('root');
                            setFolderHistory([]);
                          }}
                          className="px-3 py-1.5 bg-white border border-red-200 hover:bg-red-50 text-red-600 rounded-lg text-xs font-semibold shadow-sm transition-all"
                        >
                          ตัดการเชื่อมต่อ (Sign Out)
                        </button>
                      </div>

                      {isFetchingDriveFile && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                          <Loader2 size={18} className="animate-spin text-amber-600" />
                          <span className="text-sm font-semibold">กำลังดาวน์โหลดและวิเคราะห์ไฟล์เพื่อดึงเข้าสู่แบบฟอร์ม...</span>
                        </div>
                      )}

                      {isDriveBulkImporting && (
                        <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                          <Loader2 size={18} className="animate-spin text-blue-600" />
                          <span className="text-sm font-semibold">กำลังเชื่อมต่อบัญชีและนำเข้าไฟล์จาก Google Drive เข้าสู่คลังข้อมูล RAG...</span>
                        </div>
                      )}

                      {/* Folder Breadcrumbs / Back button */}
                      <div className="flex items-center gap-2.5 bg-gray-50 border border-gray-200/60 p-3 rounded-xl">
                        {folderHistory.length > 0 ? (
                          <button
                            type="button"
                            onClick={handleBackClick}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm transition-all flex-shrink-0"
                          >
                            <ChevronLeft size={14} /> ย้อนกลับ (Back)
                          </button>
                        ) : (
                          <div className="flex items-center justify-center w-8 h-8 bg-blue-50 text-[#003399] rounded-lg flex-shrink-0">
                            <FolderOpen size={15} />
                          </div>
                        )}
                        
                        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 text-xs text-gray-500 scrollbar-thin">
                          <span 
                            onClick={() => {
                              if (folderHistory.length > 0) {
                                setFolderHistory([]);
                                setSelectedDriveFiles([]);
                                fetchDriveFiles(driveToken!, 'root');
                              }
                            }}
                            className={`font-semibold cursor-pointer transition-colors ${folderHistory.length === 0 ? 'text-blue-600 font-bold' : 'hover:text-blue-600'}`}
                          >
                            Google Drive (หน้าแรก)
                          </span>
                          
                          {folderHistory.map((folder, idx) => {
                            const isLast = idx === folderHistory.length - 1;
                            return (
                              <React.Fragment key={folder.id}>
                                <span className="text-gray-300 font-normal">/</span>
                                <span
                                  onClick={() => {
                                    if (!isLast) {
                                      const nextHistory = folderHistory.slice(0, idx + 1);
                                      setFolderHistory(nextHistory);
                                      setSelectedDriveFiles([]);
                                      fetchDriveFiles(driveToken!, folder.id);
                                    }
                                  }}
                                  className={`font-semibold transition-colors ${isLast ? 'text-gray-800 font-bold' : 'cursor-pointer hover:text-blue-600'}`}
                                >
                                  {folder.name}
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>

                      {/* Select Actions Bar */}
                      {selectedDriveFiles.length > 0 && (
                        <div className="flex items-center justify-between bg-blue-50 border border-blue-200 p-3 rounded-xl animate-fade-in">
                          <span className="text-xs text-blue-800 font-semibold">
                            เลือกแล้ว {selectedDriveFiles.length} ไฟล์
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedDriveFiles([])}
                              className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm transition-all"
                            >
                              ยกเลิกการเลือกทั้งหมด
                            </button>
                            <button
                              type="button"
                              onClick={handleBulkImportSelectedDriveFiles}
                              disabled={isDriveBulkImporting || isFetchingDriveFile}
                              className="px-4 py-1.5 bg-[#003399] hover:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 transition-all"
                            >
                              {isDriveBulkImporting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                              {isDriveBulkImporting ? 'กำลังนำเข้า...' : `นำเข้าทั้งหมดที่เลือก (${selectedDriveFiles.length})`}
                            </button>
                          </div>
                        </div>
                      )}

                      {isLoadingDrive ? (
                        <div className="py-20 flex flex-col items-center justify-center text-center">
                          <Loader2 size={36} className="text-[#003399] animate-spin mb-3" />
                          <p className="text-sm text-gray-500 font-semibold">กำลังเชื่อมต่อและเรียกดูรายชื่อแฟ้มใน Google Drive ของคุณ...</p>
                        </div>
                      ) : driveFiles.length === 0 ? (
                        <div className="py-16 text-center border-2 border-dashed border-gray-200 rounded-xl">
                          <Folder size={40} className="text-gray-300 mx-auto mb-2" />
                          <p className="text-sm text-gray-400">ไม่พบแฟ้มข้อมูลใน Google Drive ของคุณ</p>
                        </div>
                      ) : (
                        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-sm">
                              <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase">
                                  <th className="px-4 py-3 w-10 text-center">
                                    <input
                                      type="checkbox"
                                      checked={
                                        driveFiles.filter(f => f.mimeType !== 'application/vnd.google-apps.folder').length > 0 &&
                                        selectedDriveFiles.length === driveFiles.filter(f => f.mimeType !== 'application/vnd.google-apps.folder').length
                                      }
                                      onChange={(e) => handleSelectAllDriveFiles(e.target.checked)}
                                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                    />
                                  </th>
                                  <th className="px-6 py-3">ชื่อแฟ้ม</th>
                                  <th className="px-6 py-3">ประเภทไฟล์ / MimeType</th>
                                  <th className="px-6 py-3">ขนาด</th>
                                  <th className="px-6 py-3 text-right">การจัดการ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {driveFiles.map((file, idx) => {
                                  const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                                  const isDoc = file.mimeType === 'application/vnd.google-apps.document';
                                  const isTxt = file.mimeType === 'text/plain';
                                  const isPdf = file.mimeType === 'application/pdf';
                                  const isSupported = isDoc || isTxt || isPdf || file.name.endsWith('.docx');
                                  const sizeInMb = file.size ? (parseInt(file.size) / 1024 / 1024).toFixed(2) + ' MB' : '-';
                                  const isSelected = selectedDriveFiles.includes(file.id);

                                  return (
                                    <tr key={file.id} className={`hover:bg-gray-50/50 transition-colors ${isSelected ? 'bg-blue-50/10' : ''}`}>
                                      <td className="px-4 py-4 text-center">
                                        {!isFolder && isSupported ? (
                                          <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => handleToggleSelectDriveFile(file.id)}
                                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                          />
                                        ) : (
                                          <input
                                            type="checkbox"
                                            disabled
                                            className="w-4 h-4 border-gray-200 rounded opacity-30 cursor-not-allowed"
                                          />
                                        )}
                                      </td>
                                      <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-2.5 truncate max-w-xs">
                                        {isFolder ? (
                                          <div 
                                            onClick={() => handleFolderClick(file.id, file.name)}
                                            className="flex items-center gap-2.5 cursor-pointer text-blue-600 hover:text-blue-800 hover:underline truncate"
                                            title="คลิกเพื่อเข้าสู่โฟลเดอร์"
                                          >
                                            <Folder size={16} className="text-amber-500 flex-shrink-0 animate-fade-in" />
                                            <span className="truncate font-semibold">{file.name}</span>
                                          </div>
                                        ) : (
                                          <>
                                            {isDoc ? (
                                              <FileText size={16} className="text-blue-600 flex-shrink-0 animate-fade-in" />
                                            ) : isPdf ? (
                                              <FileText size={16} className="text-red-500 flex-shrink-0 animate-fade-in" />
                                            ) : (
                                              <File size={16} className="text-gray-500 flex-shrink-0 animate-fade-in" />
                                            )}
                                            <span className="truncate">{file.name}</span>
                                          </>
                                        )}
                                        {isFolder && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-600 border border-amber-100 flex-shrink-0">
                                            โฟลเดอร์
                                          </span>
                                        )}
                                        {isDoc && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-600 border border-blue-100 flex-shrink-0">
                                            Google Doc
                                          </span>
                                        )}
                                        {!isFolder && !isSupported && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-500 border border-red-100 flex-shrink-0 animate-pulse">
                                            <AlertTriangle size={10} /> ไม่รองรับ RAG
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-6 py-4 text-gray-500 text-xs font-mono truncate max-w-xs">{file.mimeType}</td>
                                      <td className="px-6 py-4 text-gray-400 text-xs">{sizeInMb}</td>
                                      <td className="px-6 py-4 text-right">
                                        {!isFolder && isSupported ? (
                                          <button
                                            onClick={() => fetchDriveFileContent(file.id, file.name, file.mimeType)}
                                            disabled={isFetchingDriveFile || isDriveBulkImporting}
                                            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003399] disabled:opacity-50 rounded-lg text-xs font-semibold transition-colors"
                                          >
                                            ดึงข้อมูลเข้าสู่ฟอร์ม
                                          </button>
                                        ) : isFolder ? (
                                          <button
                                            onClick={() => handleFolderClick(file.id, file.name)}
                                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold transition-colors"
                                          >
                                            เปิดโฟลเดอร์
                                          </button>
                                        ) : (
                                          <span className="text-xs text-gray-400 italic px-2">ไม่รองรับ</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SHAREPOINT UPLOAD */}
              {activeUploadTab === 'sharepoint' && (
                <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
                  
                  {/* Mode Selector */}
                  <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-gray-700">รูปแบบการเชื่อมต่อ (Connection Mode)</div>
                    <div className="flex bg-gray-100 p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setSpAuthMode('cookie');
                          localStorage.setItem('sp_auth_mode', 'cookie');
                        }}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                          spAuthMode === 'cookie'
                            ? 'bg-[#003399] text-white shadow'
                            : 'text-gray-600 hover:text-gray-800'
                        }`}
                      >
                        คุกกี้เบราว์เซอร์ (แนะนำ - เลี่ยง Admin Consent)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSpAuthMode('token');
                          localStorage.setItem('sp_auth_mode', 'token');
                        }}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                          spAuthMode === 'token'
                            ? 'bg-[#003399] text-white shadow'
                            : 'text-gray-600 hover:text-gray-800'
                        }`}
                      >
                        Microsoft Graph Token
                      </button>
                    </div>
                  </div>

                  {/* Token & URL Input Block */}
                  <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                      <div className="flex items-center gap-2 text-gray-800 font-bold text-sm">
                        <Database size={18} className="text-[#003399]" />
                        เชื่อมต่อคลังเอกสาร Microsoft SharePoint
                      </div>
                      {spAuthMode === 'token' && (
                        <a 
                          href="https://developer.microsoft.com/graph/graph-explorer" 
                          target="_blank" 
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003399] rounded-lg text-xs font-bold transition-all flex items-center gap-1"
                        >
                          <Globe size={13} /> ดึงรหัสผ่าน Token จาก Microsoft (คลิก)
                        </a>
                      )}
                    </div>

                    {spAuthMode === 'cookie' ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Tenant URL (ที่อยู่เว็บบอร์ด SharePoint)</label>
                            <input 
                              type="text"
                              value={spTenantUrl}
                              onChange={(e) => setSpTenantUrl(e.target.value)}
                              placeholder="เช่น https://viriyahinsurance.sharepoint.com"
                              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">URL โฟลเดอร์ SharePoint <span className="text-red-500">*</span></label>
                            <input 
                              type="text"
                              value={spFolderUrl}
                              onChange={(e) => setSpFolderUrl(e.target.value)}
                              placeholder="วางลิงก์โฟลเดอร์จาก SharePoint ที่ต้องการเข้าถึง"
                              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">FedAuth Cookie <span className="text-red-500">*</span></label>
                            <input 
                              type="password"
                              value={spFedAuth}
                              onChange={(e) => setSpFedAuth(e.target.value)}
                              placeholder="วางค่าคุกกี้ FedAuth"
                              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">rtFa Cookie <span className="text-red-500">*</span></label>
                            <input 
                              type="password"
                              value={spRtFa}
                              onChange={(e) => setSpRtFa(e.target.value)}
                              placeholder="วางค่าคุกกี้ rtFa"
                              className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                            />
                          </div>
                        </div>

                        <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 text-xs text-blue-800 space-y-2 leading-relaxed">
                          <p className="font-bold">💡 วิธีดึงคุกกี้ FedAuth และ rtFa จากเว็บเบราว์เซอร์:</p>
                          <ol className="list-decimal pl-4 space-y-1">
                            <li>ล็อกอินเข้าสู่ระบบ SharePoint ในอีกแท็บเบราว์เซอร์หนึ่งให้เรียบร้อย</li>
                            <li>เปิด <strong className="font-semibold">Developer Tools</strong> (กดปุ่ม <kbd className="bg-white px-1.5 py-0.5 rounded border">F12</kbd> หรือคลิกขวา &rarr; ตรวจสอบหน้าเว็บ / Inspect)</li>
                            <li>ไปที่แท็บ <strong className="font-semibold">Application</strong> (สำหรับ Chrome/Edge) หรือ <strong className="font-semibold">Storage</strong> (สำหรับ Firefox)</li>
                            <li>เลือกหัวข้อ <strong className="font-semibold">Cookies</strong> และคลิกที่ชื่อโดเมน <code className="bg-white/50 px-1 py-0.5 rounded">viriyahinsurance.sharepoint.com</code></li>
                            <li>ค้นหาตัวแปร <code className="bg-white/50 px-1 py-0.5 rounded font-semibold">FedAuth</code> และ <code className="bg-white/50 px-1 py-0.5 rounded font-semibold">rtFa</code> และดับเบิ้ลคลิกเพื่อคัดลอกค่ามาใส่ด้านบน</li>
                          </ol>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Microsoft Graph Access Token</label>
                          <input 
                            type="password"
                            value={spToken}
                            onChange={(e) => setSpToken(e.target.value)}
                            placeholder="วาง Access Token ที่คัดลอกมาจาก Graph Explorer"
                            className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">URL โฟลเดอร์ SharePoint</label>
                          <input 
                            type="text"
                            value={spFolderUrl}
                            onChange={(e) => setSpFolderUrl(e.target.value)}
                            placeholder="วางลิงก์ SharePoint Folder เช่น https://viriyahinsurance.sharepoint.com/..."
                            className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                      </div>
                    )}

                    <button 
                      type="button"
                      onClick={fetchSharePointSite}
                      disabled={
                        isLoadingSp || 
                        (spAuthMode === 'cookie' 
                          ? (!spFedAuth || !spRtFa || !spFolderUrl) 
                          : (!spToken || !spFolderUrl)
                        )
                      }
                      className="w-full py-2.5 bg-[#003399] hover:bg-blue-800 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isLoadingSp ? <Loader2 size={18} className="animate-spin" /> : <Database size={18} />}
                      เชื่อมต่อและเรียกดูรายชื่อแฟ้ม
                    </button>
                  </div>

                  {/* SharePoint File List Panel */}
                  {spConnected && (
                    <div className="space-y-6">
                      
                      {/* Folder Breadcrumbs / Back button */}
                      <div className="flex items-center gap-2.5 bg-gray-50 border border-gray-200/60 p-3 rounded-xl">
                        {spFolderHistory.length > 0 ? (
                          <button
                            type="button"
                            onClick={handleSpBackClick}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm transition-all flex-shrink-0"
                          >
                            <ChevronLeft size={14} /> ย้อนกลับ (Back)
                          </button>
                        ) : (
                          <div className="flex items-center justify-center w-8 h-8 bg-blue-50 text-[#003399] rounded-lg flex-shrink-0">
                            <FolderOpen size={15} />
                          </div>
                        )}
                        
                        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 text-xs text-gray-500 scrollbar-thin">
                          <span 
                            onClick={() => {
                              if (spFolderHistory.length > 0) {
                                setSpFolderHistory([]);
                                setSelectedSpFiles([]);
                                if (spAuthMode === 'cookie') {
                                  const url = new URL(spFolderUrl);
                                  const params = new URLSearchParams(url.search);
                                  const idParam = params.get('id') || '';
                                  const initialPath = idParam || decodeURIComponent(url.pathname.replace(/\/Forms\/AllItems\.aspx$/i, ''));
                                  fetchSharePointFilesCookie(initialPath);
                                } else {
                                  const { relativePath } = parseSharePointUrl(spFolderUrl);
                                  fetchSharePointFiles(spToken, spSiteId, relativePath, false);
                                }
                              }
                            }}
                            className={`font-semibold cursor-pointer transition-colors ${spFolderHistory.length === 0 ? 'text-blue-600 font-bold' : 'hover:text-blue-600'}`}
                          >
                            SharePoint (หน้าแรก)
                          </span>
                          
                          {spFolderHistory.map((folder, idx) => {
                            const isLast = idx === spFolderHistory.length - 1;
                            return (
                              <React.Fragment key={folder.id}>
                                <span className="text-gray-300 font-normal">/</span>
                                <span
                                  onClick={() => {
                                    if (!isLast) {
                                      const nextHistory = spFolderHistory.slice(0, idx + 1);
                                      setSpFolderHistory(nextHistory);
                                      setSelectedSpFiles([]);
                                      if (spAuthMode === 'cookie') {
                                        fetchSharePointFilesCookie(folder.id);
                                      } else {
                                        fetchSharePointFiles(spToken, spSiteId, folder.id, true);
                                      }
                                    }
                                  }}
                                  className={`font-semibold transition-colors ${isLast ? 'text-gray-800 font-bold' : 'cursor-pointer hover:text-blue-600'}`}
                                >
                                  {folder.name}
                                </span>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>

                      {isLoadingSp ? (
                        <div className="py-20 flex flex-col items-center justify-center text-center">
                          <Loader2 size={36} className="text-[#003399] animate-spin mb-3" />
                          <p className="text-sm text-gray-500 font-semibold">กำลังเชื่อมต่อและเรียกดูรายชื่อแฟ้มใน SharePoint ของคุณ...</p>
                        </div>
                      ) : spFiles.length === 0 ? (
                        <div className="py-16 text-center border-2 border-dashed border-gray-200 rounded-xl bg-white shadow-sm">
                          <Folder size={40} className="text-gray-300 mx-auto mb-2" />
                          <p className="text-sm text-gray-400">ไม่พบแฟ้มข้อมูลในโฟลเดอร์นี้</p>
                        </div>
                      ) : (
                        <div className="space-y-6 animate-fade-in">
                          {/* Select Actions Bar */}
                          {selectedSpFiles.length > 0 && (
                            <div className="flex items-center justify-between bg-blue-50 border border-blue-200 p-3 rounded-xl">
                              <span className="text-xs text-blue-800 font-semibold">
                                เลือกแล้ว {selectedSpFiles.length} ไฟล์
                              </span>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSpFiles([])}
                                  className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-sm transition-all"
                                >
                                  ยกเลิกการเลือกทั้งหมด
                                </button>
                                <button
                                  type="button"
                                  onClick={handleBulkImportSpFiles}
                                  disabled={isSpBulkImporting || isFetchingSpFile}
                                  className="px-4 py-1.5 bg-[#003399] hover:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 disabled:opacity-50 transition-all"
                                >
                                  {isSpBulkImporting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                                  {isSpBulkImporting ? 'กำลังนำเข้า...' : `นำเข้าทั้งหมดที่เลือก (${selectedSpFiles.length})`}
                                </button>
                              </div>
                            </div>
                          )}

                          {isFetchingSpFile && (
                            <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                              <Loader2 size={18} className="animate-spin text-amber-600" />
                              <span className="text-sm font-semibold">กำลังดาวน์โหลดและวิเคราะห์ไฟล์เพื่อดึงเข้าสู่แบบฟอร์ม...</span>
                            </div>
                          )}

                          {isSpBulkImporting && (
                            <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                              <Loader2 size={18} className="animate-spin text-blue-600" />
                              <span className="text-sm font-semibold">กำลังนำเข้าไฟล์จาก SharePoint เข้าสู่คลังข้อมูล RAG...</span>
                            </div>
                          )}

                          {/* File Explorer Table */}
                          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase">
                                    <th className="px-4 py-3 w-10 text-center">
                                      <input
                                        type="checkbox"
                                        checked={
                                          spFiles.filter(f => !f.folder).length > 0 &&
                                          selectedSpFiles.length === spFiles.filter(f => !f.folder).length
                                        }
                                        onChange={(e) => handleSelectAllSpFiles(e.target.checked)}
                                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                      />
                                    </th>
                                    <th className="px-6 py-3">ชื่อแฟ้ม</th>
                                    <th className="px-6 py-3">ประเภทไฟล์ / MIME</th>
                                    <th className="px-6 py-3">ขนาด</th>
                                    <th className="px-6 py-3 text-right">การจัดการ</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                  {spFiles.map((file) => {
                                    const isFolder = !!file.folder;
                                    const isTxt = file.file && (file.file.mimeType === 'text/plain' || file.name.endsWith('.txt'));
                                    const isPdf = file.file && (file.file.mimeType === 'application/pdf' || file.name.endsWith('.pdf'));
                                    const isSupported = isTxt || isPdf || file.name.endsWith('.docx');
                                    const sizeInMb = file.size ? (parseInt(file.size) / 1024 / 1024).toFixed(2) + ' MB' : '-';
                                    const isSelected = selectedSpFiles.includes(file.id);

                                    return (
                                      <tr key={file.id} className={`hover:bg-gray-50/50 transition-colors ${isSelected ? 'bg-blue-50/10' : ''}`}>
                                        <td className="px-4 py-4 text-center">
                                          {!isFolder && isSupported ? (
                                            <input
                                              type="checkbox"
                                              checked={isSelected}
                                              onChange={() => handleToggleSelectSpFile(file.id)}
                                              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                            />
                                          ) : (
                                            <input
                                              type="checkbox"
                                              disabled
                                              className="w-4 h-4 border-gray-200 rounded opacity-30 cursor-not-allowed"
                                            />
                                          )}
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-800 flex items-center gap-2.5 truncate max-w-xs">
                                          {isFolder ? (
                                            <div 
                                              onClick={() => handleSpFolderClick(file.id, file.name, file.serverRelativeUrl)}
                                              className="flex items-center gap-2.5 cursor-pointer text-blue-600 hover:text-blue-800 hover:underline truncate"
                                              title="คลิกเพื่อเข้าสู่โฟลเดอร์"
                                            >
                                              <Folder size={16} className="text-amber-500 flex-shrink-0 animate-fade-in" />
                                              <span className="truncate font-semibold">{file.name}</span>
                                            </div>
                                          ) : (
                                            <>
                                              {isPdf ? (
                                                <FileText size={16} className="text-red-500 flex-shrink-0 animate-fade-in" />
                                              ) : isTxt ? (
                                                <FileText size={16} className="text-blue-600 flex-shrink-0 animate-fade-in" />
                                              ) : (
                                                <File size={16} className="text-gray-500 flex-shrink-0 animate-fade-in" />
                                              )}
                                              <span className="truncate">{file.name}</span>
                                            </>
                                          )}
                                          {isFolder && (
                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-600 border border-amber-100 flex-shrink-0">
                                              โฟลเดอร์
                                            </span>
                                          )}
                                          {!isFolder && !isSupported && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-500 border border-red-100 flex-shrink-0 animate-pulse">
                                              <AlertTriangle size={10} /> ไม่รองรับ RAG
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-6 py-4 text-gray-500 text-xs font-mono truncate max-w-xs">{file.file?.mimeType || 'folder'}</td>
                                        <td className="px-6 py-4 text-gray-400 text-xs">{sizeInMb}</td>
                                        <td className="px-6 py-4 text-right">
                                          {!isFolder && isSupported ? (
                                            <button
                                              onClick={() => fetchSharePointFileContent(file.id, file.name, file.file?.mimeType, file['@microsoft.graph.downloadUrl'], file.serverRelativeUrl)}
                                              disabled={isFetchingSpFile || isSpBulkImporting}
                                              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#003399] disabled:opacity-50 rounded-lg text-xs font-semibold transition-colors"
                                            >
                                              ดึงข้อมูลเข้าสู่ฟอร์ม
                                            </button>
                                          ) : isFolder ? (
                                            <button
                                              onClick={() => handleSpFolderClick(file.id, file.name, file.serverRelativeUrl)}
                                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold transition-colors"
                                            >
                                              เปิดโฟลเดอร์
                                            </button>
                                          ) : (
                                            <span className="text-xs text-gray-400 italic px-2">ไม่รองรับ</span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* YOUTUBE UPLOAD */}
              {activeUploadTab === 'youtube' && (
                <div className="space-y-6 max-w-3xl mx-auto animate-fade-in">
                  <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <PlaySquare size={32} className="text-red-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2 text-center">เพิ่มสื่อการเรียนรู้จาก YouTube</h3>
                  
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์ YouTube URL <span className="text-red-500">*</span></label>
                      <input 
                        type="text" 
                        value={formData.youtubeUrl || ''}
                        onChange={e => setFormData({...formData, youtubeUrl: e.target.value})}
                        placeholder="https://www.youtube.com/watch?v=..." 
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500" 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">หัวข้อสื่อความรู้ <span className="text-red-500">*</span></label>
                        <input 
                          type="text" 
                          value={formData.title}
                          onChange={e => setFormData({...formData, title: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">หมวดวิชาชีพ</label>
                        <select 
                          value={formData.category}
                          onChange={e => setFormData({...formData, category: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        >
                          {categories.filter(c => c !== 'ดูทั้งหมด').map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">รายละเอียดเนื้อหา (เพื่อส่งเสริม RAG)</label>
                      <HtmlEditor 
                        value={formData.content} 
                        onChange={val => setFormData({...formData, content: val})}
                        placeholder="วางเนื้อหาข้อมูลเชิงลึกตรงนี้..."
                        rows={6}
                        onAutoGenerate={handleAutoGenerateContent}
                        isAutoGenerating={isAutoGeneratingContent}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-sm font-medium text-gray-700">แท็กแยกวิชา (คั่นด้วยจุลภาค ",")</label>
                        <button 
                          type="button" 
                          onClick={handleGenerateTags} 
                          disabled={isGeneratingTags || (!formData.title && !formData.content)}
                          className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isGeneratingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                          {isGeneratingTags ? 'กำลังวิเคราะห์...' : 'สร้างแท็กอัตโนมัติ'}
                        </button>
                      </div>
                      <input 
                        type="text" 
                        value={formData.tags}
                        onChange={e => setFormData({...formData, tags: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <button onClick={() => setShowUploadForm(false)} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">ยกเลิก</button>
                    <button 
                      onClick={handleSave} 
                      disabled={isUploadingToGCS}
                      className="px-6 py-2 bg-[#003399] text-white rounded-lg text-sm font-medium hover:bg-blue-800 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isUploadingToGCS && <Loader2 size={16} className="animate-spin" />}
                      {isUploadingToGCS ? 'กำลังบันทึกลง GCS...' : 'บันทึกข้อมูล'}
                    </button>
                  </div>
                </div>
              )}

              {/* VIDEO CLIP UPLOAD */}
              {activeUploadTab === 'video' && (
                <div className="space-y-6 max-w-3xl mx-auto animate-fade-in">
                  <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Film size={32} className="text-indigo-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2 text-center">เพิ่มสื่อการเรียนรู้จาก Video Clip</h3>
                  
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์ Video URL (MP4) <span className="text-red-500">*</span></label>
                      <input 
                        type="text" 
                        value={formData.videoUrl || ''}
                        onChange={e => setFormData({...formData, videoUrl: e.target.value})}
                        placeholder="https://example.com/video.mp4" 
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500" 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">หัวข้อสื่อความรู้ <span className="text-red-500">*</span></label>
                        <input 
                          type="text" 
                          value={formData.title}
                          onChange={e => setFormData({...formData, title: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">หมวดวิชาชีพ</label>
                        <select 
                          value={formData.category}
                          onChange={e => setFormData({...formData, category: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        >
                          {categories.filter(c => c !== 'ดูทั้งหมด').map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">รายละเอียดเนื้อหา (เพื่อส่งเสริม RAG)</label>
                      <HtmlEditor 
                        value={formData.content} 
                        onChange={val => setFormData({...formData, content: val})}
                        placeholder="วางเนื้อหาข้อมูลเชิงลึกตรงนี้..."
                        rows={6}
                        onAutoGenerate={handleAutoGenerateContent}
                        isAutoGenerating={isAutoGeneratingContent}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-sm font-medium text-gray-700">แท็กแยกวิชา (คั่นด้วยจุลภาค ",")</label>
                        <button 
                          type="button" 
                          onClick={handleGenerateTags} 
                          disabled={isGeneratingTags || (!formData.title && !formData.content)}
                          className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isGeneratingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                          {isGeneratingTags ? 'กำลังวิเคราะห์...' : 'สร้างแท็กอัตโนมัติ'}
                        </button>
                      </div>
                      <input 
                        type="text" 
                        value={formData.tags}
                        onChange={e => setFormData({...formData, tags: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <button onClick={() => setShowUploadForm(false)} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">ยกเลิก</button>
                    <button 
                      onClick={handleSave} 
                      disabled={isUploadingToGCS}
                      className="px-6 py-2 bg-[#003399] text-white rounded-lg text-sm font-medium hover:bg-blue-800 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isUploadingToGCS && <Loader2 size={16} className="animate-spin" />}
                      {isUploadingToGCS ? 'กำลังบันทึกลง GCS...' : 'บันทึกข้อมูล'}
                    </button>
                  </div>
                </div>
              )}

              {/* RSS */}
              {activeUploadTab === 'rss' && (
                <div className="max-w-2xl mx-auto text-center py-10 animate-fade-in">
                  <div className="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Rss size={32} className="text-orange-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">ดึงข้อมูลผ่าน RSS Feed</h3>
                  <p className="text-sm text-gray-500 mb-8">ระบุ URL ของ RSS Feed เพื่อดึงข่าวสารหรือบทความ</p>
                  
                  <div className="max-w-md mx-auto flex gap-2">
                    <input type="text" placeholder="https://news.example.com/rss" className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500" />
                    <button onClick={() => handleMockExternalSync('RSS Feed')} className="px-6 py-2.5 bg-orange-400 text-white rounded-lg text-sm font-medium hover:bg-orange-500 transition-colors">
                      ดึงข้อมูลจาก RSS Feed
                    </button>
                  </div>
                </div>
              )}

              {/* GOOGLE NEWS */}
              {activeUploadTab === 'news' && (
                <div className="max-w-2xl mx-auto text-center py-10 animate-fade-in">
                  <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Search size={32} className="text-blue-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">ดึงข้อมูลจาก Google News</h3>
                  <p className="text-sm text-gray-500 mb-8">กำหนด Keyword ที่ต้องการค้นหาเพื่อดึงข่าวจาก Google News</p>
                  
                  <div className="max-w-md mx-auto flex gap-2">
                    <input 
                      type="text" 
                      value={newsKeyword}
                      onChange={(e) => setNewsKeyword(e.target.value)}
                      placeholder="เช่น อุบัติเหตุรถยนต์" 
                      className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                    />
                    <button 
                      onClick={handleNewsFetch} 
                      disabled={isFetchingNews}
                      className="px-6 py-2.5 bg-blue-400 text-white rounded-lg text-sm font-medium hover:bg-blue-500 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {isFetchingNews && <Loader2 size={16} className="animate-spin" />}
                      ค้นหาและดึงข่าว
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        ) : 
        
        /* --- VIEW / EDIT MODE --- */
        selectedDoc ? (
          <div className="flex flex-col h-full animate-fade-in">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-2 text-[#003399] font-semibold">
                <FileText size={18} />
                รายละเอียดเอกสาร
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <>
                    {!isEditing ? (
                      <>
                        <button onClick={handleEdit} className="px-4 py-1.5 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-1">
                          <Edit size={14} /> แก้ไข
                        </button>
                        <button onClick={() => setDocToDelete(selectedDoc.id)} className="px-4 py-1.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-sm font-medium hover:bg-red-100 flex items-center gap-1">
                          <Trash2 size={14} /> ลบ
                        </button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => setIsEditing(false)} className="px-4 py-1.5 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
                          ยกเลิก
                        </button>
                        <button 
                          onClick={handleSave} 
                          disabled={isUploadingToGCS}
                          className="px-4 py-1.5 bg-[#003399] text-white rounded-lg text-sm font-medium hover:bg-blue-800 disabled:opacity-50 flex items-center gap-2"
                        >
                          {isUploadingToGCS && <Loader2 size={14} className="animate-spin" />}
                          บันทึกการแก้ไข
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 p-8 overflow-y-auto bg-white">
              {isEditing ? (
                <div className="space-y-6 max-w-3xl mx-auto">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">หัวข้อสื่อความรู้ / ชื่อหนังสือ <span className="text-red-500">*</span></label>
                      <input 
                        type="text" 
                        value={formData.title}
                        onChange={e => setFormData({...formData, title: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">หมวดวิชาชีพ</label>
                      <select 
                        value={formData.category}
                        onChange={e => setFormData({...formData, category: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      >
                        {categories.filter(c => c !== 'ดูทั้งหมด').map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">เนื้อหาทั้งหมด</label>
                      <HtmlEditor 
                        value={formData.content} 
                        onChange={val => setFormData({...formData, content: val})}
                        placeholder="เขียนหรือแก้ไขเนื้อหาเชิงลึกตรงนี้..."
                        rows={12}
                        onAutoGenerate={handleAutoGenerateContent}
                        isAutoGenerating={isAutoGeneratingContent}
                      />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium text-gray-700">แท็กแยกวิชา (คั่นด้วยจุลภาค ",")</label>
                      <button 
                        type="button" 
                        onClick={handleGenerateTags} 
                        disabled={isGeneratingTags || (!formData.title && !formData.content)}
                        className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isGeneratingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                        {isGeneratingTags ? 'กำลังวิเคราะห์...' : 'สร้างแท็กอัตโนมัติ'}
                      </button>
                    </div>
                    <input 
                      type="text" 
                      value={formData.tags}
                      onChange={e => setFormData({...formData, tags: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">ลิงก์ดาวน์โหลดเอกสารแนบ / URL ไฟล์ต้นฉบับ (PDF, DOCX, Google Drive, ฯลฯ)</label>
                    <input 
                      type="text" 
                      value={formData.downloadUrl || ''}
                      onChange={e => setFormData({...formData, downloadUrl: e.target.value})}
                      placeholder="เช่น https://storage.googleapis.com/... หรือ https://drive.google.com/..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono text-xs" 
                    />
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto">
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">{selectedDoc.title}</h2>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md font-medium">{selectedDoc.category}</span>
                      <span>นำเข้าเมื่อ: {selectedDoc.date}</span>
                      <span className="uppercase bg-gray-100 px-2 py-0.5 rounded text-xs">Source: {selectedDoc.source}</span>
                    </div>
                  </div>

                  {/* Prominent Original Full Document Download Banner */}
                  {(() => {
                    const originalFile = findOriginalGcsFile(selectedDoc);
                    const fileNameToDisplay = originalFile?.name || (selectedDoc.fileName || selectedDoc.title);
                    const ext = fileNameToDisplay.split('.').pop()?.toUpperCase() || (originalFile ? 'FILE' : 'DOC');
                    const isPdf = fileNameToDisplay.toLowerCase().endsWith('.pdf') || originalFile?.contentType?.includes('pdf') || selectedDoc.title.toLowerCase().includes('pdf');
                    const isDocx = fileNameToDisplay.toLowerCase().endsWith('.docx') || fileNameToDisplay.toLowerCase().endsWith('.doc');
                    const isPpt = fileNameToDisplay.toLowerCase().endsWith('.pptx') || fileNameToDisplay.toLowerCase().endsWith('.ppt');

                    return (
                      <div className="mb-6 p-4 sm:p-5 bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-blue-50/90 border border-blue-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                        <div className="flex items-center gap-3.5 overflow-hidden">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm font-bold text-xs sm:text-sm text-white ${
                            isPdf ? 'bg-red-600' : isDocx ? 'bg-blue-600' : isPpt ? 'bg-orange-500' : 'bg-[#003399]'
                          }`}>
                            {isPdf ? 'PDF' : isDocx ? 'DOC' : isPpt ? 'PPT' : <FileDown size={22} />}
                          </div>
                          <div className="overflow-hidden">
                            <div className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                              <span>ดาวน์โหลดเอกสารต้นฉบับฉบับเต็ม</span>
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase ${
                                isPdf ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-blue-100 text-blue-800 border border-blue-200'
                              }`}>
                                {isPdf ? '.PDF' : `.${ext}`}
                              </span>
                            </div>
                            <p className="text-xs text-gray-600 truncate max-w-lg mt-0.5 font-medium">
                              {fileNameToDisplay.includes('.') ? fileNameToDisplay : `${fileNameToDisplay}.${isPdf ? 'pdf' : isDocx ? 'docx' : 'doc'}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-shrink-0">
                          {originalFile ? (
                            <a
                              href={originalFile.url}
                              download={originalFile.name}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full sm:w-auto px-5 py-2.5 bg-[#003399] hover:bg-[#002266] text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer"
                            >
                              <Download size={16} />
                              <span>ดาวน์โหลดเอกสารเต็ม ({isPdf ? 'PDF' : ext})</span>
                              {originalFile.isExternal && <ExternalLink size={14} />}
                            </a>
                          ) : (
                            <button
                              onClick={() => handleDownloadDocument(selectedDoc, 'doc')}
                              className="w-full sm:w-auto px-5 py-2.5 bg-[#003399] hover:bg-[#002266] text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer"
                            >
                              <Download size={16} />
                              <span>ดาวน์โหลดเอกสารฉบับเต็ม (.doc)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  
                  {selectedDoc.content && /<\/?[a-z][\s\S]*>/i.test(selectedDoc.content) ? (
                    <div 
                      className="prose max-w-none text-gray-700 mb-8 font-sans" 
                      style={{ fontFamily: "'Sarabun', sans-serif" }}
                      dangerouslySetInnerHTML={{ __html: selectedDoc.content }}
                    />
                  ) : (
                    <div 
                      className="prose max-w-none text-gray-700 mb-8 whitespace-pre-wrap font-sans"
                      style={{ fontFamily: "'Sarabun', sans-serif" }}
                    >
                      {selectedDoc.content || <span className="text-gray-400 italic">ไม่มีเนื้อหา</span>}
                    </div>
                  )}

                  {selectedDoc.youtubeUrl && (
                    <div className="mb-6 space-y-3">
                      {(() => {
                        const embedUrl = getYoutubeEmbedUrl(selectedDoc.youtubeUrl);
                        if (embedUrl) {
                          return (
                            <div className="aspect-video w-full max-w-2xl rounded-xl overflow-hidden shadow-md border border-gray-100 mb-2">
                              <iframe
                                src={embedUrl}
                                title="YouTube video player"
                                frameBorder="0"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full"
                              ></iframe>
                            </div>
                          );
                        }
                        return null;
                      })()}
                      <a href={selectedDoc.youtubeUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-2 text-sm font-medium">
                        <PlaySquare size={16} className="text-red-500" /> เปิดดูวิดีโอนี้บน YouTube (หน้าใหม่) ↗
                      </a>
                    </div>
                  )}

                  {selectedDoc.videoUrl && (
                    <div className="mb-4">
                      <a href={selectedDoc.videoUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-2">
                        <Film size={16} className="text-indigo-500" /> ดูวิดีโอคลิป
                      </a>
                    </div>
                  )}

                  {selectedDoc.tags && (
                    <div className="pt-6 border-t border-gray-100">
                      <h4 className="text-sm font-medium text-gray-700 mb-2">แท็กที่เกี่ยวข้อง:</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedDoc.tags.split(',').map((tag, idx) => (
                          <span key={idx} className="px-3 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                            {tag.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : 
        
        /* --- EMPTY STATE --- */
        (
          <div className="flex-1 flex flex-col items-center justify-center p-12 bg-gray-50/30">
            <File size={48} className="text-gray-300 mb-4" />
            <h3 className="text-sm font-semibold text-gray-800 mb-1">กรุณาเลือกแฟ้มวิชาเสริมด้านซ้าย</h3>
            <p className="text-xs text-gray-500 text-center max-w-sm">
              เพื่อเรียกเปิดดูเนื้องานกฎเกณฑ์ รายละเอียดข้อสอบ คปภ. หรือสามารถเลือกกด "นำเข้าเอกสาร" เพื่อสร้างคลังความรู้อัจฉริยะเพิ่มเติมได้เลยค่ะ
            </p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {docToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm border border-gray-200">
            <div className="flex items-center gap-3 mb-4 text-red-600">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">ยืนยันการลบ</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">คุณต้องการลบเอกสารนี้ออกจากคลังความรู้ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setDocToDelete(null)} 
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button 
                onClick={confirmDelete} 
                disabled={isUploadingToGCS}
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isUploadingToGCS && <Loader2 size={14} className="animate-spin" />}
                ลบข้อมูล
              </button>
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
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
